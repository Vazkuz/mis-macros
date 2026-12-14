import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { isAdmin } from '@/lib/auth'
import FoodForm from '../FoodForm'

export const metadata: Metadata = { title: 'Nuevo alimento · Mis Macros' }

// /alimentos/nuevo — pantalla completa (sin Shell). Solo admin.
export default async function NuevoAlimentoPage() {
  // redirect() fuera de try/catch: isAdmin() ya atrapa sus propios errores.
  if (!(await isAdmin())) redirect('/alimentos')
  return <FoodForm food={null} />
}
