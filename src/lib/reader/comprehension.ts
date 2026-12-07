// Questions on what was heard (the listening practice, src/pages/ListenPage.tsx), made by Gemini
// (supabase/functions/lookup, actions "quiz" and "grade"): two to choose from, with why the answer
// is right, and one to answer in one's own words, which Gemini then checks — understanding first,
// with the answer said better and one language slip pointed out.

import type { TargetLang } from '../target'
import { supabase } from '../supabase'

export type Quiz = {
  choice: Array<{ question: string; options: string[]; answer: number; why: string }>
  open: { question: string; sample: string }
}

export type Graded = { score: 0 | 1 | 2; feedback: string; better: string }

export type AiState<T> = { state: 'ok'; result: T } | { state: 'off' | 'limited' | 'failed' }

type Reply<T> = { available?: boolean; limited?: boolean; failed?: boolean; result?: T }

async function call<T>(body: Record<string, unknown>): Promise<AiState<T>> {
  if (!supabase) return { state: 'failed' }
  const { data, error } = await supabase.functions.invoke<Reply<T>>('lookup', { body })
  if (error || !data) return { state: 'failed' }
  if (!data.available) return { state: 'off' }
  if (data.limited) return { state: 'limited' }
  if (!data.result) return { state: 'failed' }
  return { state: 'ok', result: data.result }
}

/** The passage sent: what was heard, at most 6,000 characters (the server keeps no more). */
export function passageOf(sentences: readonly string[]): string {
  return sentences.join(' ').replace(/\s+/g, ' ').trim().slice(0, 6000)
}

export function makeQuiz(passage: string, from: TargetLang, target: string): Promise<AiState<Quiz>> {
  return call<Quiz>({ action: 'quiz', passage, from, target })
}

export function gradeAnswer(passage: string, question: string, answer: string, sample: string, from: TargetLang, target: string): Promise<AiState<Graded>> {
  return call<Graded>({ action: 'grade', passage, question, answer, sample, from, target })
}
