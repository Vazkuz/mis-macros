'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import { addDays } from '@/lib/hoy'
import type { Goals } from '@/lib/metas'
import {
  DIFF_MAX,
  DIFF_MIN,
  DIFF_STEP,
  planWeek,
  weekDates,
  weekRangeLabel,
  weekStartOf,
  type TrainingWeek,
} from '@/lib/weekPlan'

const LETRAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const fmt = (n: number) => Math.round(n).toLocaleString('es-PE')
/** Semanas hacia adelante que se pueden planificar. */
const WEEKS_AHEAD = 4

const navBtn =
  'flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-bg disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent'
const stepBtn =
  'flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-line-strong bg-card disabled:cursor-default disabled:opacity-40'

export default function WeekCard({
  today,
  goals,
  rows,
  diff,
  weekFor,
  onToggle,
  onDiff,
}: {
  today: string
  /** Meta que se muestra (la del formulario, en vivo). */
  goals: Goals | null
  rows: TrainingWeek[]
  diff: number
  weekFor: (start: string) => TrainingWeek
  onToggle: (start: string, i: number) => void
  onDiff: (diff: number) => void
}) {
  const currentStart = weekStartOf(today)
  const [start, setStart] = useState(currentStart)
  const [highlight, setHighlight] = useState(false)
  const ref = useRef<HTMLElement>(null)

  // /meta#semana (desde la pastilla de Hoy): baja hasta la tarjeta y la resalta.
  useEffect(() => {
    if (window.location.hash !== '#semana') return
    ref.current?.scrollIntoView({ block: 'start' })
    const on = setTimeout(() => setHighlight(true), 0)
    const off = setTimeout(() => setHighlight(false), 1500)
    return () => {
      clearTimeout(on)
      clearTimeout(off)
    }
  }, [])

  const firstRow = rows.reduce<string | null>(
    (min, r) => (min == null || r.weekStart < min ? r.weekStart : min),
    null
  )
  const minStart = firstRow && firstRow < currentStart ? firstRow : currentStart
  const maxStart = addDays(currentStart, 7 * WEEKS_AHEAD)

  const week = weekFor(start)
  const dates = weekDates(start)
  const plan = goals ? planWeek(goals.kcal, diff, week) : null
  const readOnly = dates[6] < today

  return (
    <section
      id="semana"
      ref={ref}
      className={`flex scroll-mt-[76px] flex-col gap-3 rounded-2xl border bg-card p-4 transition-colors duration-300 ${
        highlight ? 'border-carb' : 'border-line'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg">Tu semana</h2>
        <div className="flex items-center">
          <button
            type="button"
            aria-label="Semana anterior"
            disabled={start <= minStart}
            onClick={() => setStart(addDays(start, -7))}
            className={navBtn}
          >
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-[92px] text-center text-sm font-semibold whitespace-nowrap">
            {weekRangeLabel(start)}
          </span>
          <button
            type="button"
            aria-label="Semana siguiente"
            disabled={start >= maxStart}
            onClick={() => setStart(addDays(start, 7))}
            className={navBtn}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1" role="group" aria-label="Días de entreno">
        {dates.map((d, i) => {
          const on = week.days[i]
          const past = d < today
          const isToday = d === today
          return (
            <button
              key={d}
              type="button"
              aria-pressed={on}
              aria-label={`${d}: ${on ? 'entreno' : 'descanso'}`}
              disabled={past}
              onClick={() => onToggle(start, i)}
              className={`flex h-[62px] min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border leading-none disabled:cursor-default ${
                on ? 'border-train bg-train text-white' : 'border-line bg-card'
              } ${past ? 'opacity-45' : ''} ${isToday ? 'outline-[1.5px] outline-offset-1 outline-ink outline' : ''}`}
            >
              <span className={`text-[11px] font-semibold ${on ? 'text-white/80' : 'text-muted'}`}>
                {LETRAS[i]}
              </span>
              <span className="num text-[15px]">{Number(d.slice(8))}</span>
              {plan && (
                <span className={`text-[10px] ${on ? 'text-white/80' : 'text-muted'}`}>
                  {fmt(plan.kcal[i])}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">Diferencia</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Restar 50 kcal"
            disabled={readOnly || diff <= DIFF_MIN}
            onClick={() => onDiff(diff - DIFF_STEP)}
            className={stepBtn}
          >
            <Minus size={16} />
          </button>
          <span className="num min-w-[84px] text-center text-[15px]">+{diff} kcal</span>
          <button
            type="button"
            aria-label="Sumar 50 kcal"
            disabled={readOnly || diff >= DIFF_MAX}
            onClick={() => onDiff(diff + DIFF_STEP)}
            className={stepBtn}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      {plan && goals && plan.rest < goals.bmr && (
        <p className="rounded-[10px] bg-warn-bg px-3 py-2 text-sm text-warn">
          Descanso bajo tu metabolismo basal
        </p>
      )}
    </section>
  )
}
