import type { Metadata } from 'next'
import { notFound, redirect, unstable_rethrow } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { isAdmin } from '@/lib/auth'
import { loadFoodById, type Food } from '@/lib/foods'
import FoodForm from '../../FoodForm'

export const metadata: Metadata = { title: 'Editar alimento · Mis Macros' }

async function loadFoodSafe(id: string): Promise<Food | null> {
  try {
    return await loadFoodById(await createClient(), id)
  } catch (err) {
    unstable_rethrow(err)
    console.error('No se pudo cargar el alimento:', err)
    return null
  }
}

// /alimentos/[id]/editar — pantalla completa (sin Shell). Solo admin.
export default async function EditarAlimentoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  // redirect() fuera de try/catch.
  if (!(await isAdmin())) redirect('/alimentos')
  if (!/^\d+$/.test(id)) notFound()

  const food = await loadFoodSafe(id)
  if (!food) notFound()
  return <FoodForm key={food.id} food={food} />
}
