import { ArrowLeft, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { FILAS_CONTADORES, cifra } from '../components/EstadisticasEquipo'
import { Boton, Cargando, Celda, Encabezado, Escudo, Etiqueta, Opciones, Pestanas, Selector, Tabla, Tarjeta, TituloSeccion, Vacio } from '../components/ui'
import { BotonPdf } from '../components/BotonPdf'
import { informeCampeonato } from '../data/informes'
import { estadisticasCampeonato } from '../data/estadisticas'
import type { PartidoListado } from '../data/partidos'
import * as repo from '../data/repo'
import type { Id } from '../data/tipos'
import { useDatos } from '../lib/datos'
import { formatoFecha, nombreTipoCampeonato } from '../lib/futbol'
import { FormPartido } from './Partidos'

type Vista = 'tabla' | 'fixture' | 'estadisticas'

export function CampeonatoDetalle() {
  const { id } = useParams() as { id: Id }
  const { datos: c, cargando } = useDatos(() => repo.obtenerCampeonato(id), [id])
  const { datos: est } = useDatos(() => estadisticasCampeonato(id), [id])
  const [vista, setVista] = useState<Vista>('tabla')
  const [nuevo, setNuevo] = useState(false)

  if (cargando && !c) return <Cargando />
  if (!c) return <Vacio titulo="El campeonato no existe" accion={<Link to="/campeonatos">Volver a Campeonatos</Link>} />

  return (
    <>
      <Link to="/campeonatos" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={15} /> Campeonatos
      </Link>
      <Encabezado
        titulo={
          <span className="flex items-center gap-3">
            {c.nombre} <Etiqueta tono="verde">{nombreTipoCampeonato(c.tipo)}</Etiqueta>
          </span>
        }
        subtitulo={
          est
            ? `Temporada ${c.temporada_nombre} · ${c.cantidad_equipos} equipos · ${est.jugados} partidos jugados · ${est.goles} goles`
            : `Temporada ${c.temporada_nombre}`
        }
        acciones={
          <>
            <BotonPdf crear={() => informeCampeonato(c.id)} />
            <Boton variante="primario" onClick={() => setNuevo(true)}>
              <Plus size={15} /> Nuevo partido
            </Boton>
          </>
        }
      />

      <Pestanas
        valor={vista}
        onCambio={setVista}
        opciones={[
          { valor: 'tabla', texto: 'Tabla de posiciones' },
          { valor: 'fixture', texto: 'Partidos por fecha' },
          { valor: 'estadisticas', texto: 'Estadísticas' },
        ]}
      />

      {!est ? (
        <Cargando />
      ) : vista === 'tabla' ? (
        <Tarjeta>
          {!est.posiciones.length ? (
            <Vacio titulo="El campeonato no tiene equipos" texto="Agregalos desde Campeonatos → Editar." />
          ) : (
            <Tabla
              columnas={['#', 'Equipo', ...['PJ', 'G', 'E', 'P', 'GF', 'GC', 'DG', 'Pts', '%'].map((texto) => ({ texto, clase: 'text-right' }))]}
            >
              {est.posiciones.map((f, i) => (
                <tr key={f.equipo_id} className="hover:bg-slate-50">
                  <Celda className="w-10 tabular-nums text-slate-400">{i + 1}</Celda>
                  <Celda>
                    <Link to={`/equipos/${f.equipo_id}`} className="flex items-center gap-2 font-medium text-slate-800 hover:underline">
                      <Escudo nombre={f.nombre} color={f.color} />
                      {f.nombre}
                    </Link>
                  </Celda>
                  {[f.pj, f.g, f.e, f.p, f.gf, f.gc].map((v, k) => (
                    <Celda key={k} className="text-right tabular-nums">
                      {v}
                    </Celda>
                  ))}
                  <Celda className="text-right tabular-nums">{(f.dg > 0 ? '+' : '') + f.dg}</Celda>
                  <Celda className="text-right font-semibold tabular-nums">{f.pts}</Celda>
                  <Celda className="text-right tabular-nums text-slate-500">{f.pj ? `${f.rendimiento}%` : '–'}</Celda>
                </tr>
              ))}
            </Tabla>
          )}
        </Tarjeta>
      ) : vista === 'fixture' ? (
        <Fixture partidos={est.partidos} />
      ) : (
        <EstadisticasJuego est={est} />
      )}

      {nuevo && <FormPartido partido={null} campeonatoPorDefecto={c.id} onCerrar={() => setNuevo(false)} />}
    </>
  )
}

function Fixture({ partidos }: { partidos: PartidoListado[] }) {
  const jornadas = useMemo(() => {
    const m = new Map<string, PartidoListado[]>()
    for (const p of partidos) {
      const k = p.jornada === null ? 'Sin fecha asignada' : `Fecha ${p.jornada}`
      m.set(k, [...(m.get(k) ?? []), p])
    }
    return [...m.entries()]
  }, [partidos])
  // Por defecto, la última fecha con partidos jugados.
  const ultima = [...jornadas].reverse().find(([, ps]) => ps.some((p) => p.jugado))?.[0] ?? jornadas[0]?.[0] ?? ''
  const [elegida, setElegida] = useState('')
  const actual = elegida || ultima

  if (!partidos.length)
    return (
      <Tarjeta>
        <Vacio titulo="Todavía no hay partidos" texto="Cargalos con el botón «Nuevo partido»." />
      </Tarjeta>
    )

  const lista = jornadas.find(([k]) => k === actual)?.[1] ?? []
  return (
    <Tarjeta>
      <TituloSeccion
        acciones={
          <Selector value={actual} onChange={(e) => setElegida(e.target.value)} className="w-48">
            {jornadas.map(([k]) => (
              <option key={k}>{k}</option>
            ))}
          </Selector>
        }
      >
        {actual}
      </TituloSeccion>
      <ul className="divide-y divide-slate-100">
        {lista.map((p) => (
          <li key={p.id}>
            <FilaPartido p={p} />
          </li>
        ))}
      </ul>
    </Tarjeta>
  )
}

/** Un partido en una línea: local, resultado, visitante. */
export function FilaPartido({ p, mostrarCampeonato }: { p: PartidoListado; mostrarCampeonato?: boolean }) {
  return (
    <Link to={`/partidos/${p.id}`} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-5 py-3 text-sm hover:bg-slate-50">
      <span className="flex items-center justify-end gap-2 text-right font-medium text-slate-800">
        {p.local_nombre}
        <Escudo nombre={p.local_nombre} color={p.local_color} />
      </span>
      <span className="flex min-w-24 flex-col items-center">
        {p.jugado ? (
          <span className="rounded-md bg-slate-900 px-2.5 py-0.5 text-base font-semibold tabular-nums text-white">
            {p.goles_local} - {p.goles_visitante}
          </span>
        ) : (
          <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">vs</span>
        )}
        <span className="mt-0.5 text-[11px] text-slate-400">
          {[formatoFecha(p.fecha), mostrarCampeonato ? p.campeonato_nombre : null, mostrarCampeonato && p.jornada !== null ? `F${p.jornada}` : null]
            .filter(Boolean)
            .join(' · ')}
          {p.cantidad_eventos > 0 && <span className="ml-1 text-cancha-600" title="Tiene eventos registrados">●</span>}
        </span>
      </span>
      <span className="flex items-center gap-2 font-medium text-slate-800">
        <Escudo nombre={p.visitante_nombre} color={p.visitante_color} />
        {p.visitante_nombre}
      </span>
    </Link>
  )
}

function EstadisticasJuego({ est }: { est: Awaited<ReturnType<typeof estadisticasCampeonato>> }) {
  const [modo, setModo] = useState<'total' | 'promedio'>('total')
  const [dato, setDato] = useState<(typeof FILAS_CONTADORES)[number]['clave']>('remates')

  if (!est.partidos_con_eventos)
    return (
      <Tarjeta>
        <Vacio
          titulo="Todavía no hay eventos registrados"
          texto="Las estadísticas de juego (remates, situaciones claras, pelota parada, tarjetas, goleadores) aparecen a medida que registres los eventos de cada partido."
        />
      </Tarjeta>
    )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Basado en {est.partidos_con_eventos} {est.partidos_con_eventos === 1 ? 'partido' : 'partidos'} con eventos registrados.
        </p>
        <Opciones
          valor={modo}
          onCambio={setModo}
          opciones={[
            { valor: 'total', texto: 'Totales' },
            { valor: 'promedio', texto: 'Por partido' },
          ]}
        />
      </div>
      <Tarjeta>
        <TituloSeccion
          acciones={
            <Selector value={dato} onChange={(e) => setDato(e.target.value as typeof dato)} className="w-64">
              {FILAS_CONTADORES.map((f) => (
                <option key={f.clave} value={f.clave}>
                  {f.texto}
                </option>
              ))}
            </Selector>
          }
        >
          Comparación entre equipos
        </TituloSeccion>
        <Tabla
          columnas={[
            'Equipo',
            { texto: 'Partidos', clase: 'text-right' },
            { texto: FILAS_CONTADORES.find((f) => f.clave === dato)?.favor ?? 'A favor', clase: 'text-right' },
            { texto: FILAS_CONTADORES.find((f) => f.clave === dato)?.contra ?? 'En contra', clase: 'text-right' },
          ]}
        >
          {[...est.eventos]
            .sort((x, y) => y.favor[dato] / y.partidos - x.favor[dato] / x.partidos)
            .map((f) => (
              <tr key={f.equipo_id}>
                <Celda>
                  <Link to={`/equipos/${f.equipo_id}`} className="flex items-center gap-2 font-medium hover:underline">
                    <Escudo nombre={f.nombre} color={f.color} />
                    {f.nombre}
                  </Link>
                </Celda>
                <Celda className="text-right tabular-nums text-slate-500">{f.partidos}</Celda>
                <Celda className="text-right font-semibold tabular-nums">{cifra(f.favor[dato], f.partidos, modo)}</Celda>
                <Celda className="text-right tabular-nums">{cifra(f.contra[dato], f.partidos, modo)}</Celda>
              </tr>
            ))}
        </Tabla>
      </Tarjeta>
      {est.goleadores.length > 0 && (
        <Tarjeta>
          <TituloSeccion>Goleadores</TituloSeccion>
          <Tabla columnas={['Jugador', 'Equipo', { texto: 'Goles', clase: 'text-right' }, { texto: 'Asist.', clase: 'text-right' }]}>
            {est.goleadores.slice(0, 20).map((g) => (
              <tr key={g.jugador_id}>
                <Celda>
                  <Link to={`/jugadores/${g.jugador_id}`} className="hover:underline">
                    {g.nombre}
                  </Link>
                </Celda>
                <Celda className="text-slate-500">{g.equipo_nombre}</Celda>
                <Celda className="text-right font-semibold tabular-nums">{g.goles}</Celda>
                <Celda className="text-right tabular-nums">{g.asistencias}</Celda>
              </tr>
            ))}
          </Tabla>
        </Tarjeta>
      )}
    </div>
  )
}
