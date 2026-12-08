import { CircleAlert, Info, ThumbsUp } from 'lucide-react'
import type { Aviso } from '../data/estadisticas'
import { BANDAS, TRAMOS, type Metrica, type Reparto, type RepartoBandas } from '../data/patrones'
import { Cancha } from './Cancha'

/** Colores fijos de las dos series (validados para daltonismo): a favor / local y en contra / visitante. */
export const COLOR_FAVOR = '#257de0'
export const COLOR_CONTRA = '#f47230'

export function Leyenda({ favor, contra }: { favor: string; contra: string }) {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-slate-600">
      {[
        [favor, COLOR_FAVOR],
        [contra, COLOR_CONTRA],
      ].map(([t, c]) => (
        <span key={t} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />
          {t}
        </span>
      ))}
    </div>
  )
}

/** Elegir qué se analiza: goles, remates… o los patrones propios. */
export function SelectorMetrica({
  metricas,
  valor,
  onCambio,
  soloConUbicacion,
}: {
  metricas: Metrica[]
  valor: string
  onCambio: (v: string) => void
  soloConUbicacion?: boolean
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {metricas
        .filter((m) => !soloConUbicacion || m.conUbicacion)
        .map((m) => (
          <button
            key={m.clave}
            type="button"
            onClick={() => onCambio(m.clave)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              valor === m.clave ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400'
            }`}
          >
            {m.color && <span className="h-2 w-2 rounded-full" style={{ background: m.color }} />}
            {m.nombre}
          </button>
        ))}
    </div>
  )
}

/** Últimos resultados como cuadraditos de color (el más reciente a la derecha). */
export function Forma({ resultados }: { resultados: { r: 'G' | 'E' | 'P'; titulo: string }[] }) {
  if (!resultados.length) return null
  const tonos = { G: 'bg-cancha-600', E: 'bg-slate-400', P: 'bg-red-500' }
  return (
    <div className="flex items-center gap-1">
      {[...resultados].reverse().map((x, i) => (
        <span
          key={i}
          title={x.titulo}
          className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold text-white ${tonos[x.r]}`}
        >
          {x.r}
        </span>
      ))}
    </div>
  )
}

const ESTILO_AVISO = {
  alerta: { icono: CircleAlert, clase: 'border-orange-200 bg-orange-50 text-orange-900', icClase: 'text-orange-600', etiqueta: 'Atención' },
  bueno: { icono: ThumbsUp, clase: 'border-green-200 bg-green-50 text-green-900', icClase: 'text-green-700', etiqueta: 'Fortaleza' },
  info: { icono: Info, clase: 'border-blue-200 bg-blue-50 text-blue-900', icClase: 'text-blue-600', etiqueta: 'Dato' },
}

/** Tarjetas con lo que más se repite. */
export function Avisos({ avisos }: { avisos: Aviso[] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {avisos.map((a, i) => {
        const e = ESTILO_AVISO[a.tono]
        return (
          <div key={i} className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm ${e.clase}`}>
            <e.icono size={17} className={`mt-0.5 shrink-0 ${e.icClase}`} aria-label={e.etiqueta} />
            <span>{a.texto}</span>
          </div>
        )
      })}
    </div>
  )
}

/**
 * Barras espejadas por tramo de 15': arriba el equipo (a favor), abajo el rival (en contra).
 * La línea punteada marca el entretiempo.
 */
export function GraficoTramos({
  reparto,
  favor,
  contra,
  divisor = 1,
}: {
  reparto: Reparto
  favor: string
  contra: string
  /** Para mostrar promedios por partido. */
  divisor?: number
}) {
  const W = 600
  const H = 230
  const medio = H / 2
  const alto = medio - 30
  const max = Math.max(1, ...reparto.favor, ...reparto.contra)
  const ancho = W / 6
  const barra = Math.min(44, ancho * 0.5)
  const fmt = (v: number) => (divisor > 1 ? (v / divisor).toFixed(1).replace('.', ',') : String(v))
  const total = reparto.favor.reduce((a, b) => a + b, 0) + reparto.contra.reduce((a, b) => a + b, 0)

  return (
    <div className="space-y-2">
      <Leyenda favor={favor} contra={contra} />
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Reparto por tramo de 15 minutos: ${favor} y ${contra}`}>
        <line x1={0} x2={W} y1={medio} y2={medio} stroke="#cbd5e1" />
        <line x1={W / 2} x2={W / 2} y1={8} y2={H - 8} stroke="#94a3b8" strokeDasharray="4 4" />
        <text x={W / 2} y={12} textAnchor="middle" fontSize={10} fill="#64748b">
          entretiempo
        </text>
        {TRAMOS.map((t, i) => {
          const cx = ancho * i + ancho / 2
          const hf = (reparto.favor[i] / max) * alto
          const hc = (reparto.contra[i] / max) * alto
          return (
            <g key={t}>
              <rect x={ancho * i + 2} y={18} width={ancho - 4} height={H - 26} fill="transparent">
                <title>{`${t} — ${favor}: ${fmt(reparto.favor[i])} · ${contra}: ${fmt(reparto.contra[i])}`}</title>
              </rect>
              {hf > 0 && (
                <path
                  d={`M${cx - barra / 2} ${medio - 1} v${-(hf - 4)} q0 -4 4 -4 h${barra - 8} q4 0 4 4 v${hf - 4} z`}
                  fill={COLOR_FAVOR}
                  pointerEvents="none"
                />
              )}
              {hc > 0 && (
                <path
                  d={`M${cx - barra / 2} ${medio + 1} v${hc - 4} q0 4 4 4 h${barra - 8} q4 0 4 -4 v${-(hc - 4)} z`}
                  fill={COLOR_CONTRA}
                  pointerEvents="none"
                />
              )}
              {reparto.favor[i] > 0 && (
                <text x={cx} y={medio - hf - 5} textAnchor="middle" fontSize={12} fontWeight={600} fill="#1e293b" pointerEvents="none">
                  {fmt(reparto.favor[i])}
                </text>
              )}
              {reparto.contra[i] > 0 && (
                <text x={cx} y={medio + hc + 14} textAnchor="middle" fontSize={12} fontWeight={600} fill="#1e293b" pointerEvents="none">
                  {fmt(reparto.contra[i])}
                </text>
              )}
              <text x={cx} y={H - 2} textAnchor="middle" fontSize={11} fill="#64748b" pointerEvents="none">
                {t}
              </text>
            </g>
          )
        })}
      </svg>
      {total === 0 && <p className="text-xs text-slate-500">No hay eventos de este tipo con minuto cargado.</p>}
      {reparto.sin_minuto > 0 && <p className="text-xs text-slate-400">{reparto.sin_minuto} sin minuto cargado (no aparecen en el gráfico).</p>}
    </div>
  )
}

/** Dos canchas chicas con el % por banda (izquierda / centro / derecha), cada equipo atacando hacia la derecha. */
export function GraficoBandas({ bandas, favor, contra }: { bandas: RepartoBandas; favor: string; contra: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {(
        [
          ['favor', favor, COLOR_FAVOR],
          ['contra', contra, COLOR_CONTRA],
        ] as const
      ).map(([lado, nombre, color]) => {
        const b = bandas[lado]
        const total = BANDAS.reduce((a, k) => a + b[k], 0)
        return (
          <div key={lado}>
            <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
              {nombre} <span className="font-normal text-slate-400">· ataca hacia la derecha →</span>
            </div>
            <Cancha>
              {BANDAS.map((k, i) => {
                const share = total ? b[k] / total : 0
                const y = (i * 68) / 3
                return (
                  <g key={k}>
                    <rect x={0} y={y} width={105} height={68 / 3} fill={color} opacity={total ? 0.12 + 0.7 * share : 0}>
                      <title>{`Banda ${k}: ${b[k]} (${Math.round(share * 100)}%)`}</title>
                    </rect>
                    <line x1={0} x2={105} y1={y} y2={y} stroke="rgba(255,255,255,.5)" strokeWidth={0.25} strokeDasharray="1 1" />
                    {total > 0 && (
                      <text x={52.5} y={y + 68 / 6 + 2.6} textAnchor="middle" fontSize={7} fontWeight={700} fill="white" pointerEvents="none">
                        {Math.round(share * 100)}%
                        <tspan fontSize={4} fontWeight={500}> ({b[k]})</tspan>
                      </text>
                    )}
                    <text x={2} y={y + 4} fontSize={3} fill="rgba(255,255,255,.8)" pointerEvents="none">
                      {k}
                    </text>
                  </g>
                )
              })}
            </Cancha>
            {!total && <p className="mt-1 text-xs text-slate-400">Sin eventos marcados en la cancha.</p>}
          </div>
        )
      })}
    </div>
  )
}
