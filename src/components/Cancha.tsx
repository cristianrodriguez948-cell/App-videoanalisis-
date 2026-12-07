import type { MouseEvent, ReactNode } from 'react'
import type { Punto } from '../data/partidos'

export interface Marca {
  punto: Punto
  color: string
  texto?: string
  titulo?: string
  /** Radio en metros (por defecto 1.6). */
  radio?: number
}

const L = 105
const A = 68

/**
 * Cancha vista de arriba. El equipo que registra ataca hacia la derecha.
 * Si se pasa onElegir, se puede tocar para marcar un punto (0–100 en cada eje).
 */
export function Cancha({
  marcas = [],
  lineas = [],
  onElegir,
  children,
  className,
}: {
  marcas?: Marca[]
  lineas?: { desde: Punto; hasta: Punto; color: string }[]
  onElegir?: (p: Punto) => void
  children?: ReactNode
  className?: string
}) {
  function click(e: MouseEvent<SVGSVGElement>) {
    if (!onElegir) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.round(((e.clientX - r.left) / r.width) * 1000) / 10
    const y = Math.round(((e.clientY - r.top) / r.height) * 1000) / 10
    onElegir({ x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) })
  }
  const px = (p: Punto) => ({ x: (p.x / 100) * L, y: (p.y / 100) * A })
  const blanco = { fill: 'none', stroke: 'rgba(255,255,255,.8)', strokeWidth: 0.35 }

  return (
    <svg
      viewBox={`-2 -2 ${L + 4} ${A + 4}`}
      className={`w-full rounded-lg bg-cancha-600 select-none ${onElegir ? 'cursor-crosshair' : ''} ${className ?? ''}`}
      onClick={click}
    >
      {/* franjas de césped */}
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={i * 10.5} y={0} width={10.5} height={A} fill={i % 2 ? 'rgba(255,255,255,.04)' : 'none'} />
      ))}
      <rect x={0} y={0} width={L} height={A} {...blanco} />
      <line x1={L / 2} y1={0} x2={L / 2} y2={A} {...blanco} />
      <circle cx={L / 2} cy={A / 2} r={9.15} {...blanco} />
      <circle cx={L / 2} cy={A / 2} r={0.5} fill="white" />
      {[0, 1].map((lado) => {
        const x = (d: number) => (lado ? L - d : d)
        const w = (d: number) => (lado ? -d : d)
        return (
          <g key={lado}>
            <path d={`M${x(0)} ${A / 2 - 20.16} h${w(16.5)} v40.32 h${w(-16.5)}`} {...blanco} />
            <path d={`M${x(0)} ${A / 2 - 9.16} h${w(5.5)} v18.32 h${w(-5.5)}`} {...blanco} />
            <circle cx={x(11)} cy={A / 2} r={0.5} fill="white" />
            <path
              d={`M${x(16.5)} ${A / 2 - 7.3} A9.15 9.15 0 0 ${lado ? 0 : 1} ${x(16.5)} ${A / 2 + 7.3}`}
              {...blanco}
            />
            <rect x={lado ? L : -1.6} y={A / 2 - 3.66} width={1.6} height={7.32} fill="rgba(255,255,255,.5)" />
          </g>
        )
      })}
      {lineas.map((l, i) => {
        const d = px(l.desde)
        const h = px(l.hasta)
        return <line key={i} x1={d.x} y1={d.y} x2={h.x} y2={h.y} stroke={l.color} strokeWidth={0.6} strokeDasharray="1.5 1" />
      })}
      {marcas.map((m, i) => {
        const p = px(m.punto)
        const r = m.radio ?? 1.6
        return (
          <g key={i}>
            {m.titulo && <title>{m.titulo}</title>}
            <circle cx={p.x} cy={p.y} r={r} fill={m.color} stroke="white" strokeWidth={0.35} />
            {m.texto && (
              <text x={p.x} y={p.y + r * 0.38} textAnchor="middle" fontSize={r * 1.05} fontWeight={700} fill="white">
                {m.texto}
              </text>
            )}
          </g>
        )
      })}
      {children}
    </svg>
  )
}
