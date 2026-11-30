import { beforeEach, describe, expect, it } from 'vitest'
import { grimace } from './models'
import { memoryStorage, setStorage, storage } from './storage'
import { UsualFace } from './usualFace'

beforeEach(() => setStorage(memoryStorage()))

describe('UsualFace save / of', () => {
  it('saves and reads back a usual face', () => {
    UsualFace.save(grimace(1, 0, 0, 1, 0), 'kopi')
    expect(UsualFace.of('kopi')).toEqual(grimace(1, 0, 0, 1, 0))
    expect(storage().get('usualFace.kopi')).not.toBeNull()
  })
  it('is null for no cat or a cat with none', () => {
    expect(UsualFace.of(null)).toBeNull()
    expect(UsualFace.of(undefined)).toBeNull()
    expect(UsualFace.of('oyen')).toBeNull()
  })
  it('a zero total removes the saved face', () => {
    UsualFace.save(grimace(1), 'kopi')
    UsualFace.save(grimace(), 'kopi')
    expect(UsualFace.of('kopi')).toBeNull()
    expect(storage().get('usualFace.kopi')).toBeNull()
    UsualFace.save(grimace(2), 'kopi')
    UsualFace.save(null, 'kopi')
    expect(storage().get('usualFace.kopi')).toBeNull()
  })
  it('missing units read as 0', () => {
    storage().set('usualFace.x', JSON.stringify({ eyes: 1 }))
    expect(UsualFace.of('x')).toEqual(grimace(0, 1))
  })
})

describe('UsualFace step / taken', () => {
  it('writes "Usual face -N" only when something was taken', () => {
    expect(UsualFace.step(2)).toBe('Usual face -2')
    expect(UsualFace.step(0)).toBeNull()
  })
  it('reads N back from the saved steps', () => {
    expect(UsualFace.taken(['See (mood + grimace)', 'Usual face -3', 'Two photos agree'])).toBe(3)
    expect(UsualFace.taken(['See (mood + grimace)'])).toBe(0)
    expect(UsualFace.taken([])).toBe(0)
  })
  it('skips a step whose number Swift Int() would not read, and takes the next', () => {
    expect(UsualFace.taken(['Usual face -', 'Usual face -2'])).toBe(2)
    expect(UsualFace.taken(['Usual face -1.0'])).toBe(0)
    expect(UsualFace.taken(['Usual face - 1'])).toBe(0)
  })
})
