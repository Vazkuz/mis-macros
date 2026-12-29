'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { todayLima } from '@/lib/metas'
import { MAX_DAYS_AHEAD, addDays, dayLabel, isLoggableDate } from '@/lib/hoy'

const btn =
  'inline-flex h-11 w-10 items-center justify-center rounded-[10px] text-muted hover:bg-bg'

/**
 * "‹ Vie 14/11 ›" en la cabecera de Hoy. La fecha vive en ?d=YYYY-MM-DD:
 * cualquier día pasado y hasta hoy + 30. Fuera de hoy aparece el botón "Hoy".
 */
export default function HeaderDate() {
  const params = useSearchParams()
  const today = todayLima()
  const d = params.get('d')
  const date = isLoggableDate(d, today) ? d : today
  const prev = addDays(date, -1)
  const next = addDays(date, 1)
  const max = addDays(today, MAX_DAYS_AHEAD)
  const hrefFor = (iso: string) => (iso === today ? '/' : `/?d=${iso}`)
  const label = date === addDays(today, 1) ? 'Mañana' : dayLabel(date)

  return (
    <div className="flex items-center gap-1">
      {date !== today && (
        <Link
          href="/"
          // data-hoy: en pantallas muy angostas la cabecera oculta el texto del logo.
          data-hoy=""
          className="inline-flex h-8 shrink-0 items-center rounded-full border border-line-strong px-2.5 text-xs font-semibold text-acc hover:bg-acc-soft"
        >
          Hoy
        </Link>
      )}
      <div className="flex items-center">
        <Link href={hrefFor(prev)} aria-label="Día anterior" className={btn}>
          <ChevronLeft size={20} strokeWidth={2.5} aria-hidden="true" />
        </Link>
        <span className="min-w-[76px] text-center text-sm font-semibold" aria-live="polite">
          {label}
        </span>
        {next <= max ? (
          <Link href={hrefFor(next)} aria-label="Día siguiente" className={btn}>
            <ChevronRight size={20} strokeWidth={2.5} aria-hidden="true" />
          </Link>
        ) : (
          <span aria-hidden="true" className={`${btn} opacity-30 hover:bg-transparent`}>
            <ChevronRight size={20} strokeWidth={2.5} />
          </span>
        )}
      </div>
    </div>
  )
}
