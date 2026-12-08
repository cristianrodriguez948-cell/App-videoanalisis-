/**
 * Estadísticas calculadas a partir de los partidos. Nada se guarda: todo se calcula al momento,
 * así cualquier corrección en un partido se refleja enseguida.
 */
import { almacen } from '../db/almacen'
import { aListado, esJugado, origenesDe, ordenPartidos, todosLosPartidos, type Evento, type PartidoListado, type PartidoR } from './partidos'
import type { Id } from './tipos'
import { conteoZonas, zonaDe } from '../lib/zonas'

const a = () => almacen()
const comparar = (x: string, y: string) => x.localeCompare(y, 'es', { sensitivity: 'base' })

interface Nombrado {
  id: Id
  nombre: string
  apellido?: string
  color?: string | null
  anio?: number
  temporada_id?: Id
  equipo_ids?: Id[]
}
const fila = (t: 'equipos' | 'campeonatos' | 'temporadas' | 'tecnicos' | 'jugadores' | 'origenes', id: Id | null | undefined) =>
  a().fila<Nombrado>(t, id)

// ============ Resultados (ganados, empatados, perdidos…) ============

export interface Totales {
  pj: number
  g: number
  e: number
  p: number
  gf: number
  gc: number
  dg: number
  pts: number
  /** Porcentaje de puntos obtenidos sobre los posibles. */
  rendimiento: number
}

function totalesVacios(): Totales {
  return { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, dg: 0, pts: 0, rendimiento: 0 }
}

function sumar(t: Totales, gf: number, gc: number) {
  t.pj++
  t.gf += gf
  t.gc += gc
  if (gf > gc) t.g++
  else if (gf === gc) t.e++
  else t.p++
  t.pts = t.g * 3 + t.e
  t.dg = t.gf - t.gc
  t.rendimiento = t.pj ? Math.round((t.pts / (t.pj * 3)) * 100) : 0
}

/** Goles a favor y en contra de un equipo en un partido jugado. */
function golesDe(p: PartidoR, equipoId: Id) {
  const local = p.equipo_local_id === equipoId
  return { gf: (local ? p.goles_local : p.goles_visitante) ?? 0, gc: (local ? p.goles_visitante : p.goles_local) ?? 0 }
}

// ============ Eventos ============

export interface Contadores {
  goles: number
  goles_1t: number
  goles_2t: number
  remates: number
  remates_al_arco: number
  atajadas: number
  desviados: number
  afuera: number
  situaciones: number
  pelota_parada: number
  corners: number
  pp_remate: number
  pp_gol: number
  amarillas: number
  rojas: number
}

export function contadoresVacios(): Contadores {
  return {
    goles: 0,
    goles_1t: 0,
    goles_2t: 0,
    remates: 0,
    remates_al_arco: 0,
    atajadas: 0,
    desviados: 0,
    afuera: 0,
    situaciones: 0,
    pelota_parada: 0,
    corners: 0,
    pp_remate: 0,
    pp_gol: 0,
    amarillas: 0,
    rojas: 0,
  }
}

export function contar(c: Contadores, e: Evento) {
  switch (e.tipo) {
    case 'remate':
      c.remates++
      if (e.resultado === 'gol' || e.resultado === 'atajada') c.remates_al_arco++
      if (e.resultado === 'atajada') c.atajadas++
      if (e.resultado === 'desviada') c.desviados++
      if (e.resultado === 'afuera') c.afuera++
      if (e.resultado === 'gol') {
        c.goles++
        if (e.tiempo === '1T') c.goles_1t++
        else c.goles_2t++
      }
      break
    case 'gol_en_contra':
      c.goles++
      if (e.tiempo === '1T') c.goles_1t++
      else c.goles_2t++
      break
    case 'situacion_clara':
      c.situaciones++
      break
    case 'pelota_parada':
      c.pelota_parada++
      if (e.subtipo === 'corner') c.corners++
      if (e.resultado === 'remate') c.pp_remate++
      if (e.resultado === 'gol') c.pp_gol++
      break
    case 'tarjeta':
      if (e.color === 'amarilla') c.amarillas++
      else c.rojas++
      break
  }
}

/** Contadores de los dos equipos en un partido. */
export function contadoresPartido(p: Pick<PartidoR, 'eventos'>, equipoId: Id): { favor: Contadores; contra: Contadores } {
  const favor = contadoresVacios()
  const contra = contadoresVacios()
  for (const e of p.eventos ?? []) contar(e.equipo_id === equipoId ? favor : contra, e)
  return { favor, contra }
}

export interface Goleador {
  jugador_id: Id
  nombre: string
  equipo_nombre: string | null
  goles: number
  asistencias: number
}

/** Goles convertidos por un jugador para su equipo (no cuenta goles en contra). */
function sumarGoleadores(mapa: Map<Id, Goleador>, p: PartidoR, soloEquipo?: Id) {
  const agregar = (jugadorId: Id, equipoId: Id, campo: 'goles' | 'asistencias') => {
    const j = fila('jugadores', jugadorId)
    const g = mapa.get(jugadorId) ?? {
      jugador_id: jugadorId,
      nombre: j ? `${j.apellido}, ${j.nombre}` : '?',
      equipo_nombre: fila('equipos', equipoId)?.nombre ?? null,
      goles: 0,
      asistencias: 0,
    }
    g[campo]++
    mapa.set(jugadorId, g)
  }
  for (const e of p.eventos ?? []) {
    if (e.tipo !== 'remate' || e.resultado !== 'gol') continue
    if (soloEquipo && e.equipo_id !== soloEquipo) continue
    if (e.jugador_id) agregar(e.jugador_id, e.equipo_id, 'goles')
    if (e.asistencia_id) agregar(e.asistencia_id, e.equipo_id, 'asistencias')
  }
}

const ordenGoleadores = (x: Goleador, y: Goleador) => y.goles - x.goles || y.asistencias - x.asistencias || comparar(x.nombre, y.nombre)

/** Conteos por zona (índice 1 a 18). Cada equipo, mirado atacando hacia la derecha. */
export interface Zonas {
  remates: number[]
  al_arco: number[]
  goles: number[]
  pelota_parada: number[]
}
export const zonasVacias = (): Zonas => ({ remates: conteoZonas(), al_arco: conteoZonas(), goles: conteoZonas(), pelota_parada: conteoZonas() })

export function contarZona(z: Zonas, e: Evento) {
  if (e.tipo === 'remate') {
    const n = zonaDe(e.ubicacion)
    if (!n) return
    z.remates[n]++
    if (e.resultado === 'gol' || e.resultado === 'atajada') z.al_arco[n]++
    if (e.resultado === 'gol') z.goles[n]++
  } else if (e.tipo === 'pelota_parada') {
    const n = zonaDe(e.ubicacion)
    if (n) z.pelota_parada[n]++
  }
}

/** Goles propios (no en contra) según con qué le pegó. */
export interface Piernas {
  derecha: number
  izquierda: number
  cabeza: number
  otra: number
  sin_indicar: number
  habil: number
  inhabil: number
}
const piernasVacias = (): Piernas => ({ derecha: 0, izquierda: 0, cabeza: 0, otra: 0, sin_indicar: 0, habil: 0, inhabil: 0 })

function contarPierna(pi: Piernas, e: Evento) {
  if (e.tipo !== 'remate' || e.resultado !== 'gol') return
  pi[e.pierna ?? 'sin_indicar']++
  if (e.habil) pi[e.habil]++
}

export interface GolesPorOrigen {
  origen: string
  favor: number
  contra: number
}

function sumarOrigenes(mapa: Map<string, GolesPorOrigen>, p: PartidoR, equipoId: Id) {
  for (const e of p.eventos ?? []) {
    const esGol = (e.tipo === 'remate' && e.resultado === 'gol') || e.tipo === 'gol_en_contra'
    if (!esGol) continue
    // Un gol con varios orígenes suma en cada uno.
    const nombres = origenesDe(e).map((id) => fila('origenes', id)?.nombre).filter((n): n is string => !!n)
    for (const origen of nombres.length ? nombres : ['Sin indicar']) {
      const g = mapa.get(origen) ?? { origen, favor: 0, contra: 0 }
      if (e.equipo_id === equipoId) g.favor++
      else g.contra++
      mapa.set(origen, g)
    }
  }
}

// ============ Campeonato ============

export interface FilaPosicion extends Totales {
  equipo_id: Id
  nombre: string
  color: string | null
}

export interface FilaEventosEquipo {
  equipo_id: Id
  nombre: string
  color: string | null
  partidos: number
  favor: Contadores
  contra: Contadores
}

export interface EstadisticasCampeonato {
  posiciones: FilaPosicion[]
  partidos: PartidoListado[]
  jugados: number
  goles: number
  goleadores: Goleador[]
  /** Solo de los partidos que tienen eventos registrados. */
  eventos: FilaEventosEquipo[]
  partidos_con_eventos: number
}

export async function estadisticasCampeonato(campeonatoId: Id): Promise<EstadisticasCampeonato> {
  const c = fila('campeonatos', campeonatoId)
  const lista = todosLosPartidos().filter((p) => p.campeonato_id === campeonatoId)
  const equipoIds = new Set([...(c?.equipo_ids ?? []), ...lista.flatMap((p) => [p.equipo_local_id, p.equipo_visitante_id])])

  const tabla = new Map<Id, FilaPosicion>()
  const eventos = new Map<Id, FilaEventosEquipo>()
  for (const id of equipoIds) {
    const eq = fila('equipos', id)
    tabla.set(id, { equipo_id: id, nombre: eq?.nombre ?? '?', color: eq?.color ?? null, ...totalesVacios() })
    eventos.set(id, { equipo_id: id, nombre: eq?.nombre ?? '?', color: eq?.color ?? null, partidos: 0, favor: contadoresVacios(), contra: contadoresVacios() })
  }

  let goles = 0
  let conEventos = 0
  const goleadores = new Map<Id, Goleador>()
  for (const p of lista) {
    if (!esJugado(p)) continue
    goles += (p.goles_local ?? 0) + (p.goles_visitante ?? 0)
    for (const eq of [p.equipo_local_id, p.equipo_visitante_id]) {
      const { gf, gc } = golesDe(p, eq)
      sumar(tabla.get(eq)!, gf, gc)
    }
    if (p.eventos?.length) {
      conEventos++
      sumarGoleadores(goleadores, p)
      for (const eq of [p.equipo_local_id, p.equipo_visitante_id]) {
        const f = eventos.get(eq)!
        f.partidos++
        for (const e of p.eventos) contar(e.equipo_id === eq ? f.favor : f.contra, e)
      }
    }
  }

  return {
    posiciones: [...tabla.values()].sort(
      (x, y) => y.pts - x.pts || y.dg - x.dg || y.gf - x.gf || comparar(x.nombre, y.nombre),
    ),
    partidos: lista.sort((x, y) => -ordenPartidos(x, y)).map(aListado),
    jugados: lista.filter(esJugado).length,
    goles,
    goleadores: [...goleadores.values()].sort(ordenGoleadores),
    eventos: [...eventos.values()].filter((f) => f.partidos > 0).sort((x, y) => comparar(x.nombre, y.nombre)),
    partidos_con_eventos: conEventos,
  }
}

// ============ Equipo (con filtros) ============

export type Condicion = 'todos' | 'local' | 'visitante'

export interface FiltroEquipo {
  condicion: Condicion
  temporada_id: Id
  campeonato_id: Id
  tecnico_id: Id
}

export const FILTRO_VACIO: FiltroEquipo = { condicion: 'todos', temporada_id: '', campeonato_id: '', tecnico_id: '' }

export interface Opcion {
  id: Id
  nombre: string
}

export interface OpcionesFiltro {
  temporadas: Opcion[]
  campeonatos: (Opcion & { temporada_id: Id })[]
  tecnicos: Opcion[]
}

const delEquipo = (equipoId: Id) =>
  todosLosPartidos().filter((p) => p.equipo_local_id === equipoId || p.equipo_visitante_id === equipoId)

const tecnicoDe = (p: PartidoR, equipoId: Id) => (p.equipo_local_id === equipoId ? p.tecnico_local_id : p.tecnico_visitante_id)

/** Temporadas, campeonatos y técnicos que aparecen en los partidos del equipo. */
export async function opcionesFiltroEquipo(equipoId: Id): Promise<OpcionesFiltro> {
  const temporadas = new Map<Id, Opcion & { anio: number }>()
  const campeonatos = new Map<Id, Opcion & { temporada_id: Id }>()
  const tecnicos = new Map<Id, Opcion>()
  for (const p of delEquipo(equipoId)) {
    const c = fila('campeonatos', p.campeonato_id)
    if (c) {
      campeonatos.set(c.id, { id: c.id, nombre: c.nombre, temporada_id: c.temporada_id! })
      const t = fila('temporadas', c.temporada_id)
      if (t) temporadas.set(t.id, { id: t.id, nombre: t.nombre, anio: t.anio ?? 0 })
    }
    const tid = tecnicoDe(p, equipoId)
    const t = fila('tecnicos', tid)
    if (t) tecnicos.set(t.id, { id: t.id, nombre: `${t.nombre} ${t.apellido ?? ''}`.trim() })
  }
  return {
    temporadas: [...temporadas.values()].sort((x, y) => y.anio - x.anio || comparar(x.nombre, y.nombre)).map(({ id, nombre }) => ({ id, nombre })),
    campeonatos: [...campeonatos.values()].sort((x, y) => comparar(x.nombre, y.nombre)),
    tecnicos: [...tecnicos.values()].sort((x, y) => comparar(x.nombre, y.nombre)),
  }
}

export interface PartidoDeEquipo extends PartidoListado {
  condicion: 'local' | 'visitante'
  rival_nombre: string
  rival_color: string | null
  gf: number | null
  gc: number | null
  resultado: 'G' | 'E' | 'P' | null
  tecnico_nombre: string | null
}

export interface EstadisticasEquipo {
  totales: Totales
  local: Totales
  visitante: Totales
  partidos: PartidoDeEquipo[]
  /** Partidos jugados con eventos registrados: base de las estadísticas de juego. */
  partidos_con_eventos: number
  favor: Contadores
  contra: Contadores
  goleadores: Goleador[]
  origenes: GolesPorOrigen[]
  zonas: { favor: Zonas; contra: Zonas }
  piernas: Piernas
}

export function filtrarPartidosEquipo(equipoId: Id, f: FiltroEquipo): PartidoR[] {
  return delEquipo(equipoId).filter((p) => {
    if (f.condicion === 'local' && p.equipo_local_id !== equipoId) return false
    if (f.condicion === 'visitante' && p.equipo_visitante_id !== equipoId) return false
    if (f.campeonato_id && p.campeonato_id !== f.campeonato_id) return false
    if (f.temporada_id && fila('campeonatos', p.campeonato_id)?.temporada_id !== f.temporada_id) return false
    if (f.tecnico_id && tecnicoDe(p, equipoId) !== f.tecnico_id) return false
    return true
  })
}

export async function estadisticasEquipo(equipoId: Id, f: FiltroEquipo): Promise<EstadisticasEquipo> {
  const lista = filtrarPartidosEquipo(equipoId, f).sort(ordenPartidos)
  const totales = totalesVacios()
  const local = totalesVacios()
  const visitante = totalesVacios()
  const favor = contadoresVacios()
  const contra = contadoresVacios()
  const goleadores = new Map<Id, Goleador>()
  const origenes = new Map<string, GolesPorOrigen>()
  const zonas = { favor: zonasVacias(), contra: zonasVacias() }
  const piernas = piernasVacias()
  let conEventos = 0

  const partidos = lista.map((p): PartidoDeEquipo => {
    const esLocal = p.equipo_local_id === equipoId
    const rival = fila('equipos', esLocal ? p.equipo_visitante_id : p.equipo_local_id)
    const t = fila('tecnicos', tecnicoDe(p, equipoId))
    const base = {
      ...aListado(p),
      condicion: esLocal ? ('local' as const) : ('visitante' as const),
      rival_nombre: rival?.nombre ?? '?',
      rival_color: rival?.color ?? null,
      tecnico_nombre: t ? `${t.nombre} ${t.apellido ?? ''}`.trim() : null,
    }
    if (!esJugado(p)) return { ...base, gf: null, gc: null, resultado: null }
    const { gf, gc } = golesDe(p, equipoId)
    sumar(totales, gf, gc)
    sumar(esLocal ? local : visitante, gf, gc)
    if (p.eventos?.length) {
      conEventos++
      for (const e of p.eventos) {
        const propio = e.equipo_id === equipoId
        contar(propio ? favor : contra, e)
        contarZona(propio ? zonas.favor : zonas.contra, e)
        if (propio) contarPierna(piernas, e)
      }
      sumarGoleadores(goleadores, p, equipoId)
      sumarOrigenes(origenes, p, equipoId)
    }
    return { ...base, gf, gc, resultado: gf > gc ? 'G' : gf === gc ? 'E' : 'P' }
  })

  return {
    totales,
    local,
    visitante,
    partidos,
    partidos_con_eventos: conEventos,
    favor,
    contra,
    goleadores: [...goleadores.values()].sort(ordenGoleadores),
    origenes: [...origenes.values()].sort((x, y) => y.favor + y.contra - (x.favor + x.contra)),
    zonas,
    piernas,
  }
}
