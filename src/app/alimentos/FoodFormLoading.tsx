import { Bone, Loading } from '@/components/Skeleton'

// Formulario de alimento a pantalla completa: cabecera y campos.
export default function FoodFormLoading() {
  return (
    <Loading>
      <div className="fixed inset-x-0 top-0 mx-auto flex h-dvh max-w-[760px] flex-col bg-bg">
        <div className="flex flex-none items-center gap-3 border-b border-line bg-card px-4 pt-[max(10px,env(safe-area-inset-top))] pb-2.5">
          <div className="flex h-11 items-center gap-3">
            <Bone className="h-6 w-6" />
            <Bone className="h-5 w-40" />
          </div>
        </div>
        <div className="flex flex-col gap-3 px-4 py-3">
          <Bone className="h-4 w-20" />
          <Bone className="h-12 w-full" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-2">
              <Bone className="h-11 w-24 rounded-full" />
              <Bone className="h-11 w-24 rounded-full" />
            </div>
          ))}
          <div className="grid grid-cols-3 gap-3">
            <Bone className="h-12" />
            <Bone className="h-12" />
            <Bone className="h-12" />
          </div>
          <Bone className="h-12 w-full" />
        </div>
      </div>
    </Loading>
  )
}
