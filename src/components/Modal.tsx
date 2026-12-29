import { useEffect, useRef } from "react"

export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    return () => d?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-lg rounded-xl2 p-5 shadow-2xl backdrop:bg-black/50"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        <button type="button" className="btn btn-ghost min-h-11" onClick={onClose}>Close</button>
      </div>
      {children}
    </dialog>
  )
}
