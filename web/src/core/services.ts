// Port of ios/PurrSense/Data/Services.swift: what the screens need from the AI layer and storage.

import type { Analysis, Brain, Cat, DeepCheck, QuickRead, Reading, TraceStep } from './models'
import type { NotScored } from './scorability'

/** A photo in this browser. Photos are never uploaded whole: only a crop goes to the cloud model. */
export interface ScanPhoto {
  /** Object URL or asset URL to show it. */
  url: string
  /** The file itself (null for built-in sample pictures). */
  blob: Blob | null
  /** Set for sample pictures, which sample mode plays back. */
  sample?: string
}

/** Chrome's built-in AI (Gemini Nano): ready, can be downloaded, or not on this device. */
export type ChromeAI = 'ready' | 'download' | 'downloading' | 'cloud' | 'checking'

export interface BrainService {
  chromeAI(): Promise<ChromeAI>
  /** Starts Chrome's Gemini Nano download, reporting 0-1. */
  downloadOnDevice?(progress: (p: number) => void): Promise<void>
  /** On this computer, before anything is sent: is the face usable? null when nothing is against it. */
  faceCheck(photo: ScanPhoto): Promise<NotScored | null>
  /** null when the on-device cat check finds no cat: nothing is sent in that case. */
  quickRead(photo: ScanPhoto, trace: TraceStep[]): Promise<QuickRead | null>
  identify(embedding: number[], observed: string, cats: Cat[], trace: TraceStep[]): Promise<Cat | null>
  careNote(name: string, read: QuickRead, trace: TraceStep[]): Promise<string>
  needsDeepCheck(read: QuickRead): boolean
  deepCheck(photo: ScanPhoto, trace: TraceStep[]): Promise<DeepCheck | null>
  trend(name: string, lines: string[]): Promise<[string, Brain]>
  /** The part of the photo with the cat in it (the whole photo when none is found). */
  frame(photo: ScanPhoto): Promise<ScanPhoto>
  /** A difference hash, to tell a new photo from the same one picked twice. */
  photoPrint(photo: ScanPhoto): Promise<bigint | null>
}

export interface DataStore {
  ensureSignedIn(): Promise<string>
  listCats(uid: string): Promise<Cat[]>
  addCat(uid: string, name: string, appearance: string, embedding: number[]): Cat
  /** The new reading's id, which its photo is kept under in this browser. */
  saveReading(uid: string, catId: string, analysis: Analysis): string
  recentReadings(uid: string, catId: string, limit: number): Promise<Reading[]>
}

/** Cat and reading photos, kept in this browser only. */
export interface PhotoKeeper {
  saveReading(id: string, photo: ScanPhoto): void
  saveCat(id: string, photo: ScanPhoto): void
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
