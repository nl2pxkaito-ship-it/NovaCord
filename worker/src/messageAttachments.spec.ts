import { describe, expect, it } from 'vitest'
import { attachmentContentType } from './firebaseBackend'

describe('shared attachment type validation', () => {
  it('accepts supported image and document extensions', () => {
    expect(attachmentContentType('photo.JPEG')).toBe('image/jpeg')
    expect(attachmentContentType('notes.pdf')).toBe('application/pdf')
    expect(attachmentContentType('archive.zip')).toBe('application/zip')
  })

  it('rejects file types outside the shared upload allowlist', () => {
    expect(attachmentContentType('program.exe')).toBeNull()
    expect(attachmentContentType('no-extension')).toBeNull()
  })
})
