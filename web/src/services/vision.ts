// On this computer, with MediaPipe Tasks Vision:
// - the cat check and crop: an object detector (EfficientDet-Lite0, COCO's "cat" class), like Apple
//   Vision's animal detector on iOS, retried with a margin round the photo as iOS does;
// - the photo embedding: the same MobileNet-V3 Small image embedder Android ships
//   (android/app/src/main/assets/mobilenet_v3_small.tflite), L2-normalised, so the vectors match.
// Nothing here leaves the browser.

import type { ImageEmbedder, ObjectDetector } from '@mediapipe/tasks-vision'
import { photoPrintFromGrey } from '../core/photoCheck'

// The WASM runtime comes with the npm package; the vite config copies it next to the app.
const WASM = `${import.meta.env.BASE_URL}mediapipe/wasm`
const EMBEDDER = `${import.meta.env.BASE_URL}models/mobilenet_v3_small.tflite`
// Google's published MediaPipe model (Apache-2.0), fetched by the browser the first time a photo is checked.
const DETECTOR = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite'

let tasks: Promise<{ detector: ObjectDetector; embedder: ImageEmbedder }> | null = null

async function load() {
  const vision = await import('@mediapipe/tasks-vision')
  const files = await vision.FilesetResolver.forVisionTasks(WASM)
  const [detector, embedder] = await Promise.all([
    vision.ObjectDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: DETECTOR },
      runningMode: 'IMAGE', scoreThreshold: 0.3, categoryAllowlist: ['cat'], maxResults: 3,
    }),
    vision.ImageEmbedder.createFromOptions(files, {
      baseOptions: { modelAssetPath: EMBEDDER },
      runningMode: 'IMAGE', l2Normalize: true, quantize: false,
    }),
  ])
  return { detector, embedder }
}

const ready = () => (tasks ??= load().catch((e) => { tasks = null; throw e }))

/** Starts loading the models early, so the first scan is quicker. */
export const warmUp = () => { void ready().catch(() => {}) }

export async function bitmapOf(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(blob, { imageOrientation: 'from-image' })
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h))
  return c
}

/** The photo, made smaller, in the middle of a grey margin (CatVision.padded on iOS). */
function padded(img: ImageBitmap, margin: number): HTMLCanvasElement {
  const c = canvas(img.width * (1 + 2 * margin), img.height * (1 + 2 * margin))
  const g = c.getContext('2d')!
  g.fillStyle = '#808080'
  g.fillRect(0, 0, c.width, c.height)
  g.drawImage(img, img.width * margin, img.height * margin)
  return c
}

export interface Box { x: number; y: number; w: number; h: number }

export interface CatFind {
  isCat: boolean
  /** In the photo's pixels, with 15% padding as on iOS. */
  box: Box | null
  confidence: number
}

/** Is there a cat, and where? Retries with a margin, which finds cats that fill the whole frame. */
export async function findCat(img: ImageBitmap): Promise<CatFind> {
  const { detector } = await ready()
  for (const margin of [0, 0.25, 0.5, 1]) {
    const source = margin === 0 ? img : padded(img, margin)
    const result = detector.detect(source)
    const best = result.detections
      .map((d) => ({ d, score: d.categories.find((c) => c.categoryName === 'cat')?.score ?? 0 }))
      .filter((x) => x.score > 0 && x.d.boundingBox)
      .sort((a, b) => b.score - a.score)[0]
    if (!best) continue
    const b = best.d.boundingBox!
    // Back from the padded photo to the real one.
    let x = b.originX - img.width * margin, y = b.originY - img.height * margin, w = b.width, h = b.height
    x -= w * 0.15; y -= h * 0.15; w *= 1.3; h *= 1.3
    const x0 = Math.max(0, x), y0 = Math.max(0, y)
    const box = { x: x0, y: y0, w: Math.min(img.width, x + w) - x0, h: Math.min(img.height, y + h) - y0 }
    return { isCat: true, box, confidence: best.score }
  }
  return { isCat: false, box: null, confidence: 0 }
}

/** The crop as a JPEG, at most `maxSide` pixels: this is all the cloud model sees. */
export async function crop(img: ImageBitmap, box: Box | null, maxSide: number): Promise<Blob> {
  const b = box ?? { x: 0, y: 0, w: img.width, h: img.height }
  const k = Math.min(1, maxSide / Math.max(b.w, b.h))
  const c = canvas(b.w * k, b.h * k)
  c.getContext('2d')!.drawImage(img, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height)
  return new Promise((resolve, reject) => c.toBlob((x) => (x ? resolve(x) : reject(new Error('crop failed'))), 'image/jpeg', 0.88))
}

/** The cat's L2-normalised MobileNet-V3 embedding. Empty if the model returned nothing. */
export async function embed(img: ImageBitmap, box: Box | null): Promise<number[]> {
  const { embedder } = await ready()
  const b = box ?? { x: 0, y: 0, w: img.width, h: img.height }
  const c = canvas(b.w, b.h)
  c.getContext('2d')!.drawImage(img, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height)
  const e = embedder.embed(c).embeddings[0]?.floatEmbedding
  return e ? Array.from(e) : []
}

/** 64-bit difference hash, to tell a new photo from the same one picked twice. */
export function photoPrint(img: ImageBitmap): bigint {
  const c = canvas(9, 8)
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(img, 0, 0, 9, 8)
  const d = g.getImageData(0, 0, 9, 8).data
  const grey: number[] = []
  for (let i = 0; i < d.length; i += 4) grey.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])
  return photoPrintFromGrey(grey)
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer())
  let s = ''
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(s)
}
