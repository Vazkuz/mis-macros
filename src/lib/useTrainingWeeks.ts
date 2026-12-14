'use client'

import { useCallback, useRef, useState } from 'react'
import { saveTrainDiff, saveTrainingWeek } from '@/app/actions'
import {
  freezePast,
  resolveWeek,
  weekDates,
  weekStartOf,
  type TrainingWeek,
} from '@/lib/weekPlan'

type State = { rows: TrainingWeek[]; diff: number }

const ERROR = 'No se pudo guardar. Inténtalo de nuevo.'

function withRow(rows: TrainingWeek[], week: TrainingWeek): TrainingWeek[] {
  const rest = rows.filter((r) => r.weekStart !== week.weekStart)
  return [...rest, week]
}

/**
 * Semanas de entreno y diferencia D de /meta. Optimista: cada cambio se ve
 * al instante y se guarda en cola (en orden); si uno falla, se vuelve a lo
 * último guardado, se descartan los pendientes y se avisa.
 *
 * Antes de guardar un cambio, los días pasados de esa semana se congelan con
 * el plan anterior (`M` = meta diaria guardada; sin meta no hay qué congelar).
 */
export function useTrainingWeeks(
  initialRows: TrainingWeek[],
  initialDiff: number,
  showToast: (text: string) => void
) {
  const [state, setState] = useState<State>({ rows: initialRows, diff: initialDiff })
  const current = useRef<State>(state)
  const confirmed = useRef<State>(state)
  const chain = useRef<Promise<void>>(Promise.resolve())
  const generation = useRef(0)

  const commit = useCallback(
    (next: State, save: () => Promise<{ error: string } | { ok: true }>) => {
      current.current = next
      setState(next)
      const gen = generation.current
      chain.current = chain.current.then(async () => {
        if (gen !== generation.current) return
        let res: { error: string } | { ok: true }
        try {
          res = await save()
        } catch {
          res = { error: ERROR }
        }
        if (gen !== generation.current) return
        if ('error' in res) {
          generation.current++
          current.current = confirmed.current
          setState(confirmed.current)
          showToast(ERROR)
        } else {
          confirmed.current = next
        }
      })
    },
    [showToast]
  )

  const weekFor = useCallback((start: string) => resolveWeek(state.rows, start), [state.rows])

  /** Alterna el día `i` (0 = lunes) de la semana `start`. Los días < hoy no cambian. */
  const toggleDay = useCallback(
    (start: string, i: number, M: number | null, today: string) => {
      const s = current.current
      const week = resolveWeek(s.rows, start)
      if (weekDates(start)[i] < today) return
      const days = week.days.map((d, j) => (j === i ? !d : d))
      const lockedKcal = M != null ? freezePast(M, s.diff, week, today) : week.lockedKcal
      const next: TrainingWeek = { weekStart: start, days, lockedKcal }
      commit({ ...s, rows: withRow(s.rows, next) }, () => saveTrainingWeek(next))
    },
    [commit]
  )

  /** Cambia D; antes congela los días pasados de la semana actual. */
  const changeDiff = useCallback(
    (diff: number, M: number | null, today: string) => {
      const s = current.current
      if (diff === s.diff) return
      const start = weekStartOf(today)
      const week = resolveWeek(s.rows, start)
      const lockedKcal = M != null ? freezePast(M, s.diff, week, today) : week.lockedKcal
      const frozen = lockedKcal !== week.lockedKcal ? { ...week, lockedKcal } : null
      const rows = frozen ? withRow(s.rows, frozen) : s.rows
      commit({ rows, diff }, () => saveTrainDiff(diff, frozen))
    },
    [commit]
  )

  return { rows: state.rows, diff: state.diff, weekFor, toggleDay, changeDiff }
}
