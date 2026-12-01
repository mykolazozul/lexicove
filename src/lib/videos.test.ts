import { describe, expect, it } from 'vitest'
import { clock, cueAt, momentLink, parseCaptions } from './videos'

describe('parseCaptions', () => {
  it('reads SRT', () => {
    const cues = parseCaptions('1\n00:00:01,000 --> 00:00:03,500\n<i>Hello</i> there.\n\n2\n00:00:04,000 --> 00:00:06,000\n- How are you?\n')
    expect(cues).toEqual([
      { start: 1, end: 3.5, text: 'Hello there.' },
      { start: 4, end: 6, text: 'How are you?' },
    ])
  })
  it('reads WebVTT and drops repeated text of auto subtitles', () => {
    const cues = parseCaptions('WEBVTT\n\n00:01.000 --> 00:02.000 align:start\nwe need to\n\n00:02.000 --> 00:03.000\nwe need to deal with it\n')
    expect(cues.map((c) => c.text)).toEqual(['we need to', 'deal with it'])
    expect(cues[1]!.start).toBe(2)
  })
  it('splits plain text into sentences without times', () => {
    const cues = parseCaptions('First one. Second one!')
    expect(cues.map((c) => c.text)).toEqual(['First one.', 'Second one!'])
    expect(Number.isNaN(cues[0]!.start)).toBe(true)
  })
})

describe('cueAt', () => {
  const cues = [
    { start: 1, end: 3, text: 'a' },
    { start: 4, end: 6, text: 'b' },
  ]
  it('finds the line being said', () => {
    expect(cueAt(cues, 0)).toBe(-1)
    expect(cueAt(cues, 2)).toBe(0)
    expect(cueAt(cues, 5)).toBe(1)
  })
})

describe('clock and momentLink', () => {
  it('formats', () => {
    expect(clock(83)).toBe('1:23')
    expect(clock(3723)).toBe('1:02:03')
    expect(momentLink('abcDEF123', 83.9)).toBe('https://youtu.be/abcDEF123?t=83')
  })
})
