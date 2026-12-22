import type { Query } from './db.js'

export const norm = (s: string) => String(s ?? '').toLowerCase().replace(/[.,!?;:'"`’()«»]/g, '').replace(/\s+/g, ' ').trim()
/** typed answer matches any of the comma/semicolon/slash separated variants */
export const answerOk = (input: string, target: string) => !!norm(input) && target.split(/[,;/]/).some((x) => norm(x) === norm(input))

export function checkPractice(mode: string, w: { term: string; meaning: string }, answer: unknown, known: unknown) {
  const a = typeof answer === 'string' ? answer : ''
  switch (mode) {
    case 'cards': return { ok: known === true, answer: w.meaning }
    case 'choice': case 'match': case 'speed': case 'memory': return { ok: norm(a) === norm(w.meaning), answer: w.meaning }
    // the player saw (term, answer) and claims it is / is not a real pair
    case 'truefalse': return { ok: (norm(a) === norm(w.meaning)) === (known === true), answer: w.meaning }
    case 'listen': case 'scramble': case 'hangman': return { ok: answerOk(a, w.term), answer: w.term }
    default: return { ok: answerOk(a, w.meaning), answer: w.meaning }
  }
}

/** spaced repetition box + daily activity; called inside a transaction */
export async function bumpWord(t: Query, uid: string, wordId: string | null, ok: boolean) {
  if (wordId) {
    await t(`update words set last_seen = now(), correct = correct + $3, wrong = wrong + $4,
             box = case when $5 then least(5, box + 1) else greatest(0, box - 2) end
             where id = $1 and owner_id = $2`, [wordId, uid, ok ? 1 : 0, ok ? 0 : 1, ok])
  }
  await t(`insert into activity (user_id, day, answers, correct) values ($1, current_date, 1, $2)
           on conflict (user_id, day) do update set answers = activity.answers + 1, correct = activity.correct + excluded.correct`, [uid, ok ? 1 : 0])
}
