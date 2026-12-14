// Plan semanal de entrenos con calorías cicladas. Funciones puras: las usan
// /meta (tarjeta "Tu semana") y Hoy (meta del día). Sin React ni Supabase.
//
// Semana = lunes a domingo (fechas de Lima). Los días de entreno comen D kcal
// más que los de descanso y el promedio de la semana es la meta diaria M.
// Los días congelados (locked_kcal) conservan su valor y el resto del
// presupuesto semanal (7·M − Σ congelados) se reparte entre los demás.

import { addDays } from '@/lib/hoy'
import type { Goals } from '@/lib/metas'

export const DIFF_MIN = 0
export const DIFF_MAX = 800
export const DIFF_STEP = 50
export const DIFF_DEFAULT = 400

export type WeekDays = boolean[] // 7 valores, lun..dom
export type LockedKcal = Record<string, number> // 'YYYY-MM-DD' → kcal

/** Fila de training_weeks. */
export type TrainingWeek = { weekStart: string; days: WeekDays; lockedKcal: LockedKcal }

export const NO_TRAINING: WeekDays = [false, false, false, false, false, false, false]

/** Lunes de la semana de `iso` ('YYYY-MM-DD'). */
export function weekStartOf(iso: string): string {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay() // 0 = domingo
  return addDays(iso, -((dow + 6) % 7))
}

/** Las 7 fechas de la semana que empieza en `start`. */
export function weekDates(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic']

/** "14 – 20 dic" o "28 dic – 3 ene". */
export function weekRangeLabel(start: string): string {
  const end = addDays(start, 6)
  const [, m1, d1] = start.split('-').map(Number)
  const [, m2, d2] = end.split('-').map(Number)
  return m1 === m2
    ? `${d1} – ${d2} ${MESES[m2 - 1]}`
    : `${d1} ${MESES[m1 - 1]} – ${d2} ${MESES[m2 - 1]}`
}

/**
 * Semana a usar para `start`: su fila si existe; si no, los días de la semana
 * anterior más reciente que tenga fila (sin congelados); si no hay ninguna,
 * todo descanso. `rows` puede venir en cualquier orden.
 */
export function resolveWeek(rows: TrainingWeek[], start: string): TrainingWeek {
  let prev: TrainingWeek | null = null
  for (const r of rows) {
    if (r.weekStart === start) return r
    if (r.weekStart < start && (!prev || r.weekStart > prev.weekStart)) prev = r
  }
  return { weekStart: start, days: prev ? [...prev.days] : [...NO_TRAINING], lockedKcal: {} }
}

const round10 = (n: number) => Math.round(n / 10) * 10

export type WeekPlan = {
  /** Meta de un día de descanso y de entreno (no congelados), redondeadas a 10. */
  rest: number
  train: number
  /** Meta de cada día (lun..dom): congelado → su valor guardado. */
  kcal: number[]
  locked: boolean[]
}

/**
 * Reparto de la semana. Sin congelados: R = M − n·D/7, E = R + D.
 * Con congelados: B = 7·M − Σ congelados; entre los k días libres con m de
 * entreno, R = (B − m·D)/k y E = R + D. (Si no queda ningún día libre, R y E
 * salen de la fórmula sin congelados, solo para mostrarlos.)
 */
export function planWeek(M: number, D: number, week: TrainingWeek): WeekPlan {
  const dates = weekDates(week.weekStart)
  const locked = dates.map((d) => Number.isFinite(week.lockedKcal[d]))
  let lockedSum = 0
  let k = 0
  let m = 0
  dates.forEach((d, i) => {
    if (locked[i]) lockedSum += week.lockedKcal[d]
    else {
      k++
      if (week.days[i]) m++
    }
  })
  const n = week.days.filter(Boolean).length
  const rawRest = k > 0 ? (7 * M - lockedSum - m * D) / k : M - (n * D) / 7
  const rest = round10(rawRest)
  const train = round10(rawRest + D)
  const kcal = dates.map((d, i) =>
    locked[i] ? week.lockedKcal[d] : week.days[i] ? train : rest
  )
  return { rest, train, kcal, locked }
}

/**
 * Congela con el plan ACTUAL (antes del cambio) los días < `today` que aún no
 * estén congelados. Devuelve un locked_kcal nuevo (o el mismo si no cambia).
 */
export function freezePast(M: number, D: number, week: TrainingWeek, today: string): LockedKcal {
  const dates = weekDates(week.weekStart)
  if (dates[0] >= today) return week.lockedKcal
  const plan = planWeek(M, D, week)
  let next: LockedKcal | null = null
  dates.forEach((d, i) => {
    if (d < today && !plan.locked[i]) {
      next ??= { ...week.lockedKcal }
      next[d] = plan.kcal[i]
    }
  })
  return next ?? week.lockedKcal
}

export type DayGoals = {
  kcal: number
  protein: number
  carbs: number
  fat: number
  isTraining: boolean
}

/**
 * Macros de un día: proteína y grasa fijas (g/kg × peso, iguales todos los
 * días) y los carbohidratos se llevan el resto de las kcal.
 */
export function macrosForKcal(goals: Goals, kcal: number) {
  const protein = goals.proteinG
  const fat = goals.fatG
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return { protein, carbs, fat }
}

/**
 * Meta del día `date`. `week` es la semana resuelta (resolveWeek) que
 * contiene a `date`; `goals` la meta diaria de siempre (computeGoals).
 */
export function goalsForDate(
  date: string,
  goals: Goals,
  diff: number,
  week: TrainingWeek
): DayGoals {
  const i = weekDates(week.weekStart).indexOf(date)
  const plan = planWeek(goals.kcal, diff, week)
  const kcal = i >= 0 ? plan.kcal[i] : goals.kcal
  return { kcal, ...macrosForKcal(goals, kcal), isTraining: i >= 0 && Boolean(week.days[i]) }
}

/** ¿El descanso queda por debajo del metabolismo basal? */
export const restBelowBmr = (plan: WeekPlan, goals: Goals) => plan.rest < goals.bmr

export const clampDiff = (d: number) =>
  Math.min(DIFF_MAX, Math.max(DIFF_MIN, Math.round(d / DIFF_STEP) * DIFF_STEP))

/** Normaliza lo que viene de la base. */
export function toTrainingWeek(r: Record<string, unknown>): TrainingWeek {
  const raw = Array.isArray(r.days) ? r.days : []
  const days = Array.from({ length: 7 }, (_, i) => raw[i] === true)
  const lk = (r.locked_kcal ?? {}) as Record<string, unknown>
  const lockedKcal: LockedKcal = {}
  for (const [k, v] of Object.entries(lk)) {
    const n = Number(v)
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(n)) lockedKcal[k] = n
  }
  return { weekStart: String(r.week_start), days, lockedKcal }
}

export const TRAINING_WEEK_SELECT = 'week_start, days, locked_kcal'
