import { Pause, Play, Square, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Tiempo } from '../data/partidos'
import type { Id } from '../data/tipos'
import {
  VELOCIDADES,
  ajustar,
  cambiarCronometro,
  cambiarVelocidad,
  cronometroNuevo,
  empezarTiempo,
  fijar,
  formatoReloj,
  leerReloj,
  marchar,
  minutoDe,
  obtenerCronometro,
  pausar,
  segundosActuales,
  textoVelocidad,
  useCronometro,
} from '../lib/cronometro'
import { Boton } from './ui'

/** Minuto y tiempo que marca el cronómetro en vivo del partido, o null si no está en vivo. */
export function momentoEnVivo(partidoId: Id): { minuto: number; tiempo: Tiempo } | null {
  const c = obtenerCronometro(partidoId)
  if (!c) return null
  return { minuto: minutoDe(segundosActuales(c)), tiempo: c.tiempo }
}

export function empezarEnVivo(partidoId: Id) {
  cambiarCronometro(partidoId, cronometroNuevo())
}

const AJUSTES: [number, string][] = [
  [-60, "−1'"],
  [-10, '−10″'],
  [-5, '−5″'],
  [5, '+5″'],
  [10, '+10″'],
  [60, "+1'"],
]

const CLASE_AJUSTE = 'rounded-md border border-slate-600 px-2 py-1 text-xs font-medium tabular-nums text-slate-200 hover:bg-slate-700'

/** Barra del modo en vivo: reloj grande, pausa, primer/segundo tiempo y ajustes finos. */
export function BarraEnVivo({ partidoId }: { partidoId: Id }) {
  const { c, segundos, corriendo } = useCronometro(partidoId)
  const [editando, setEditando] = useState<string | null>(null)
  const poner = (f: Parameters<typeof cambiarCronometro>[1]) => cambiarCronometro(partidoId, f)

  // Teclado (cuando no se está escribiendo ni hay una ventana abierta):
  // barra espaciadora pausa o sigue; flechas ← → atrasan o adelantan 5 segundos (con Mayúscula, 1 minuto).
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (![' ', 'ArrowLeft', 'ArrowRight'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return
      const el = document.activeElement
      if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return
      if (document.querySelector('[role="dialog"]')) return
      const actual = obtenerCronometro(partidoId)
      if (!actual) return
      e.preventDefault()
      if (e.key === ' ') {
        ;(el as HTMLElement | null)?.blur?.()
        cambiarCronometro(partidoId, actual.desde === null ? marchar(actual) : pausar(actual))
      } else {
        const paso = e.shiftKey ? 60 : 5
        cambiarCronometro(partidoId, ajustar(actual, e.key === 'ArrowLeft' ? -paso : paso))
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [partidoId])

  if (!c) return null

  const confirmarHora = () => {
    const s = editando === null ? null : leerReloj(editando)
    if (s !== null) poner(fijar(c, s))
    setEditando(null)
  }

  return (
    <div className="sticky top-0 z-20 -mx-1 mb-3 rounded-xl bg-slate-900 px-4 py-3 text-white shadow-lg">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-red-300 uppercase">
          <span className={`h-2.5 w-2.5 rounded-full ${corriendo ? 'animate-pulse bg-red-500' : 'bg-slate-500'}`} />
          En vivo
        </span>

        <div className="flex rounded-lg bg-slate-800 p-0.5 text-sm">
          {(['1T', '2T'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => t !== c.tiempo && poner(empezarTiempo(t, c.velocidad ?? 1))}
              className={`rounded-md px-3 py-1 font-medium ${t === c.tiempo ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'}`}
              title={t === '1T' ? 'Primer tiempo (arranca en 00:00)' : 'Segundo tiempo (arranca en 45:00)'}
            >
              {t}
            </button>
          ))}
        </div>

        {editando !== null ? (
          <input
            autoFocus
            value={editando}
            onChange={(e) => setEditando(e.target.value)}
            onBlur={confirmarHora}
            onKeyDown={(e) => {
              if (e.key === 'Enter') confirmarHora()
              if (e.key === 'Escape') setEditando(null)
            }}
            inputMode="numeric"
            placeholder="mm:ss"
            className="w-32 rounded-md bg-slate-800 px-2 py-0.5 font-mono text-4xl font-bold tabular-nums text-white outline-none ring-2 ring-slate-500"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditando(formatoReloj(segundos))}
            title="Tocá para poner la hora exacta"
            className="font-mono text-4xl leading-none font-bold tabular-nums hover:text-slate-200"
          >
            {formatoReloj(segundos)}
          </button>
        )}

        <button
          type="button"
          onClick={() => poner(corriendo ? pausar(c) : marchar(c))}
          className={`flex h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${
            corriendo ? 'bg-amber-400 text-slate-900 hover:bg-amber-300' : 'bg-emerald-500 text-white hover:bg-emerald-400'
          }`}
        >
          {corriendo ? <Pause size={18} /> : <Play size={18} />}
          {corriendo ? 'Pausar' : segundos === 0 || segundos === 45 * 60 ? 'Arrancar' : 'Seguir'}
        </button>

        <div className="flex items-center gap-1" title="Atrasar o adelantar el reloj">
          {AJUSTES.map(([delta, texto]) => (
            <button key={delta} type="button" className={CLASE_AJUSTE} onClick={() => poner(ajustar(c, delta))}>
              {texto}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1" title="Velocidad del reloj (para seguir un video acelerado o en cámara lenta)">
          <span className="mr-1 text-xs text-slate-400">Velocidad</span>
          {VELOCIDADES.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => poner(cambiarVelocidad(c, v))}
              className={`rounded-md px-2 py-1 text-xs font-semibold tabular-nums ${
                (c.velocidad ?? 1) === v ? 'bg-sky-400 text-slate-900' : 'border border-slate-600 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {textoVelocidad(v)}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => poner(null)}
          className="ml-auto flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <Square size={12} /> Terminar en vivo
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Al tocar una tecla de la botonera se anota el minuto del reloj ({minutoDe(segundos)}' {c.tiempo}). Barra espaciadora: pausar o
        seguir. Flechas ← →: atrasar o adelantar 5″ (con Mayúscula, 1'). Tocá el reloj para poner la hora exacta.
      </p>
    </div>
  )
}

export function BotonEnVivo({ partidoId }: { partidoId: Id }) {
  const { c } = useCronometro(partidoId)
  if (c) return null
  return (
    <Boton variante="primario" onClick={() => empezarEnVivo(partidoId)} title="Anotar mientras mirás el partido, con un cronómetro que marca el minuto">
      <Timer size={15} /> Etiquetar en vivo
    </Boton>
  )
}
