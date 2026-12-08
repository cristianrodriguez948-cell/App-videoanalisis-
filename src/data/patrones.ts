/**
 * Herramientas para encontrar patrones: en qué momento del partido y por qué banda pasan las cosas.
 * Sirven igual para un partido o para un conjunto de partidos.
 */
import { normalizar } from '../lib/futbol'
import type { Evento, PartidoR, Punto } from './partidos'

/** Lo único que se necesita de un partido para analizarlo. */
export type PartidoAnalizable = Pick<PartidoR, 'eventos' | 'patrones'>
import type { Id } from './tipos'

// ============ Tramos de 15 minutos ============

export const TRAMOS = ["0'-15'", "15'-30'", "30'-45'", "45'-60'", "60'-75'", "75'-90'"]

/** Tramo (0 a 5) de un evento. En el 2T se acepta tanto 60' como 15' (se suma 45). Los adicionados van al último tramo de cada tiempo. */
export function tramoDe(e: Pick<Evento, 'tiempo' | 'minuto'>): number | null {
  if (e.minuto === null || e.minuto === undefined) return null
  if (e.tiempo === '1T') return e.minuto < 15 ? 0 : e.minuto < 30 ? 1 : 2
  const m = e.minuto < 45 ? e.minuto + 45 : e.minuto
  return m < 60 ? 3 : m < 75 ? 4 : 5
}

// ============ Bandas ============

export type Banda = 'izquierda' | 'centro' | 'derecha'
export const BANDAS: Banda[] = ['izquierda', 'centro', 'derecha']

/** Banda según el ancho de la cancha, mirando al equipo que ataca hacia la derecha (arriba es su izquierda). */
export function bandaDe(p: Punto | null | undefined): Banda | null {
  if (!p) return null
  return p.y < 100 / 3 ? 'izquierda' : p.y < 200 / 3 ? 'centro' : 'derecha'
}

function ubicacionDe(e: Evento): Punto | null {
  return e.tipo === 'remate' || e.tipo === 'pelota_parada' || e.tipo === 'patron' ? e.ubicacion : null
}

// ============ Qué se cuenta ============

export interface Metrica {
  clave: string
  nombre: string
  /** Si los eventos de esta métrica pueden tener lugar en la cancha. */
  conUbicacion: boolean
  color?: string
}

export const METRICAS_FIJAS: Metrica[] = [
  { clave: 'goles', nombre: 'Goles', conUbicacion: true },
  { clave: 'remates', nombre: 'Remates', conUbicacion: true },
  { clave: 'al_arco', nombre: 'Remates al arco', conUbicacion: true },
  { clave: 'situaciones', nombre: 'Situaciones claras', conUbicacion: false },
  { clave: 'pelota_parada', nombre: 'Pelotas paradas', conUbicacion: true },
  { clave: 'corners', nombre: 'Corners', conUbicacion: true },
  { clave: 'laterales', nombre: 'Laterales', conUbicacion: true },
  { clave: 'saques_arco', nombre: 'Saques de arco', conUbicacion: true },
  { clave: 'tarjetas', nombre: 'Tarjetas', conUbicacion: false },
]

const clavePatron = (nombre: string) => `patron:${normalizar(nombre.trim())}`

/** Las métricas fijas más los patrones creados en esos partidos (los de igual nombre se juntan). */
export function metricasDe(partidos: PartidoAnalizable[]): Metrica[] {
  const propios = new Map<string, Metrica>()
  for (const p of partidos) {
    for (const pt of p.patrones ?? []) {
      const clave = clavePatron(pt.nombre)
      if (!propios.has(clave)) propios.set(clave, { clave, nombre: pt.nombre, conUbicacion: true, color: pt.color })
    }
  }
  return [...METRICAS_FIJAS, ...[...propios.values()].sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'))]
}

export function coincide(e: Evento, clave: string, p: Pick<PartidoR, 'patrones'>): boolean {
  switch (clave) {
    case 'goles':
      return (e.tipo === 'remate' && e.resultado === 'gol') || e.tipo === 'gol_en_contra'
    case 'remates':
      return e.tipo === 'remate'
    case 'al_arco':
      return e.tipo === 'remate' && (e.resultado === 'gol' || e.resultado === 'atajada')
    case 'situaciones':
      return e.tipo === 'situacion_clara'
    case 'pelota_parada':
      return e.tipo === 'pelota_parada'
    case 'corners':
      return e.tipo === 'pelota_parada' && e.subtipo === 'corner'
    case 'laterales':
      return e.tipo === 'pelota_parada' && e.subtipo === 'lateral'
    case 'saques_arco':
      return e.tipo === 'pelota_parada' && e.subtipo === 'saque_arco'
    case 'tarjetas':
      return e.tipo === 'tarjeta'
  }
  if (e.tipo !== 'patron') return false
  const pt = (p.patrones ?? []).find((x) => x.id === e.patron_id)
  return !!pt && clavePatron(pt.nombre) === clave
}

// ============ Repartos ============

export interface Reparto {
  favor: number[]
  contra: number[]
  /** Eventos sin minuto (no entran en el gráfico). */
  sin_minuto: number
}

/** Cuántas veces pasó en cada tramo, para el equipo (favor) y para su rival (contra). */
export function porTramo(partidos: PartidoAnalizable[], equipoId: Id, clave: string): Reparto {
  const r: Reparto = { favor: Array(6).fill(0), contra: Array(6).fill(0), sin_minuto: 0 }
  for (const p of partidos) {
    for (const e of p.eventos ?? []) {
      if (!coincide(e, clave, p)) continue
      const t = tramoDe(e)
      if (t === null) r.sin_minuto++
      else (e.equipo_id === equipoId ? r.favor : r.contra)[t]++
    }
  }
  return r
}

export type PorBanda = Record<Banda, number>
export interface RepartoBandas {
  favor: PorBanda
  contra: PorBanda
}

/** Por qué banda pasó (solo eventos marcados en la cancha). */
export function porBanda(partidos: PartidoAnalizable[], equipoId: Id, clave: string): RepartoBandas {
  const vacio = (): PorBanda => ({ izquierda: 0, centro: 0, derecha: 0 })
  const r = { favor: vacio(), contra: vacio() }
  for (const p of partidos) {
    for (const e of p.eventos ?? []) {
      if (!coincide(e, clave, p)) continue
      const b = bandaDe(ubicacionDe(e))
      if (b) (e.equipo_id === equipoId ? r.favor : r.contra)[b]++
    }
  }
  return r
}

export interface PatronAcumulado {
  clave: string
  nombre: string
  color: string
  partidos: number
  favor: number
  contra: number
}

/** Patrones propios de cada partido, juntados por nombre. */
export function patronesAcumulados(partidos: PartidoAnalizable[], equipoId: Id): PatronAcumulado[] {
  const m = new Map<string, PatronAcumulado>()
  for (const p of partidos) {
    const vistos = new Set<string>()
    for (const e of p.eventos ?? []) {
      if (e.tipo !== 'patron') continue
      const pt = (p.patrones ?? []).find((x) => x.id === e.patron_id)
      if (!pt) continue
      const clave = clavePatron(pt.nombre)
      const a = m.get(clave) ?? { clave, nombre: pt.nombre, color: pt.color, partidos: 0, favor: 0, contra: 0 }
      if (e.equipo_id === equipoId) a.favor++
      else a.contra++
      if (!vistos.has(clave)) {
        vistos.add(clave)
        a.partidos++
      }
      m.set(clave, a)
    }
  }
  return [...m.values()].sort((x, y) => y.favor + y.contra - (x.favor + x.contra))
}
