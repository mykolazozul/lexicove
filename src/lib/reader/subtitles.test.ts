import { describe, expect, it } from 'vitest'
import { subtitlePages, youTubeId } from './subtitles'
import { HEADING } from './ocr'

describe('subtitles to read', () => {
  it('reads a transcript copied from YouTube, in parts with their times', () => {
    const text = ['0:00', 'Hello and welcome.', '0:04', 'Today we talk about cheese.', '5:10', 'Now the second part.', '5:15', 'It goes on.'].join('\n')
    const pages = subtitlePages(text)
    expect(pages).toHaveLength(2)
    expect(pages[0]!.paragraphs[0]).toBe(`${HEADING}▶ 0:00`)
    expect(pages[0]!.paragraphs[1]).toBe('Hello and welcome. Today we talk about cheese.')
    expect(pages[1]!.paragraphs[0]).toBe(`${HEADING}▶ 5:10`)
  })

  it('reads WebVTT and drops the lines automatic subtitles repeat', () => {
    const vtt = 'WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nfirst line\n\n00:00:03.000 --> 00:00:05.000\nfirst line\n\n00:00:05.000 --> 00:00:07.000\n[Music] second line\n'
    const pages = subtitlePages(vtt)
    expect(pages[0]!.paragraphs.slice(1)).toEqual(['first line second line'])
  })

  it('finds the video in a link', () => {
    expect(youTubeId('https://www.youtube.com/watch?v=arj7oStGLkU&t=10s')).toBe('arj7oStGLkU')
    expect(youTubeId('https://youtu.be/arj7oStGLkU')).toBe('arj7oStGLkU')
    expect(youTubeId('https://example.com/watch?v=x')).toBeNull()
  })
})
