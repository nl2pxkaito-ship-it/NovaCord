import { describe, expect, it } from 'vitest'
import {
  createDirectMessageGifToken,
  isCommunityGifUrl,
  parseDirectMessageContent,
} from './directMessageMedia'

describe('direct message media', () => {
  it('accepts only HTTPS GIF URLs for community GIFs', () => {
    expect(isCommunityGifUrl('https://cdn.example.com/reaction.gif?size=large')).toBe(true)
    expect(isCommunityGifUrl('http://cdn.example.com/reaction.gif')).toBe(false)
    expect(isCommunityGifUrl('https://cdn.example.com/reaction.png')).toBe(false)
  })

  it('parses valid community GIF tokens while preserving surrounding text', () => {
    const url = 'https://cdn.example.com/reaction.gif?size=large'
    const text = `Hello ${createDirectMessageGifToken(url)} !`

    expect(parseDirectMessageContent(text)).toEqual([
      { type: 'text', value: 'Hello ' },
      { type: 'gif', url },
      { type: 'text', value: ' !' },
    ])
  })

  it('keeps malformed or non-GIF tokens as ordinary text', () => {
    const text = '[[novacord-gif:https%3A%2F%2Fcdn.example.com%2Fimage.png]]'

    expect(parseDirectMessageContent(text)).toEqual([{ type: 'text', value: text }])
    expect(() => createDirectMessageGifToken('https://cdn.example.com/image.png')).toThrow('HTTPS')
  })
})
