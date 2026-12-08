import { Plus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { FILTRO_VACIO, estadisticasEquipo, type EstadisticasEquipo as Est, type FiltroEquipo } from '../data/estadisticas'
import * as repo from '../data/repo'
import type { Id } from '../data/tipos'
import { useDatos } from '../lib/datos'
import { Forma } from './Graficos'
import { Boton, Escudo, Opciones, Selector, Tarjeta, TituloSeccion, Vacio } from './ui'

type Modo = 'total' | 'promedio'

interface Fila {
  texto: string
  /** Valor y base para promediar (partidos). */
  valor: (e: Est) => number
  base: 'resultados' | 'eventos' | 'ninguna'
  /** true: más es mejor; false: menos es mejor; null: no se marca. */
  mejorMas: boolean | null
  formato?: (v: number) => string
}

const pct = (v: number) => `${Math.round(v)}%`
const div = (a: number, b: number) => (b ? (a / b) * 100 : 0)

const GRUPOS: { titulo: string; filas: Fila[] }[] = [
  {
    titulo: 'Resultados',
    filas: [
      {
        texto: 'Partidos jugados',
        valor: (e) => e.totales.pj,
        base: 'ninguna',
        mejorMas: null,
      },
      {
        texto: 'Rendimiento (puntos ganados)',
        valor: (e) => e.totales.rendimiento,
        base: 'ninguna',
        mejorMas: true,
        formato: pct,
      },
      {
        texto: 'Goles a favor',
        valor: (e) => e.totales.gf,
        base: 'resultados',
        mejorMas: true,
      },
      {
        texto: 'Goles en contra',
        valor: (e) => e.totales.gc,
        base: 'resultados',
        mejorMas: false,
      },
    ],
  },
  {
    titulo: 'Ataque',
    filas: [
      {
        texto: 'Remates',
        valor: (e) => e.favor.remates,
        base: 'eventos',
        mejorMas: true,
      },
      {
        texto: 'Remates al arco',
        valor: (e) => e.favor.remates_al_arco,
        base: 'eventos',
        mejorMas: true,
      },
      {
        texto: 'Puntería (al arco / remates)',
        valor: (e) => div(e.favor.remates_al_arco, e.favor.remates),
        base: 'ninguna',
        mejorMas: true,
        formato: pct,
      },
      {
        texto: 'Eficacia (goles / remates)',
        valor: (e) => div(e.favor.goles, e.favor.remates),
        base: 'ninguna',
        mejorMas: true,
        formato: pct,
      },
      {
        texto: 'Situaciones claras',
        valor: (e) => e.favor.situaciones,
        base: 'eventos',
        mejorMas: true,
      },
    ],
  },
  {
    titulo: 'Defensa',
    filas: [
      {
        texto: 'Remates recibidos',
        valor: (e) => e.contra.remates,
        base: 'eventos',
        mejorMas: false,
      },
      {
        texto: 'Remates al arco recibidos',
        valor: (e) => e.contra.remates_al_arco,
        base: 'eventos',
        mejorMas: false,
      },
      {
        texto: 'Situaciones claras del rival',
        valor: (e) => e.contra.situaciones,
        base: 'eventos',
        mejorMas: false,
      },
    ],
  },
  {
    titulo: 'Pelota parada',
    filas: [
      {
        texto: 'Corners',
        valor: (e) => e.favor.corners,
        base: 'eventos',
        mejorMas: true,
      },
      {
        texto: 'Laterales',
        valor: (e) => e.favor.laterales,
        base: 'eventos',
        mejorMas: null,
      },
      {
        texto: 'Saques de arco',
        valor: (e) => e.favor.saques_arco,
        base: 'eventos',
        mejorMas: null,
      },
      {
        texto: 'Pelota parada que terminó en remate o gol',
        valor: (e) => e.favor.pp_remate + e.favor.pp_gol,
        base: 'eventos',
        mejorMas: true,
      },
      {
        texto: 'Goles de pelota parada',
        valor: (e) => e.favor.pp_gol,
        base: 'eventos',
        mejorMas: true,
      },
      {
        texto: 'Goles de pelota parada recibidos',
        valor: (e) => e.contra.pp_gol,
        base: 'eventos',
        mejorMas: false,
      },
    ],
  },
  {
    titulo: 'Disciplina',
    filas: [
      {
        texto: 'Tarjetas amarillas',
        valor: (e) => e.favor.amarillas,
        base: 'eventos',
        mejorMas: false,
      },
      {
        texto: 'Tarjetas rojas',
        valor: (e) => e.favor.rojas,
        base: 'eventos',
        mejorMas: false,
      },
    ],
  },
]

const COLORES_RESERVA = ['#257de0', '#f47230', '#16a34a', '#7c3aed']

/** Pone lado a lado los números de 2 a 4 equipos, con los mismos filtros para todos. */
export function CompararEquipos() {
  const { datos: equipos } = useDatos(repo.listarEquipos, [])
  const { datos: temporadas } = useDatos(repo.listarTemporadas, [])
  const { datos: campeonatos } = useDatos(() => repo.listarCampeonatos(), [])
  const [elegidos, setElegidos] = useState<Id[]>([])
  const [filtro, setFiltro] = useState<FiltroEquipo>(FILTRO_VACIO)
  const [modo, setModo] = useState<Modo>('promedio')
  const activos = useMemo(() => (equipos ?? []).filter((e) => !e.archivado), [equipos])
  const ids = elegidos.length ? elegidos : activos.slice(0, 2).map((e) => e.id)
  const { datos: stats } = useDatos(() => Promise.all(ids.map((id) => estadisticasEquipo(id, filtro))), [ids.join(','), filtro])
  const cambiar = (c: Partial<FiltroEquipo>) => setFiltro((f) => ({ ...f, ...c }))

  if (!equipos) return null
  if (activos.length < 2)
    return (
      <Tarjeta>
        <Vacio titulo="Hacen falta al menos 2 equipos" />
      </Tarjeta>
    )

  const eq = (id: Id) => equipos.find((e) => e.id === id)!
  // Colores fijos por lugar (azul, naranja, verde, violeta): con los colores de camiseta, dos rojos se confunden.
  const colores = ids.map((_, i) => COLORES_RESERVA[i])
  const campeonatosTemporada = (campeonatos ?? []).filter((c) => !filtro.temporada_id || c.temporada_id === filtro.temporada_id)

  return (
    <div className="space-y-6">
      <Tarjeta className="space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {ids.map((id, i) => (
            <span key={i} className="inline-flex items-center gap-1.5 rounded-lg border-2 bg-white p-1" style={{ borderColor: colores[i] }}>
              <Escudo nombre={eq(id).nombre} color={eq(id).color} />
              <Selector
                value={id}
                onChange={(e) => setElegidos(ids.map((x, k) => (k === i ? e.target.value : x)))}
                className="w-48 border-0 shadow-none"
              >
                {activos
                  .filter((e) => e.id === id || !ids.includes(e.id))
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nombre}
                    </option>
                  ))}
              </Selector>
              {ids.length > 2 && (
                <button
                  type="button"
                  title="Quitar"
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  onClick={() => setElegidos(ids.filter((x) => x !== id))}
                >
                  <X size={15} />
                </button>
              )}
            </span>
          ))}
          {ids.length < 4 && (
            <Boton
              onClick={() => {
                const otro = activos.find((e) => !ids.includes(e.id))
                if (otro) setElegidos([...ids, otro.id])
              }}
            >
              <Plus size={15} /> Agregar equipo
            </Boton>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Condición</span>
            <Opciones
              valor={filtro.condicion}
              onCambio={(condicion) => cambiar({ condicion })}
              opciones={[
                { valor: 'todos', texto: 'Todos' },
                { valor: 'local', texto: 'Local' },
                { valor: 'visitante', texto: 'Visitante' },
              ]}
            />
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Temporada</span>
            <Selector
              value={filtro.temporada_id}
              onChange={(e) => cambiar({ temporada_id: e.target.value, campeonato_id: '' })}
              className="w-40"
            >
              <option value="">Todas</option>
              {temporadas?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </Selector>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Campeonato</span>
            <Selector value={filtro.campeonato_id} onChange={(e) => cambiar({ campeonato_id: e.target.value })} className="w-48">
              <option value="">Todos</option>
              {campeonatosTemporada.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} {c.temporada_nombre}
                </option>
              ))}
            </Selector>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Partidos</span>
            <Selector value={filtro.ultimos} onChange={(e) => cambiar({ ultimos: Number(e.target.value) })} className="w-32">
              <option value={0}>Todos</option>
              {[3, 5, 10].map((n) => (
                <option key={n} value={n}>
                  Últimos {n}
                </option>
              ))}
            </Selector>
          </label>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Tiempo</span>
            <Opciones
              valor={filtro.tiempo ?? ''}
              onCambio={(tiempo) => cambiar({ tiempo: tiempo as FiltroEquipo['tiempo'] })}
              opciones={[
                { valor: '', texto: 'Todo' },
                { valor: '1T', texto: '1er tiempo' },
                { valor: '2T', texto: '2do tiempo' },
              ]}
            />
          </div>
          <div className="ml-auto">
            <Opciones
              valor={modo}
              onCambio={setModo}
              opciones={[
                { valor: 'promedio', texto: 'Por partido' },
                { valor: 'total', texto: 'Totales' },
              ]}
            />
          </div>
        </div>
      </Tarjeta>

      {stats && stats.length === ids.length && (
        <>
          <Tarjeta>
            <TituloSeccion>Forma (últimos 5)</TituloSeccion>
            <div
              className="grid gap-3 p-4"
              style={{
                gridTemplateColumns: `repeat(${ids.length}, minmax(0, 1fr))`,
              }}
            >
              {stats.map((s, i) => (
                <div key={ids[i]} className="flex flex-col gap-2">
                  <Link to={`/equipos/${ids[i]}`} className="flex items-center gap-2 text-sm font-semibold text-slate-800 hover:underline">
                    <span className="h-3 w-3 rounded-sm" style={{ background: colores[i] }} />
                    {eq(ids[i]).nombre}
                  </Link>
                  <Forma
                    resultados={s.partidos
                      .filter((p) => p.resultado)
                      .slice(0, 5)
                      .map((p) => ({
                        r: p.resultado!,
                        titulo: `${p.rival_nombre} ${p.gf}-${p.gc}`,
                      }))}
                  />
                </div>
              ))}
            </div>
          </Tarjeta>

          {GRUPOS.map((g) => (
            <Tarjeta key={g.titulo}>
              <TituloSeccion>{g.titulo}</TituloSeccion>
              <div className="divide-y divide-slate-100">
                <div className="hidden gap-3 px-5 pt-2.5 pb-1.5 md:grid md:grid-cols-[14rem_1fr]">
                  <span />
                  <div className="grid gap-x-4" style={{ gridTemplateColumns: `repeat(${ids.length}, minmax(0, 1fr))` }}>
                    {ids.map((id, i) => (
                      <span key={id} className="flex items-center gap-1.5 truncate text-xs font-semibold text-slate-600">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: colores[i] }} />
                        {eq(id).nombre}
                      </span>
                    ))}
                  </div>
                </div>
                {g.filas.map((f) => (
                  <FilaComparada key={f.texto} fila={f} stats={stats} colores={colores} modo={modo} />
                ))}
              </div>
            </Tarjeta>
          ))}
          <p className="text-xs text-slate-500">
            «Por partido»: los resultados se dividen por los partidos jugados y el juego por los partidos con eventos registrados (
            {stats.map((s, i) => `${eq(ids[i]).nombre}: ${s.partidos_con_eventos}`).join(' · ')}
            ). En negrita, el mejor de cada fila.
          </p>
          <Boton variante="fantasma" onClick={() => setFiltro(FILTRO_VACIO)}>
            Quitar filtros
          </Boton>
        </>
      )}
    </div>
  )
}

function FilaComparada({ fila, stats, colores, modo }: { fila: Fila; stats: Est[]; colores: string[]; modo: Modo }) {
  const valores = stats.map((s) => {
    const v = fila.valor(s)
    if (modo === 'total' || fila.base === 'ninguna') return v
    const n = fila.base === 'resultados' ? s.totales.pj : s.partidos_con_eventos
    return n ? v / n : 0
  })
  const max = Math.max(...valores, 0.0001)
  const mejor =
    fila.mejorMas === null || valores.every((v) => v === valores[0]) ? null : fila.mejorMas ? Math.max(...valores) : Math.min(...valores)
  const texto = (v: number) =>
    fila.formato ? fila.formato(v) : modo === 'promedio' && fila.base !== 'ninguna' ? v.toFixed(1).replace('.', ',') : String(Math.round(v))
  return (
    <div className="grid items-center gap-3 px-5 py-2.5 text-sm md:grid-cols-[14rem_1fr]">
      <div className="text-slate-600">{fila.texto}</div>
      <div
        className="grid gap-x-4 gap-y-1"
        style={{
          gridTemplateColumns: `repeat(${valores.length}, minmax(0, 1fr))`,
        }}
      >
        {valores.map((v, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="h-3 flex-1 rounded-sm bg-slate-100">
              <span className="block h-full rounded-sm" style={{ width: `${(v / max) * 100}%`, background: colores[i] }} />
            </span>
            <span className={`w-12 shrink-0 text-right tabular-nums ${v === mejor ? 'font-bold text-slate-900' : 'text-slate-600'}`}>
              {texto(v)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
