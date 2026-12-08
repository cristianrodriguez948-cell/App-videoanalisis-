/**
 * Estadísticas por jugador: minutos (según alineaciones y cambios), goles, asistencias, remates,
 * participación en las jugadas dibujadas, pelota parada, tarjetas y patrones.
 */
import { almacen } from '../db/almacen'
import { esJugado, ordenPartidos, todosLosPartidos, type Evento, type PartidoR, type Punto, type Tiempo } from './partidos'
import type { Id } from './tipos'
import { tramoDe } from './patrones'

/** Duración que se toma para un partido. */
export const DURACION = 90

/** Minuto del partido de 0 a 90 (el 2T se acepta como 60' o como 15'; los adicionados cuentan hasta el final del tiempo). */
export function minutoAbsoluto(e: Pick<Evento, 'tiempo' | 'minuto'>): number | null {
  if (e.minuto === null || e.minuto === undefined) return null
  if (e.tiempo === '1T') return Math.min(e.minuto, 45)
  const m = e.minuto < 45 ? e.minuto + 45 : e.minuto
  return Math.min(Math.max(m, 45), DURACION)
}

export interface Presencia {
  titular: boolean
  entro: boolean
  /** Minutos jugados; null si el equipo no tiene alineación cargada. */
  minutos: number | null
  desde: number
  hasta: number
}

/** Quién jugó y cuántos minutos, en un partido, para un equipo (según la alineación, los cambios y las rojas). */
export function presencias(p: Pick<PartidoR, 'alineaciones' | 'eventos'>, equipoId: Id): Map<Id, Presencia> {
  const r = new Map<Id, Presencia>()
  const al = p.alineaciones?.[equipoId]
  if (!al) return r
  for (const j of al.titulares)
    if (j)
      r.set(j, {
        titular: true,
        entro: false,
        minutos: null,
        desde: 0,
        hasta: DURACION,
      })
  const propios = (p.eventos ?? []).filter((e) => e.equipo_id === equipoId)
  for (const e of propios) {
    const m = minutoAbsoluto(e)
    if (e.tipo === 'cambio') {
      if (e.jugador_id && r.has(e.jugador_id) && m !== null) r.get(e.jugador_id)!.hasta = m
      if (e.entra_id) {
        const ya = r.get(e.entra_id)
        if (!ya)
          r.set(e.entra_id, {
            titular: false,
            entro: true,
            minutos: null,
            desde: m ?? DURACION,
            hasta: DURACION,
          })
      }
    }
    if (e.tipo === 'tarjeta' && e.color === 'roja' && e.jugador_id && r.has(e.jugador_id) && m !== null) {
      const x = r.get(e.jugador_id)!
      x.hasta = Math.min(x.hasta, m)
    }
  }
  for (const x of r.values()) x.minutos = Math.max(0, x.hasta - x.desde)
  return r
}

export interface StatsJugador {
  jugador_id: Id
  nombre: string
  /** Partidos en los que jugó (titular, entró o tiene algo registrado). */
  pj: number
  titular: number
  entro: number
  minutos: number
  /** Partidos con alineación cargada: base de los minutos. */
  pj_con_minutos: number
  goles: number
  goles_penal: number
  goles_cabeza: number
  asistencias: number
  remates: number
  al_arco: number
  situaciones: number
  /** Veces que aparece en una jugada dibujada (pase, conducción o remate). */
  participaciones: number
  pelota_parada: number
  goles_en_contra: number
  amarillas: number
  rojas: number
  patrones: number
  /** Lugares desde donde remató (para el mapa). */
  lugares: {
    punto: Punto
    resultado: 'gol' | 'atajada' | 'desviada' | 'afuera'
  }[]
  /** Tramo de 15 minutos de cada remate (para ver cuándo remata). */
  tramos: { tramo: number; gol: boolean }[]
}

const vacio = (jugador_id: Id): StatsJugador => {
  const j = almacen().fila<{ nombre: string; apellido: string }>('jugadores', jugador_id)
  return {
    jugador_id,
    nombre: j ? `${j.apellido}, ${j.nombre}` : '?',
    pj: 0,
    titular: 0,
    entro: 0,
    minutos: 0,
    pj_con_minutos: 0,
    goles: 0,
    goles_penal: 0,
    goles_cabeza: 0,
    asistencias: 0,
    remates: 0,
    al_arco: 0,
    situaciones: 0,
    participaciones: 0,
    pelota_parada: 0,
    goles_en_contra: 0,
    amarillas: 0,
    rojas: 0,
    patrones: 0,
    lugares: [],
    tramos: [],
  }
}

/** Suma un partido a las estadísticas de los jugadores de un equipo. Devuelve los que participaron. */
function sumarPartido(mapa: Map<Id, StatsJugador>, p: PartidoR, equipoId: Id, soloJugador?: Id, tiempo?: Tiempo): Set<Id> {
  const st = (id: Id) => {
    let s = mapa.get(id)
    if (!s) mapa.set(id, (s = vacio(id)))
    return s
  }
  const vale = (id: Id | null | undefined): id is Id => !!id && (!soloJugador || id === soloJugador)
  const jugaron = new Set<Id>()
  const pres = presencias(p, equipoId)
  // Con un solo tiempo: los minutos que estuvo en cancha dentro de ese tiempo.
  const [ini, fin] = tiempo === '1T' ? [0, 45] : tiempo === '2T' ? [45, DURACION] : [0, DURACION]
  for (const [id, x0] of pres) {
    if (!vale(id)) continue
    const desde = Math.max(x0.desde, ini)
    const hasta = Math.min(x0.hasta, fin)
    if (tiempo && hasta <= desde && !(x0.titular && tiempo === '1T')) continue
    const x = {
      ...x0,
      minutos: Math.max(0, hasta - desde),
      titular: x0.titular && (tiempo !== '2T' || x0.hasta > 45),
    }
    // Un suplente que no entró no está en el mapa (solo están titulares y los que entraron).
    jugaron.add(id)
    const s = st(id)
    if (x.titular) s.titular++
    if (x.entro) s.entro++
    s.minutos += x.minutos ?? 0
    s.pj_con_minutos++
  }
  for (const e of p.eventos ?? []) {
    if (tiempo && e.tiempo !== tiempo) continue
    // Gol en contra: lo hizo un jugador del otro equipo.
    if (e.tipo === 'gol_en_contra') {
      if (e.equipo_id !== equipoId && vale(e.jugador_id)) {
        st(e.jugador_id).goles_en_contra++
        jugaron.add(e.jugador_id)
      }
      continue
    }
    if (e.equipo_id !== equipoId) continue
    const toca = (id: Id | null | undefined) => {
      if (vale(id)) jugaron.add(id)
      return vale(id) ? st(id) : null
    }
    switch (e.tipo) {
      case 'remate': {
        const s = toca(e.jugador_id)
        if (s) {
          s.remates++
          if (e.resultado === 'gol' || e.resultado === 'atajada') s.al_arco++
          if (e.resultado === 'gol') {
            s.goles++
            if (e.origen_ids?.includes('penal')) s.goles_penal++
            if (e.pierna === 'cabeza') s.goles_cabeza++
          }
          if (e.ubicacion) s.lugares.push({ punto: e.ubicacion, resultado: e.resultado })
          const tr = tramoDe(e)
          if (tr !== null) s.tramos.push({ tramo: tr, gol: e.resultado === 'gol' })
        }
        if (e.resultado === 'gol') {
          const a = toca(e.asistencia_id)
          if (a) a.asistencias++
        }
        // Participación: cada jugador que aparece en la jugada dibujada (una vez por jugada).
        const enJugada = new Set((e.jugada ?? []).map((t) => t.jugador_id).filter(vale))
        for (const id of enJugada) toca(id)!.participaciones++
        break
      }
      case 'situacion_clara': {
        const s = toca(e.jugador_id)
        if (s) s.situaciones++
        break
      }
      case 'pelota_parada': {
        const s = toca(e.jugador_id)
        if (s) s.pelota_parada++
        break
      }
      case 'tarjeta': {
        const s = toca(e.jugador_id)
        if (s) {
          if (e.color === 'amarilla') s.amarillas++
          else s.rojas++
        }
        break
      }
      case 'patron': {
        const s = toca(e.jugador_id)
        if (s) s.patrones++
        break
      }
    }
  }
  for (const id of jugaron) st(id).pj++
  return jugaron
}

/** Estadísticas de todos los jugadores de un equipo en una lista de partidos. */
export function jugadoresDeEquipo(partidos: PartidoR[], equipoId: Id, tiempo?: Tiempo): StatsJugador[] {
  const mapa = new Map<Id, StatsJugador>()
  for (const p of partidos) if (esJugado(p)) sumarPartido(mapa, p, equipoId, undefined, tiempo)
  return [...mapa.values()].sort(
    (x, y) => y.goles - x.goles || y.asistencias - x.asistencias || y.minutos - x.minutos || x.nombre.localeCompare(y.nombre, 'es'),
  )
}

/** Cada 90 minutos (null si jugó muy poco para que tenga sentido). */
export function cada90(valor: number, minutos: number): number | null {
  return minutos >= 90 ? (valor * 90) / minutos : null
}

// ============ Un jugador ============

export interface PartidoDeJugador {
  partido_id: Id
  fecha: string | null
  campeonato_id: Id
  temporada_id: Id | null
  equipo_id: Id
  rival_id: Id
  local: boolean
  gf: number
  gc: number
  stats: StatsJugador
  presencia: Presencia | null
}

/** Partidos en los que participó el jugador, del más reciente al más viejo, con lo que hizo en cada uno. */
export async function partidosDeJugador(jugadorId: Id): Promise<PartidoDeJugador[]> {
  const r: PartidoDeJugador[] = []
  for (const p of [...todosLosPartidos()].sort(ordenPartidos)) {
    if (!esJugado(p)) continue
    for (const equipoId of [p.equipo_local_id, p.equipo_visitante_id]) {
      const mapa = new Map<Id, StatsJugador>()
      const jugo = sumarPartido(mapa, p, equipoId, jugadorId)
      if (!jugo.has(jugadorId)) continue
      const local = equipoId === p.equipo_local_id
      const camp = almacen().fila<{ temporada_id: Id }>('campeonatos', p.campeonato_id)
      r.push({
        partido_id: p.id,
        fecha: p.fecha,
        campeonato_id: p.campeonato_id,
        temporada_id: camp?.temporada_id ?? null,
        equipo_id: equipoId,
        rival_id: local ? p.equipo_visitante_id : p.equipo_local_id,
        local,
        gf: (local ? p.goles_local : p.goles_visitante) ?? 0,
        gc: (local ? p.goles_visitante : p.goles_local) ?? 0,
        stats: mapa.get(jugadorId)!,
        presencia: presencias(p, equipoId).get(jugadorId) ?? null,
      })
    }
  }
  return r
}

/** Suma de varias filas de un jugador. */
export function sumarStats(jugadorId: Id, filas: StatsJugador[]): StatsJugador {
  const t = vacio(jugadorId)
  for (const s of filas) {
    for (const k of Object.keys(t) as (keyof StatsJugador)[]) {
      if (typeof t[k] === 'number') (t[k] as number) += s[k] as number
    }
    t.lugares.push(...s.lugares)
    t.tramos.push(...s.tramos)
  }
  return t
}
