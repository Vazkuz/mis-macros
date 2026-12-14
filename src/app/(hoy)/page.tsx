import { createClient } from '@/utils/supabase/server'
import { computeGoals, todayLima } from '@/lib/metas'
import { goalsInputFrom, loadProfileAndWeight, loadTrainingWeekFor } from '@/lib/profile'
import { goalsForDate, resolveWeek, weekDates, weekStartOf } from '@/lib/weekPlan'
import { hourLima, isIsoDate, isMeal, mealForHour } from '@/lib/hoy'
import { loadLogs } from '@/lib/loadLogs'
import HoyView from './HoyView'

export default async function Hoy({
  searchParams,
}: {
  searchParams: Promise<{ d?: string; meal?: string; open?: string }>
}) {
  const { d, meal, open } = await searchParams
  const today = todayLima()
  // ?d=YYYY-MM-DD; nunca un día futuro.
  const date = isIsoDate(d) && d <= today ? d : today

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const start = weekStartOf(date)
  const [{ profile, lastWeight }, logs, weekRows] = await Promise.all([
    loadProfileAndWeight(supabase, user?.id ?? ''),
    loadLogs(supabase, date),
    loadTrainingWeekFor(supabase, user?.id ?? '', start),
  ])

  const goals = computeGoals(goalsInputFrom(profile, lastWeight))
  const week = resolveWeek(weekRows, start)
  // Meta del día que se está viendo (calorías cicladas por el plan semanal).
  const dayGoals = goals ? goalsForDate(date, goals, profile.trainKcalDiff, week) : null
  const isTraining = week.days[weekDates(start).indexOf(date)] ?? false

  return (
    <HoyView
      // Remonta al cambiar de día: el estado optimista es por fecha.
      key={date}
      date={date}
      isToday={date === today}
      initialLogs={logs ?? []}
      loadError={logs === null}
      goals={dayGoals}
      isTraining={isTraining}
      // ?meal= al volver de /agregar; si no, según la hora de Lima.
      defaultMeal={isMeal(meal) ? meal : mealForHour(hourLima())}
      // ?open= al volver de /comida: esa fila arranca desplegada.
      initialOpenId={open && /^\d+$/.test(open) ? open : null}
    />
  )
}

