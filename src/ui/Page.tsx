import type { ReactNode } from 'react'

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
      <h1 className="text-5xl">{title}</h1>
      <div className="mt-4 text-lg">{children}</div>
    </div>
  )
}
