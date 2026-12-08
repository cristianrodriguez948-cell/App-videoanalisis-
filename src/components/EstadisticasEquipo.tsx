import { BotonPdf } from './BotonPdf'
import { informeEquipo } from '../data/informes'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  FILTRO_VACIO,
  estadisticasEquipo,
  opcionesFiltroEquipo,
  type Contadores,
  type FiltroEquipo,
  type Piernas,
  type PartidoDeEquipo,
  type Totales,
  type Zonas,
  type EstadisticasEquipo as Est,
  type PelotaParadaTipo,
} from '../data/estadisticas'
import { useOrden } from '../lib/orden'
import { cada90, type StatsJugador } from '../data/jugadoresStats'
import { Cancha } from './Cancha'
import { Avisos, Forma, GraficoBandas, GraficoTramos, SelectorMetrica } from './Graficos'
import { porBanda, porTramo } from '../data/patrones'
import type { Id } from '../data/tipos'
import { useDatos } from '../lib/datos'
import { formatoFecha } from '../lib/futbol'
import { Boton, Cargando, Celda, Escudo, Opciones, Selector, Tabla, Tarjeta, TituloSeccion, Vacio } from './ui'

type Modo = 'total' | 'promedio'

export const FILAS_CONTADORES: {
  clave: keyof Contadores
  texto: string
  favor?: string
  contra?: string
}[] = [
  { clave: 'goles', texto: 'Goles' },
  { clave: 'goles_1t', texto: 'Goles en el 1er tiempo' },
  { clave: 'goles_2t', texto: 'Goles en el 2do tiempo' },
  { clave: 'remates', texto: 'Remates' },
  { clave: 'remates_al_arco', texto: 'Remates al arco' },
  { clave: 'atajadas', texto: 'Remates atajados' },
  { clave: 'desviados', texto: 'Remates desviados' },
  { clave: 'afuera', texto: 'Remates afuera' },
  { clave: 'situaciones', texto: 'Situaciones claras' },
  { clave: 'pelota_parada', texto: 'Pelotas paradas' },
  { clave: 'corners', texto: 'Corners' },
  { clave: 'laterales', texto: 'Laterales' },
  { clave: 'saques_arco', texto: 'Saques de arco' },
  { clave: 'pp_remate', texto: 'Pelota parada que terminó en remate' },
  { clave: 'pp_gol', texto: 'Pelota parada que terminó en gol' },
  {
    clave: 'amarillas',
    texto: 'Tarjetas amarillas',
    favor: 'Propias',
    contra: 'Del rival',
  },
  {
    clave: 'rojas',
    texto: 'Tarjetas rojas',
    favor: 'Propias',
    contra: 'Del rival',
  },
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
export function EstadisticasEquipo({ equipoId, nombreEquipo = 'El equipo' }: { equipoId: Id; nombreEquipo?: string }) {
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
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Partidos</span>
            <Selector value={filtro.ultimos} onChange={(e) => cambiar({ ultimos: Number(e.target.value) })} className="w-36">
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
                { valor: '', texto: 'Todo el partido' },
                { valor: '1T', texto: '1er tiempo' },
                { valor: '2T', texto: '2do tiempo' },
              ]}
            />
          </div>
          <div className="ml-auto flex items-end gap-2">
            <BotonPdf crear={() => informeEquipo(equipoId, filtro)} />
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
          <LoQueSeRepite est={est} />

          <Resultados t={est.totales} modo={modo} />

          {est.base.length > 0 && <CuandoYDonde est={est} equipoId={equipoId} nombre={nombreEquipo} />}

          {filtro.condicion === 'todos' && est.totales.pj > 0 && (
            <Tarjeta>
              <TituloSeccion>Local y visitante</TituloSeccion>
              <TablaResultados
                filas={[
                  { texto: 'De local', t: est.local },
                  { texto: 'De visitante', t: est.visitante },
                ]}
                modo={modo}
              />
            </Tarjeta>
          )}

          <Tarjeta>
            <TituloSeccion>Juego (según los eventos registrados)</TituloSeccion>
            {!est.partidos_con_eventos ? (
              <p className="px-5 py-4 text-sm text-slate-500">
                Todavía no hay eventos registrados en estos partidos. Cuando cargues remates, situaciones claras, pelotas paradas y tarjetas
                en un partido, acá aparecen los números.
              </p>
            ) : (
              <>
                <p className="px-5 pt-3 text-xs text-slate-500">
                  Basado en {est.partidos_con_eventos} {est.partidos_con_eventos === 1 ? 'partido' : 'partidos'} con eventos registrados
                  {filtro.tiempo === '1T' ? ', solo el primer tiempo' : filtro.tiempo === '2T' ? ', solo el segundo tiempo' : ''}.
                </p>
                <TablaContadores favor={est.favor} contra={est.contra} partidos={est.partidos_con_eventos} modo={modo} />
              </>
            )}
          </Tarjeta>

          {est.partidos_con_eventos > 0 && <MapaZonas zonas={est.zonas} partidos={est.partidos_con_eventos} modo={modo} />}
          {est.partidos_con_eventos > 0 && est.favor.goles > 0 && <TablaPiernas piernas={est.piernas} />}
          {est.pelota_parada_tipos.length > 0 && <TablaPelotaParada tipos={est.pelota_parada_tipos} />}
          {est.patrones.length > 0 && <TablaPatrones patrones={est.patrones} />}

          {est.jugadores.length > 0 && <TablaJugadores jugadores={est.jugadores} />}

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

          <TablaPartidos partidos={est.partidos} />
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
    {
      texto: modo === 'total' ? 'Goles a favor' : 'Goles a favor por partido',
      valor: c(t.gf),
    },
    {
      texto: modo === 'total' ? 'Goles en contra' : 'Goles en contra por partido',
      valor: c(t.gc),
    },
    { texto: 'Diferencia', valor: (t.dg > 0 ? '+' : '') + t.dg },
    {
      texto: modo === 'total' ? 'Puntos' : 'Puntos por partido',
      valor: c(t.pts),
    },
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
            {f.favor && modo === 'total' && (
              <span className="ml-1 text-xs text-slate-400">
                ({f.favor.toLowerCase()} / {f.contra?.toLowerCase()})
              </span>
            )}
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

function TablaPartidos({ partidos }: { partidos: PartidoDeEquipo[] }) {
  const puntos = (p: PartidoDeEquipo) =>
    p.resultado === null
      ? null
      : (p.resultado === 'G' ? 3 : p.resultado === 'E' ? 1 : 0) * 1000 + ((p.gf ?? 0) - (p.gc ?? 0)) * 10 + (p.gf ?? 0)
  const { ordenadas, columna } = useOrden(
    partidos,
    {
      fecha: (p) => p.fecha ?? (p.jornada !== null ? `0000-${String(p.jornada).padStart(2, '0')}` : null),
      campeonato: (p) => p.campeonato_nombre,
      condicion: (p) => p.condicion,
      rival: (p) => p.rival_nombre,
      resultado: puntos,
      tecnico: (p) => p.tecnico_nombre,
    },
    { clave: 'fecha', desc: true },
  )
  return (
    <Tarjeta>
      <TituloSeccion>Partidos ({partidos.length})</TituloSeccion>
      <p className="px-5 pt-2 text-xs text-slate-400">Tocá el nombre de una columna para ordenar.</p>
      <Tabla
        columnas={[
          { texto: 'Fecha', ...columna('fecha') },
          { texto: 'Campeonato', ...columna('campeonato') },
          { texto: 'L/V', ...columna('condicion') },
          { texto: 'Rival', ...columna('rival') },
          { texto: 'Resultado', clase: 'text-center', ...columna('resultado') },
          { texto: 'Técnico', ...columna('tecnico') },
        ]}
      >
        {ordenadas.map((p) => (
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
  )
}

const DATOS_ZONA: { valor: keyof Zonas; texto: string }[] = [
  { valor: 'remates', texto: 'Remates' },
  { valor: 'al_arco', texto: 'Al arco' },
  { valor: 'goles', texto: 'Goles' },
  { valor: 'pelota_parada', texto: 'Pelota parada' },
]

/** Cancha dividida en 18 zonas con la cantidad de remates, goles o pelotas paradas en cada una. */
export function MapaZonas({ zonas, partidos, modo }: { zonas: { favor: Zonas; contra: Zonas }; partidos: number; modo: Modo }) {
  const [lado, setLado] = useState<'favor' | 'contra'>('favor')
  const [dato, setDato] = useState<keyof Zonas>('remates')
  const valores = zonas[lado][dato]
  const total = valores.reduce((a, b) => a + b, 0)
  const mostrados = modo === 'promedio' && partidos ? valores.map((v) => Math.round((v / partidos) * 10) / 10) : valores
  const top = [...valores.keys()]
    .slice(1)
    .filter((z) => valores[z] > 0)
    .sort((a, b) => valores[b] - valores[a])
    .slice(0, 3)
  return (
    <Tarjeta>
      <TituloSeccion
        acciones={
          <Opciones
            chico
            valor={lado}
            onCambio={setLado}
            opciones={[
              { valor: 'favor', texto: 'A favor' },
              { valor: 'contra', texto: 'En contra' },
            ]}
          />
        }
      >
        Por zona de la cancha
      </TituloSeccion>
      <div className="space-y-3 p-4">
        <Opciones chico valor={dato} onCambio={setDato} opciones={DATOS_ZONA} />
        <Cancha
          zonas={{
            numeros: true,
            valores: mostrados,
            color: lado === 'favor' ? '#facc15' : '#f87171',
          }}
        />
        <p className="text-xs text-slate-500">
          {lado === 'favor' ? 'Ataca hacia la derecha →.' : 'El rival, atacando hacia la derecha →.'} Total: {total}
          {modo === 'promedio' && ' (los números de la cancha son por partido)'}.
          {top.length > 0 && ` Zonas con más: ${top.map((z) => `${z} (${valores[z]})`).join(', ')}.`}
          {dato !== 'pelota_parada' && total === 0 && ' Para que aparezcan, marcá en la cancha desde dónde se remató.'}
        </p>
      </div>
    </Tarjeta>
  )
}

const decimales = (v: number | null) => (v === null ? '–' : v.toFixed(2).replace('.', ','))

/** Todos los jugadores del equipo: minutos y lo que hizo cada uno. Se ordena tocando las columnas. */
export function TablaJugadores({ jugadores }: { jugadores: StatsJugador[] }) {
  const { ordenadas, columna } = useOrden(
    jugadores,
    {
      nombre: (j) => j.nombre,
      pj: (j) => j.pj,
      titular: (j) => j.titular,
      minutos: (j) => j.minutos,
      goles: (j) => j.goles,
      asistencias: (j) => j.asistencias,
      ga90: (j) => cada90(j.goles + j.asistencias, j.minutos),
      remates: (j) => j.remates,
      al_arco: (j) => j.al_arco,
      situaciones: (j) => j.situaciones,
      participaciones: (j) => j.participaciones,
      amarillas: (j) => j.amarillas,
      rojas: (j) => j.rojas,
    },
    { clave: 'goles', desc: true },
  )
  const max = Math.max(1, ...jugadores.map((j) => j.minutos))
  const num = (texto: string, clave: Parameters<typeof columna>[0], titulo?: string) => ({
    texto,
    clase: 'text-right',
    titulo,
    ...columna(clave),
  })
  const sinMinutos = jugadores.every((j) => !j.pj_con_minutos)
  return (
    <Tarjeta>
      <TituloSeccion>Jugadores</TituloSeccion>
      <p className="px-5 pt-3 text-xs text-slate-500">
        {sinMinutos
          ? 'Los minutos salen de las alineaciones y los cambios: cargá la alineación en cada partido para verlos.'
          : "Minutos según las alineaciones y los cambios cargados. Tocá una columna para ordenar. «G+A cada 90'»: goles más asistencias cada 90 minutos (desde 90 minutos jugados)."}
      </p>
      <Tabla
        columnas={[
          { texto: 'Jugador', ...columna('nombre') },
          num('PJ', 'pj'),
          num('Tit.', 'titular'),
          { texto: 'Minutos', ...columna('minutos') },
          num('Goles', 'goles'),
          num('Asist.', 'asistencias'),
          num("G+A cada 90'", 'ga90'),
          num('Remates', 'remates'),
          num('Al arco', 'al_arco'),
          num('Sit. claras', 'situaciones'),
          num('En jugadas', 'participaciones'),
          num('Amar.', 'amarillas'),
          num('Rojas', 'rojas'),
        ]}
      >
        {ordenadas.map((j) => (
          <tr key={j.jugador_id}>
            <Celda className="whitespace-nowrap">
              <Link to={`/jugadores/${j.jugador_id}`} className="hover:underline">
                {j.nombre}
              </Link>
            </Celda>
            <Celda className="text-right tabular-nums">{j.pj}</Celda>
            <Celda className="text-right tabular-nums">{j.titular}</Celda>
            <Celda>
              <span className="flex items-center gap-2">
                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                  <span className="block h-full rounded-full bg-cancha-600" style={{ width: `${(j.minutos / max) * 100}%` }} />
                </span>
                <span className="tabular-nums">{j.pj_con_minutos ? j.minutos : '–'}</span>
              </span>
            </Celda>
            <Celda className="text-right font-semibold tabular-nums">
              {j.goles || ''}
              {j.goles_penal > 0 && <span className="ml-1 text-xs font-normal text-slate-400">({j.goles_penal} p.)</span>}
            </Celda>
            <Celda className="text-right tabular-nums">{j.asistencias || ''}</Celda>
            <Celda className="text-right tabular-nums text-slate-600">{decimales(cada90(j.goles + j.asistencias, j.minutos))}</Celda>
            <Celda className="text-right tabular-nums">{j.remates || ''}</Celda>
            <Celda className="text-right tabular-nums">{j.al_arco || ''}</Celda>
            <Celda className="text-right tabular-nums">{j.situaciones || ''}</Celda>
            <Celda className="text-right tabular-nums">{j.participaciones || ''}</Celda>
            <Celda className="text-right tabular-nums">{j.amarillas ? <TarjetaColor color="amarilla" n={j.amarillas} /> : ''}</Celda>
            <Celda className="text-right tabular-nums">{j.rojas ? <TarjetaColor color="roja" n={j.rojas} /> : ''}</Celda>
          </tr>
        ))}
      </Tabla>
    </Tarjeta>
  )
}

function TarjetaColor({ color, n }: { color: 'amarilla' | 'roja'; n: number }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`inline-block h-3 w-2 rounded-[2px] ${color === 'amarilla' ? 'bg-amber-400' : 'bg-red-600'}`} />
      {n}
    </span>
  )
}

/** Pelotas paradas de cada tipo y cuántas terminaron en remate o gol. */
export function TablaPelotaParada({
  tipos,
  textoFavor = 'A favor',
  textoContra = 'En contra',
}: {
  tipos: PelotaParadaTipo[]
  textoFavor?: string
  textoContra?: string
}) {
  const lado = (t: PelotaParadaTipo, l: 'favor' | 'contra') => {
    const peligro = t[`${l}_remate`] + t[`${l}_gol`]
    return (
      <>
        <Celda className="border-l border-slate-100 text-right font-medium tabular-nums">{t[l]}</Celda>
        <Celda className="text-right tabular-nums">{t[`${l}_remate`]}</Celda>
        <Celda className="text-right tabular-nums">{t[`${l}_gol`]}</Celda>
        <Celda className="text-right tabular-nums text-slate-500">{porcentaje(peligro, t[l])}</Celda>
      </>
    )
  }
  const col = (texto: string, borde = false) => ({
    texto,
    clase: `text-right ${borde ? 'border-l border-slate-100' : ''}`,
  })
  return (
    <Tarjeta>
      <TituloSeccion>Pelota parada por tipo</TituloSeccion>
      <Tabla
        columnas={[
          'Tipo',
          col(textoFavor, true),
          col('Remate'),
          col('Gol'),
          col('Peligro'),
          col(textoContra, true),
          col('Remate'),
          col('Gol'),
          col('Peligro'),
        ]}
      >
        {tipos.map((t) => (
          <tr key={t.subtipo}>
            <Celda className="font-medium">{t.nombre}</Celda>
            {lado(t, 'favor')}
            {lado(t, 'contra')}
          </tr>
        ))}
      </Tabla>
      <p className="px-5 py-2.5 text-xs text-slate-500">«Peligro»: qué parte terminó en remate o en gol.</p>
    </Tarjeta>
  )
}

function TablaPiernas({ piernas }: { piernas: Piernas }) {
  const filas: [string, number][] = [
    ['Pierna derecha', piernas.derecha],
    ['Pierna izquierda', piernas.izquierda],
    ['Cabeza', piernas.cabeza],
    ['Otra', piernas.otra],
    ['Sin indicar', piernas.sin_indicar],
  ]
  const total = filas.reduce((a, [, v]) => a + v, 0)
  return (
    <Tarjeta>
      <TituloSeccion>Goles según con qué le pegó</TituloSeccion>
      <div className="grid gap-0 sm:grid-cols-2">
        <Tabla columnas={['', { texto: 'Goles', clase: 'text-right' }, { texto: '%', clase: 'text-right' }]}>
          {filas
            .filter(([, v], i) => v > 0 || i < 3)
            .map(([t, v]) => (
              <tr key={t}>
                <Celda>{t}</Celda>
                <Celda className="text-right font-medium tabular-nums">{v}</Celda>
                <Celda className="text-right tabular-nums text-slate-500">{porcentaje(v, total)}</Celda>
              </tr>
            ))}
        </Tabla>
        <Tabla columnas={['', { texto: 'Goles', clase: 'text-right' }, { texto: '%', clase: 'text-right' }]}>
          {(
            [
              ['Pierna hábil', piernas.habil],
              ['Pierna inhábil', piernas.inhabil],
            ] as const
          ).map(([t, v]) => (
            <tr key={t}>
              <Celda>{t}</Celda>
              <Celda className="text-right font-medium tabular-nums">{v}</Celda>
              <Celda className="text-right tabular-nums text-slate-500">{porcentaje(v, piernas.habil + piernas.inhabil)}</Celda>
            </tr>
          ))}
        </Tabla>
      </div>
    </Tarjeta>
  )
}

/** Arriba de todo: la forma reciente y las frases con lo que más se repite. */
function LoQueSeRepite({ est }: { est: Est }) {
  const forma = est.partidos
    .filter((p) => p.resultado)
    .slice(0, 10)
    .map((p) => ({
      r: p.resultado!,
      titulo: `${formatoFecha(p.fecha)} ${p.condicion === 'local' ? 'vs' : 'en'} ${p.rival_nombre}: ${p.gf}-${p.gc}`,
    }))
  return (
    <Tarjeta>
      <TituloSeccion
        acciones={
          forma.length > 0 && (
            <span className="flex items-center gap-2 text-xs text-slate-500">
              Últimos partidos <Forma resultados={forma} />
            </span>
          )
        }
      >
        Lo que se repite
      </TituloSeccion>
      <div className="p-4">
        {est.avisos.length ? (
          <Avisos avisos={est.avisos} />
        ) : (
          <p className="text-sm text-slate-500">
            Todavía no hay tendencias claras con estos partidos. A medida que registres eventos (con minuto y lugar en la cancha) acá
            aparecen frases como «El 40% de los goles en contra llegan entre el 75&apos; y el 90&apos;».
          </p>
        )}
      </div>
    </Tarjeta>
  )
}

/** ¿Cuándo pasa? (tramos de 15') y ¿por dónde? (bandas), para la métrica elegida. */
function CuandoYDonde({ est, equipoId, nombre }: { est: Est; equipoId: Id; nombre: string }) {
  const [clave, setClave] = useState('goles')
  const metrica = est.metricas.find((m) => m.clave === clave) ?? est.metricas[0]
  const tramos = useMemo(() => porTramo(est.base, equipoId, metrica.clave), [est, equipoId, metrica.clave])
  const bandas = useMemo(() => porBanda(est.base, equipoId, metrica.clave), [est, equipoId, metrica.clave])
  return (
    <Tarjeta>
      <TituloSeccion>¿Cuándo y por dónde pasa?</TituloSeccion>
      <div className="space-y-5 p-4">
        <SelectorMetrica metricas={est.metricas} valor={metrica.clave} onCambio={setClave} />
        <div>
          <div className="mb-2 text-sm font-medium text-slate-700">{metrica.nombre} por tramo de 15 minutos</div>
          <GraficoTramos reparto={tramos} favor={nombre} contra="Rivales" />
        </div>
        {metrica.conUbicacion && (
          <div>
            <div className="mb-2 text-sm font-medium text-slate-700">{metrica.nombre} por banda</div>
            <GraficoBandas bandas={bandas} favor={nombre} contra="Rivales" />
          </div>
        )}
        <p className="text-xs text-slate-400">
          Basado en {est.base.length} {est.base.length === 1 ? 'partido' : 'partidos'} con eventos registrados.
        </p>
      </div>
    </Tarjeta>
  )
}

function TablaPatrones({ patrones }: { patrones: Est['patrones'] }) {
  return (
    <Tarjeta>
      <TituloSeccion>Patrones anotados en los partidos</TituloSeccion>
      <Tabla
        columnas={[
          'Patrón',
          { texto: 'Partidos', clase: 'text-right' },
          { texto: 'Del equipo', clase: 'text-right' },
          { texto: 'De los rivales', clase: 'text-right' },
        ]}
      >
        {patrones.map((p) => (
          <tr key={p.clave}>
            <Celda>
              <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
              {p.nombre}
            </Celda>
            <Celda className="text-right tabular-nums text-slate-500">{p.partidos}</Celda>
            <Celda className="text-right font-medium tabular-nums">{p.favor}</Celda>
            <Celda className="text-right tabular-nums">{p.contra}</Celda>
          </tr>
        ))}
      </Tabla>
    </Tarjeta>
  )
}
