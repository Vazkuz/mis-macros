import type { Metadata } from 'next'
import { createClient } from '@/utils/supabase/server'
import { isAdmin } from '@/lib/auth'
import { todayLima } from '@/lib/metas'
import { hourLima, isLoggableDate, isMeal, mealForHour } from '@/lib/hoy'
import { loadLogs } from '@/lib/loadLogs'
import AgregarView from './AgregarView'

export const metadata: Metadata = { title: 'Agregar comida · Mis Macros' }

// /agregar?meal=desayuno&d=2026-11-14[&sel=dish:<id>] — pantalla completa (sin Shell).
// sel: al volver de crear un plato, ese plato aparece ya elegido.
// q: al volver de editar un plato, el texto de búsqueda que había.
export default async function AgregarPage({
  searchParams,
}: {
  searchParams: Promise<{ d?: string; meal?: string; sel?: string; q?: string }>
}) {
  const { d, meal, sel, q } = await searchParams
  const today = todayLima()
  // Pasado o hasta hoy + 30 (los días futuros entran como planificado).
  const date = isLoggableDate(d, today) ? d : today
  const initialMeal = isMeal(meal) ? meal : mealForHour(hourLima())

  const supabase = await createClient()
  const [logs, admin] = await Promise.all([loadLogs(supabase, date), isAdmin()])

  return (
    <AgregarView
      key={date}
      date={date}
      isToday={date === today}
      initialMeal={initialMeal}
      initialLogs={logs ?? []}
      initialDishId={sel?.match(/^dish:(\d+)$/)?.[1] ?? null}
      initialQuery={typeof q === 'string' ? q.slice(0, 100) : ''}
      isAdmin={admin}
    />
  )
}
