'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import ConfirmDialog from '@/components/ConfirmDialog'
import { flashToast } from '@/components/Toast'
import { useVisibleViewportStyle } from '@/lib/useVisualViewport'
import { createFood, deleteFood, updateFood, type FoodInput } from '@/app/actions'
import {
  SOURCE_LABEL,
  basisLabel,
  kcalOf,
  type Food,
  type FoodBasis,
  type FoodSource,
  type FoodUnit,
} from '@/lib/foods'

type Draft = {
  name: string
  source: FoodSource
  basis: FoodBasis
  unitLabel: FoodUnit
  gramsPerUnit: string
  protein: string
  carbs: string
  fat: string
}

function draftFrom(food: Food | null): Draft {
  if (!food) {
    return {
      name: '',
      source: 'producto',
      basis: '100g',
      unitLabel: 'g',
      gramsPerUnit: '',
      protein: '0',
      carbs: '0',
      fat: '0',
    }
  }
  return {
    name: food.name,
    source: food.source,
    basis: food.basis,
    unitLabel: food.unit_label,
    gramsPerUnit: food.grams_per_unit != null ? String(food.grams_per_unit) : '',
    protein: String(food.protein),
    carbs: String(food.carbs),
    fat: String(food.fat),
  }
}

const num = (s: string) => {
  const n = parseFloat(s.replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

const inputClass =
  'min-h-12 w-full min-w-0 rounded-xl border border-line-strong bg-card px-3 text-base focus:outline-3 focus:outline-focus'
const labelClass = 'text-sm font-semibold'

function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`min-h-11 cursor-pointer rounded-full border px-[18px] font-semibold ${
              on ? 'border-acc bg-acc text-white' : 'border-line-strong bg-card'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** ¿Es un campo que abre el teclado? */
const isField = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement

/**
 * /alimentos/nuevo y /alimentos/[id]/editar (solo admin): pantalla completa
 * con el mismo patrón que /agregar y /platos. Cabecera fija y un único
 * contenedor que se desplaza; el campo enfocado se centra sobre el teclado.
 */
export default function FoodForm({ food }: { food: Food | null }) {
  const router = useRouter()
  const viewportStyle = useVisibleViewportStyle()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<Draft>(() => draftFrom(food))
  const [error, setError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }))
    setError(null)
  }

  const p = num(draft.protein)
  const c = num(draft.carbs)
  const g = num(draft.fat)
  const kcal = kcalOf(p, c, g)
  // Misma etiqueta que en la lista: "por unidad (200 mL)", "por 100 g"…
  const per = basisLabel({
    basis: draft.basis,
    unit_label: draft.unitLabel,
    grams_per_unit: draft.basis === 'unit' ? num(draft.gramsPerUnit) || null : null,
  })

  // El teclado abre (y achica la pantalla) DESPUÉS del foco: se centra el
  // campo al enfocarlo y otra vez cada vez que cambia el alto visible.
  useEffect(() => {
    const box = scrollRef.current
    const view = window.visualViewport
    if (!box) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const center = () => {
      const el = document.activeElement
      if (isField(el) && box.contains(el)) el.scrollIntoView({ block: 'center' })
    }
    const later = () => {
      clearTimeout(timer)
      timer = setTimeout(center, 60)
    }
    const onFocus = (e: FocusEvent) => {
      if (isField(e.target as Element)) later()
    }
    box.addEventListener('focusin', onFocus)
    view?.addEventListener('resize', later)
    window.addEventListener('resize', later)
    return () => {
      clearTimeout(timer)
      box.removeEventListener('focusin', onFocus)
      view?.removeEventListener('resize', later)
      window.removeEventListener('resize', later)
    }
  }, [])

  function goBack() {
    if (window.history.length > 1) router.back()
    else router.replace('/alimentos')
  }

  function finish(message: string) {
    flashToast(message)
    router.replace('/alimentos')
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const name = draft.name.trim()
    if (!name) return setError('Ponle un nombre al alimento.')
    const gramsPerUnit = draft.basis === 'unit' ? num(draft.gramsPerUnit) : null
    if (draft.basis === 'unit' && !(gramsPerUnit && gramsPerUnit > 0)) {
      return setError('Pon la cantidad por unidad.')
    }
    const input: FoodInput = {
      name,
      source: draft.source,
      basis: draft.basis,
      unitLabel: draft.unitLabel,
      gramsPerUnit,
      protein: p,
      carbs: c,
      fat: g,
    }
    startTransition(async () => {
      const res = food ? await updateFood(food.id, input) : await createFood(input)
      if ('error' in res) return setError(res.error)
      finish(food ? 'Cambios guardados' : `${name} creado`)
    })
  }

  function handleDelete() {
    if (!food) return
    startTransition(async () => {
      const res = await deleteFood(food.id)
      setConfirmOpen(false)
      if ('error' in res) return setError(res.error)
      finish(`${food.name} eliminado`)
    })
  }

  return (
    <div
      className="fixed inset-x-0 top-0 mx-auto flex max-w-[760px] flex-col bg-bg"
      style={viewportStyle}
    >
      <header className="flex flex-none items-center gap-1 border-b border-line bg-card px-4 pt-[max(10px,env(safe-area-inset-top))] pb-2.5">
        <button
          type="button"
          onClick={goBack}
          aria-label="Volver"
          className="-ml-2 inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-ink hover:bg-bg"
        >
          <ArrowLeft size={22} strokeWidth={2.25} aria-hidden="true" />
        </button>
        <h1 className="min-w-0 truncate text-lg">{food ? 'Editar alimento' : 'Nuevo alimento'}</h1>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 px-4 pt-3 pb-[max(24px,env(safe-area-inset-bottom))]"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="fName" className={labelClass}>
              Nombre
            </label>
            <input
              id="fName"
              required
              maxLength={120}
              placeholder="Ej. Yogurt griego Gloria"
              value={draft.name}
              onChange={(e) => set('name', e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>Fuente</span>
            <Seg
              label="Fuente"
              value={draft.source}
              onChange={(v) => set('source', v)}
              options={(['ins', 'plato', 'producto'] as const).map((v) => ({
                value: v,
                label: SOURCE_LABEL[v],
              }))}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>Medida</span>
            <Seg
              label="Medida"
              value={draft.basis}
              onChange={(v) => set('basis', v)}
              options={[
                { value: '100g', label: `Por 100 ${draft.unitLabel}` },
                { value: 'unit', label: 'Por unidad' },
              ]}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>Unidad</span>
            <Seg
              label="Unidad"
              value={draft.unitLabel}
              onChange={(v) => set('unitLabel', v)}
              options={[
                { value: 'g', label: 'g' },
                { value: 'mL', label: 'mL' },
              ]}
            />
          </div>

          {draft.basis === 'unit' && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="fGr" className={labelClass}>
                {draft.unitLabel === 'mL' ? 'mL por unidad' : 'Gramos por unidad'}
              </label>
              <input
                id="fGr"
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                placeholder={draft.unitLabel === 'mL' ? '200' : '50'}
                value={draft.gramsPerUnit}
                onChange={(e) => set('gramsPerUnit', e.target.value)}
                className={inputClass}
              />
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            {(
              [
                ['protein', 'fP', 'Proteína (g)'],
                ['carbs', 'fC', 'Carbos (g)'],
                ['fat', 'fG', 'Grasa (g)'],
              ] as const
            ).map(([key, id, label]) => (
              <div key={key} className="flex min-w-0 flex-col gap-1.5">
                <label htmlFor={id} className={labelClass}>
                  {label}
                </label>
                <input
                  id={id}
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={0}
                  value={draft[key]}
                  onChange={(e) => set(key, e.target.value)}
                  className={inputClass}
                />
              </div>
            ))}
          </div>

          <p className="text-[13px] text-muted" aria-live="polite">
            <b className="text-ink">{Math.round(kcal).toLocaleString('es-PE')} kcal</b> {per}
          </p>
          <p className="text-xs text-muted">Copia los valores de la tabla nutricional del empaque.</p>

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="min-h-12 w-full cursor-pointer rounded-xl bg-acc px-[18px] text-[15px] font-semibold text-white disabled:cursor-not-allowed disabled:bg-disabled"
          >
            {isPending && !confirmOpen ? 'Guardando…' : food ? 'Guardar cambios' : 'Guardar alimento'}
          </button>

          {food && (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={isPending}
              className="min-h-12 w-full cursor-pointer rounded-xl border border-danger-line bg-card px-[18px] text-[15px] font-semibold text-danger disabled:opacity-60"
            >
              Eliminar alimento
            </button>
          )}

          <ConfirmDialog
            open={confirmOpen}
            title="¿Eliminar alimento?"
            description={`Se borrará “${food?.name ?? ''}” de la base de alimentos. Tus registros pasados con este alimento se mantienen.`}
            confirmLabel={isPending ? 'Eliminando…' : 'Eliminar'}
            danger
            busy={isPending}
            onConfirm={handleDelete}
            onCancel={() => setConfirmOpen(false)}
          />
        </form>
      </div>
    </div>
  )
}
