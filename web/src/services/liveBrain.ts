// The two brains of PurrSense on the web. Every Firebase AI Logic call lives in this file (CatBrain.swift on iOS).
//
// - Cat check + crop and the photo embedding: MediaPipe, in this browser (vision.ts).
// - See and Deep Check: Gemini in the cloud, sent the cat crop only.
// - Who (by description), care note and trend: Firebase AI Logic hybrid in PREFER_ON_DEVICE mode, so
//   Chrome's Gemini Nano writes them when it is there and Gemini in the cloud otherwise. Each answer says
//   where it ran (`inferenceSource`), and that is what the trace shows.

import {
  getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource,
  type GenerativeModel, type LanguageModelCreateOptions,
} from 'firebase/ai'
import {
  cosine, Escalation, painScore,
  type AppConfig, type Brain, type Cat, type DeepCheck, type QuickRead, type TraceStep,
} from '../core/models'
import { parseDeepCheck, parseIdMatch, parseQuickRead, UnreadableAnswerError } from '../core/modelJson'
import { NoteCheck } from '../core/noteCheck'
import { Prompts } from '../core/prompts'
import { catSigns, type NotScored } from '../core/scorability'
import type { BrainService, ChromeAI, ScanPhoto } from '../core/services'
import { firebaseApp } from './firebase'
import { bitmapOf, blobToBase64, crop, embed, findCat, photoPrint, type CatFind } from './vision'

const TEXT: LanguageModelCreateOptions = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
}

interface LanguageModelGlobal {
  availability(o?: LanguageModelCreateOptions): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>
}

/** Chrome's Prompt API, if this browser has it. */
const languageModel = (): LanguageModelGlobal | undefined => (globalThis as { LanguageModel?: LanguageModelGlobal }).LanguageModel

export async function chromeAIState(): Promise<ChromeAI> {
  const lm = languageModel()
  if (!lm) return 'cloud'
  try {
    const a = await lm.availability(TEXT)
    return a === 'available' ? 'ready' : a === 'downloadable' ? 'download' : a === 'downloading' ? 'downloading' : 'cloud'
  } catch {
    return 'cloud'
  }
}

const since = (t0: number) => Math.round(performance.now() - t0)

export class LiveBrain implements BrainService {
  private vision: GenerativeModel
  private deep: GenerativeModel
  private hybrid: GenerativeModel
  /** One detection per photo: the frame, the read and the Deep Check share it. */
  private found = new Map<string, Promise<{ img: ImageBitmap; find: CatFind; millis: number }>>()

  constructor(private config: AppConfig) {
    const ai = getAI(firebaseApp(), { backend: new GoogleAIBackend() })
    const json = { temperature: 0.2, responseMimeType: 'application/json' }
    this.vision = getGenerativeModel(ai, { model: config.cloudQuickModel, generationConfig: json })
    this.deep = getGenerativeModel(ai, { model: config.cloudDeepModel, generationConfig: json })
    this.hybrid = getGenerativeModel(ai, {
      mode: InferenceMode.PREFER_ON_DEVICE,
      onDeviceParams: { createOptions: TEXT, promptOptions: {} },
      inCloudParams: { model: config.cloudQuickModel, generationConfig: { temperature: 0.2 } },
    })
  }

  chromeAI = chromeAIState

  async downloadOnDevice(progress: (p: number) => void) {
    await this.hybrid.initializeDeviceModel?.(progress)
  }

  private detect(photo: ScanPhoto) {
    let p = this.found.get(photo.url)
    if (!p) {
      p = (async () => {
        if (!photo.blob) throw new Error('No photo file')
        const img = await bitmapOf(photo.blob)
        const t0 = performance.now()
        const find = await findCat(img)
        return { img, find, millis: since(t0) }
      })()
      this.found.set(photo.url, p)
      p.catch(() => this.found.delete(photo.url))
    }
    return p
  }

  /** One fresh request per call, on-device first. */
  private async text(prompt: string): Promise<[string, Brain]> {
    const r = await this.hybrid.generateContent(prompt)
    return [r.response.text(), r.response.inferenceSource === InferenceSource.ON_DEVICE ? 'ON_DEVICE' : 'CLOUD']
  }

  /**
   * MediaPipe has no cat-face landmarks (iOS uses Apple Vision's cat pose for this), so nothing is ruled out
   * here: the cloud read's own face_visible / state / covered / blurred answers, checked by fixed rules, decide.
   */
  async faceCheck(): Promise<NotScored | null> {
    return null
  }

  async frame(photo: ScanPhoto): Promise<ScanPhoto> {
    const { img, find } = await this.detect(photo)
    if (!find.isCat) return photo
    const blob = await crop(img, find.box, 1280)
    return { url: URL.createObjectURL(blob), blob }
  }

  async photoPrint(photo: ScanPhoto): Promise<bigint | null> {
    if (!photo.blob) return null
    return photoPrint(await bitmapOf(photo.blob))
  }

  async quickRead(photo: ScanPhoto, trace: TraceStep[]): Promise<QuickRead | null> {
    const { img, find, millis } = await this.detect(photo)
    trace.push({ step: 'Cat check + crop (MediaPipe)', brain: 'ON_DEVICE', millis })
    if (!find.isCat) return null

    const small = await crop(img, find.box, 768)
    const part = { type: 'inlineData' as const, inlineData: { mimeType: 'image/jpeg', data: await blobToBase64(small) } }
    let t0 = performance.now()
    const first = await this.vision.generateContent([part, Prompts.quickRead])
    trace.push({ step: 'See (mood + grimace)', brain: 'CLOUD', millis: since(t0) })
    let read = parseQuickRead(first.response.text())
    if (!read) {
      // The model occasionally breaks the JSON format: one retry before giving up.
      t0 = performance.now()
      const retry = await this.vision.generateContent([part, Prompts.quickRead])
      trace.push({ step: 'See (retry)', brain: 'CLOUD', millis: since(t0) })
      read = parseQuickRead(retry.response.text())
    }
    if (!read) throw new UnreadableAnswerError()

    t0 = performance.now()
    read.embedding = await embed(img, find.box).catch(() => [])
    if (read.embedding.length) trace.push({ step: 'Photo embedding (MediaPipe)', brain: 'ON_DEVICE', millis: since(t0) })
    return read
  }

  /** Photo match first; cats added without a photo fall back to matching the description, as on iOS. */
  async identify(embedding: number[], observed: string, cats: Cat[], trace: TraceStep[]): Promise<Cat | null> {
    if (cats.length === 0) return null
    const enrolled = cats.filter((c) => c.embedding.length > 0)
    if (embedding.length && enrolled.length) {
      const t0 = performance.now()
      const [best, score] = enrolled.map((c) => [c, cosine(embedding, c.embedding)] as const).reduce((a, b) => (b[1] > a[1] ? b : a))
      trace.push({ step: `Who (photo match ${score.toFixed(2)})`, brain: 'ON_DEVICE', millis: since(t0) })
      if (score >= this.config.catIdMinSimilarity) return best
      if (enrolled.length === cats.length) return null
    }
    const legacy = cats.filter((c) => c.embedding.length === 0)
    if (legacy.length === 0 || !observed) return null
    if (cats.length === 1) {
      trace.push({ step: 'Who (single cat)', brain: 'RULES', millis: 0 })
      return cats[0]
    }
    const t0 = performance.now()
    const [text, brain] = await this.text(Prompts.identify(observed, legacy))
    trace.push({ step: 'Who (identify)', brain, millis: since(t0) })
    const m = parseIdMatch(text)
    if (!m || m.confidence < 0.5) return null
    return legacy.find((c) => c.id === m.catId) ?? null
  }

  async careNote(name: string, read: QuickRead, trace: TraceStep[]): Promise<string> {
    const high = painScore(read.fgs, this.config.painOffset) >= this.config.grimaceThreshold
    const prompt = Prompts.careNote(name, read)
    // Two tries at a note that passes the checks; then, or with no model at all, the facts themselves.
    for (let i = 0; i < 2; i++) {
      const t0 = performance.now()
      let answer: [string, Brain]
      try { answer = await this.text(prompt) } catch { break }
      const note = answer[0].trim()
      if (NoteCheck.ok(note, name)) {
        trace.push({ step: 'Care note', brain: answer[1], millis: since(t0) })
        return note + NoteCheck.closing(high, catSigns(read))
      }
    }
    trace.push({ step: 'Care note', brain: 'RULES', millis: 0 })
    return NoteCheck.plain(name, high, catSigns(read))
  }

  needsDeepCheck(read: QuickRead) {
    return Escalation.needsDeepCheck(read, this.config.grimaceThreshold, this.config.painOffset)
  }

  async deepCheck(photo: ScanPhoto, trace: TraceStep[]): Promise<DeepCheck | null> {
    const { img, find } = await this.detect(photo)
    const big = await crop(img, find.box, 1280)
    const t0 = performance.now()
    const r = await this.deep.generateContent([{ type: 'inlineData' as const, inlineData: { mimeType: 'image/jpeg', data: await blobToBase64(big) } }, Prompts.deepCheck])
    trace.push({ step: 'Deep Check', brain: 'CLOUD', millis: since(t0) })
    return parseDeepCheck(r.response.text())
  }

  async trend(name: string, lines: string[]): Promise<[string, Brain]> {
    const [text, brain] = await this.text(Prompts.trend(name, lines))
    const note = text.trim()
    // Nothing made up: without a summary that passes, the chart speaks for itself.
    return NoteCheck.ok(note, name) ? [note, brain] : [NoteCheck.trend(name, lines), 'RULES']
  }
}
