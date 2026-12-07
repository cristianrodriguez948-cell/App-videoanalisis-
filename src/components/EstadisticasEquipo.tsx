import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { FILTRO_VACIO, estadisticasEquipo, opcionesFiltroEquipo, type Contadores, type FiltroEquipo, type Totales } from '../data/estadisticas'
import type { Id } from '../data/tipos'
import { useDatos } from '../lib/datos'
import { formatoFecha } from '../lib/futbol'
import { Boton, Cargando, Celda, Escudo, Opciones, Selector, Tabla, Tarjeta, TituloSeccion, Vacio } from './ui'

type Modo = 'total' | 'promedio'

export const FILAS_CONTADORES: { clave: keyof Contadores; texto: string; favor?: string; contra?: string }[] = [
  { clave: 'goles', texto: 'Goles' },
  { clave: 'goles_1t', texto: 'Goles en el 1er tiempo' },
  { clave: 'goles_2t', texto: 'Goles en el 2do tiempo' },
  { clave: 'remates', texto: 'Remates' },
  { clave: 'remates_al_arco', texto: 'Remates al arco' },
  { clave: 'atajadas', texto: 'Remates atajados' },
  { clave: 'desviados', texto: 'Remates desviados' },
  { clave: 'situaciones', texto: 'Situaciones claras' },
  { clave: 'pelota_parada', texto: 'Pelotas paradas' },
  { clave: 'corners', texto: 'Corners' },
  { clave: 'pp_remate', texto: 'Pelota parada que terminó en remate' },
  { clave: 'pp_gol', texto: 'Pelota parada que terminó en gol' },
  { clave: 'amarillas', texto: 'Tarjetas amarillas', favor: 'Propias', contra: 'Del rival' },
  { clave: 'rojas', texto: 'Tarjetas rojas', favor: 'Propias', contra: 'Del rival' },
]

export function cifra(valor: number, partidos: number, modo: Modo): string {
  if (modo === 'total') return String(valor)
  if (!partidos) return '–'
  return (valor / partidos).toFixed(1).replace('.', ',')
}

export function porcentaje(parte: number, total: number): string {
  return total ? `${Math.round((parte / total) * 100)}%` : '–'
}

/** Estadísticas de un equipo con filtros: local/visitante, temporada, campeonato y técnico. */
export function EstadisticasEquipo({ equipoId }: { equipoId: Id }) {
  const [filtro, setFiltro] = useState<FiltroEquipo>(FILTRO_VACIO)
  const [modo, setModo] = useState<Modo>('total')
  const { datos: opciones } = useDatos(() => opcionesFiltroEquipo(equipoId), [equipoId])
  const { datos: est, cargando } = useDatos(() => estadisticasEquipo(equipoId, filtro), [equipoId, filtro])

  const campeonatos = useMemo(
    () => (opciones?.campeonatos ?? []).filter((c) => !filtro.temporada_id || c.temporada_id === filtro.temporada_id),
    [opciones, filtro.temporada_id],
  )
  const cambiar = (c: Partial<FiltroEquipo>) => setFiltro((f) => ({ ...f, ...c }))
  const hayFiltros = JSON.stringify(filtro) !== JSON.stringify(FILTRO_VACIO)

  return (
    <div className="space-y-6">
      <Tarjeta className="p-4">
        <div className="flex flex-wrap items-end gap-3">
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
          <FiltroSelect
            etiqueta="Temporada"
            valor={filtro.temporada_id}
            opciones={opciones?.temporadas ?? []}
            todas="Todas"
            onCambio={(temporada_id) => cambiar({ temporada_id, campeonato_id: '' })}
          />
          <FiltroSelect
            etiqueta="Campeonato"
            valor={filtro.campeonato_id}
            opciones={campeonatos}
            todas="Todos"
            onCambio={(campeonato_id) => cambiar({ campeonato_id })}
          />
          <FiltroSelect
            etiqueta="Técnico"
            valor={filtro.tecnico_id}
            opciones={opciones?.tecnicos ?? []}
            todas="Todos"
            onCambio={(tecnico_id) => cambiar({ tecnico_id })}
          />
          <div className="ml-auto flex items-end gap-2">
            {hayFiltros && (
              <Boton variante="fantasma" onClick={() => setFiltro(FILTRO_VACIO)}>
                Quitar filtros
              </Boton>
            )}
            <Opciones
              valor={modo}
              onCambio={setModo}
              opciones={[
                { valor: 'total', texto: 'Totales' },
                { valor: 'promedio', texto: 'Por partido' },
              ]}
            />
          </div>
        </div>
      </Tarjeta>

      {!est ? (
        cargando && <Cargando />
      ) : !est.partidos.length ? (
        <Tarjeta>
          <Vacio titulo="No hay partidos con estos filtros" texto="Probá cambiando o quitando los filtros." />
        </Tarjeta>
      ) : (
        <>
          <Resultados t={est.totales} modo={modo} />

          {filtro.condicion === 'todos' && est.totales.pj > 0 && (
            <Tarjeta>
              <TituloSeccion>Local y visitante</TituloSeccion>
              <TablaResultados filas={[{ texto: 'De local', t: est.local }, { texto: 'De visitante', t: est.visitante }]} modo={modo} />
            </Tarjeta>
          )}

          <Tarjeta>
            <TituloSeccion>Juego (según los eventos registrados)</TituloSeccion>
            {!est.partidos_con_eventos ? (
              <p className="px-5 py-4 text-sm text-slate-500">
                Todavía no hay eventos registrados en estos partidos. Cuando cargues remates, situaciones claras, pelotas paradas y
                tarjetas en un partido, acá aparecen los números.
              </p>
            ) : (
              <>
                <p className="px-5 pt-3 text-xs text-slate-500">
                  Basado en {est.partidos_con_eventos} {est.partidos_con_eventos === 1 ? 'partido' : 'partidos'} con eventos
                  registrados.
                </p>
                <TablaContadores favor={est.favor} contra={est.contra} partidos={est.partidos_con_eventos} modo={modo} />
              </>
            )}
          </Tarjeta>

          {(est.goleadores.length > 0 || est.origenes.length > 0) && (
            <div className="grid gap-6 lg:grid-cols-2">
              {est.goleadores.length > 0 && (
                <Tarjeta>
                  <TituloSeccion>Goleadores</TituloSeccion>
                  <Tabla columnas={['Jugador', { texto: 'Goles', clase: 'text-right' }, { texto: 'Asist.', clase: 'text-right' }]}>
                    {est.goleadores.map((g) => (
                      <tr key={g.jugador_id}>
                        <Celda>
                          <Link to={`/jugadores/${g.jugador_id}`} className="hover:underline">
                            {g.nombre}
                          </Link>
                        </Celda>
                        <Celda className="text-right font-semibold tabular-nums">{g.goles}</Celda>
                        <Celda className="text-right tabular-nums">{g.asistencias}</Celda>
                      </tr>
                    ))}
                  </Tabla>
                </Tarjeta>
              )}
              {est.origenes.length > 0 && (
                <Tarjeta>
                  <TituloSeccion>Goles según el origen de la jugada</TituloSeccion>
                  <Tabla columnas={['Origen', { texto: 'A favor', clase: 'text-right' }, { texto: 'En contra', clase: 'text-right' }]}>
                    {est.origenes.map((o) => (
                      <tr key={o.origen}>
                        <Celda>{o.origen}</Celda>
                        <Celda className="text-right tabular-nums">{o.favor}</Celda>
                        <Celda className="text-right tabular-nums">{o.contra}</Celda>
                      </tr>
                    ))}
                  </Tabla>
                </Tarjeta>
              )}
            </div>
          )}

          <Tarjeta>
            <TituloSeccion>Partidos ({est.partidos.length})</TituloSeccion>
            <Tabla columnas={['Fecha', 'Campeonato', '', 'Rival', { texto: 'Resultado', clase: 'text-center' }, 'Técnico']}>
              {est.partidos.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <Celda className="whitespace-nowrap text-slate-500">
                    {formatoFecha(p.fecha)}
                    {p.jornada !== null && <span className="ml-1 text-xs text-slate-400">· F{p.jornada}</span>}
                  </Celda>
                  <Celda className="text-slate-600">{p.campeonato_nombre}</Celda>
                  <Celda>
                    <span className="text-xs font-medium text-slate-500" title={p.condicion === 'local' ? 'Local' : 'Visitante'}>
                      {p.condicion === 'local' ? 'L' : 'V'}
                    </span>
                  </Celda>
                  <Celda>
                    <Link to={`/partidos/${p.id}`} className="flex items-center gap-2 font-medium text-slate-800 hover:underline">
                      <Escudo nombre={p.rival_nombre} color={p.rival_color} />
                      {p.rival_nombre}
                    </Link>
                  </Celda>
                  <Celda className="text-center">
                    <Resultado r={p.resultado} gf={p.gf} gc={p.gc} />
                  </Celda>
                  <Celda className="text-slate-600">{p.tecnico_nombre ?? '—'}</Celda>
                </tr>
              ))}
            </Tabla>
          </Tarjeta>
        </>
      )}
    </div>
  )
}

function FiltroSelect({
  etiqueta,
  valor,
  opciones,
  todas,
  onCambio,
}: {
  etiqueta: string
  valor: string
  opciones: { id: string; nombre: string }[]
  todas: string
  onCambio: (v: string) => void
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-slate-600">{etiqueta}</span>
      <Selector value={valor} onChange={(e) => onCambio(e.target.value)} className="w-48">
        <option value="">{todas}</option>
        {opciones.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nombre}
          </option>
        ))}
      </Selector>
    </label>
  )
}

export function Resultado({ r, gf, gc }: { r: 'G' | 'E' | 'P' | null; gf: number | null; gc: number | null }) {
  if (r === null) return <span className="text-xs text-slate-400">Sin jugar</span>
  const tonos = { G: 'bg-cancha-600', E: 'bg-slate-400', P: 'bg-red-500' }
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`inline-flex h-5 w-5 items-center justify-center rounded text-[11px] font-bold text-white ${tonos[r]}`}>{r}</span>
      <span className="font-semibold tabular-nums">
        {gf}-{gc}
      </span>
    </span>
  )
}

function Resultados({ t, modo }: { t: Totales; modo: Modo }) {
  const c = (v: number) => cifra(v, t.pj, modo)
  const items = [
    { texto: 'Partidos', valor: String(t.pj) },
    { texto: 'Ganados', valor: String(t.g) },
    { texto: 'Empatados', valor: String(t.e) },
    { texto: 'Perdidos', valor: String(t.p) },
    { texto: modo === 'total' ? 'Goles a favor' : 'Goles a favor por partido', valor: c(t.gf) },
    { texto: modo === 'total' ? 'Goles en contra' : 'Goles en contra por partido', valor: c(t.gc) },
    { texto: 'Diferencia', valor: (t.dg > 0 ? '+' : '') + t.dg },
    { texto: modo === 'total' ? 'Puntos' : 'Puntos por partido', valor: c(t.pts) },
    { texto: 'Rendimiento', valor: t.pj ? `${t.rendimiento}%` : '–' },
  ]
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
      {items.map((i) => (
        <div key={i.texto} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="text-xl font-semibold tabular-nums text-slate-900">{i.valor}</div>
          <div className="text-[11px] leading-tight text-slate-500">{i.texto}</div>
        </div>
      ))}
    </div>
  )
}

export function TablaResultados({ filas, modo }: { filas: { texto: string; t: Totales }[]; modo: Modo }) {
  const cols = ['', 'PJ', 'G', 'E', 'P', 'GF', 'GC', 'DG', 'Pts', '%'].map((texto, i) => ({ texto, clase: i ? 'text-right' : '' }))
  return (
    <Tabla columnas={cols}>
      {filas.map(({ texto, t }) => (
        <tr key={texto}>
          <Celda className="font-medium">{texto}</Celda>
          {[t.pj, t.g, t.e, t.p].map((v, i) => (
            <Celda key={i} className="text-right tabular-nums">
              {v}
            </Celda>
          ))}
          <Celda className="text-right tabular-nums">{cifra(t.gf, t.pj, modo)}</Celda>
          <Celda className="text-right tabular-nums">{cifra(t.gc, t.pj, modo)}</Celda>
          <Celda className="text-right tabular-nums">{(t.dg > 0 ? '+' : '') + t.dg}</Celda>
          <Celda className="text-right font-semibold tabular-nums">{cifra(t.pts, t.pj, modo)}</Celda>
          <Celda className="text-right tabular-nums text-slate-500">{t.pj ? `${t.rendimiento}%` : '–'}</Celda>
        </tr>
      ))}
    </Tabla>
  )
}

export function TablaContadores({
  favor,
  contra,
  partidos,
  modo,
  textoFavor = 'A favor',
  textoContra = 'En contra',
}: {
  favor: Contadores
  contra: Contadores
  partidos: number
  modo: Modo
  textoFavor?: string
  textoContra?: string
}) {
  return (
    <Tabla columnas={['', { texto: textoFavor, clase: 'text-right' }, { texto: textoContra, clase: 'text-right' }]}>
      {FILAS_CONTADORES.map((f) => (
        <tr key={f.clave}>
          <Celda className="text-slate-700">
            {f.texto}
            {f.favor && modo === 'total' && <span className="ml-1 text-xs text-slate-400">({f.favor.toLowerCase()} / {f.contra?.toLowerCase()})</span>}
          </Celda>
          <Celda className="text-right font-medium tabular-nums">{cifra(favor[f.clave], partidos, modo)}</Celda>
          <Celda className="text-right tabular-nums text-slate-600">{cifra(contra[f.clave], partidos, modo)}</Celda>
        </tr>
      ))}
      <tr>
        <Celda className="text-slate-700">Efectividad (goles / remates)</Celda>
        <Celda className="text-right font-medium tabular-nums">{porcentaje(favor.goles, favor.remates)}</Celda>
        <Celda className="text-right tabular-nums text-slate-600">{porcentaje(contra.goles, contra.remates)}</Celda>
      </tr>
    </Tabla>
  )
}
