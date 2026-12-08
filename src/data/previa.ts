/**
 * Análisis previo de un partido: se elige el rival y qué partidos suyos se toman en cuenta
 * (no todos los partidos sirven: no todos los rivales le juegan igual).
 * Lo gráfico (alineaciones, once probable, calendario, números) se calcula solo con esos partidos;
 * lo que el entrenador escribe (perfiles, observaciones, propuestas) se guarda en el análisis.
 */
import { almacen, nuevoId } from '../db/almacen'
import { puestosSistema } from '../lib/sistemas'
import { ErrorUsuario } from './errores'
import { estadisticasDePartidos, type EstadisticasEquipo } from './estadisticas'
import { esJugado, nombreJugadorCorto, ordenPartidos, todosLosPartidos, type Punto, type PartidoR } from './partidos'
import type { Id } from './tipos'

/** Partes del análisis donde el entrenador escribe. */
export const SECCIONES_NOTA = {
  criterio: 'Criterio del once',
  inhabilitados: 'Inhabilitados y dudas',
  salida: 'Salida desde el arco',
  ofensiva: 'Fase ofensiva',
  goles_favor: 'Cómo hace los goles',
  presion: 'Presión',
  defensiva: 'Fase defensiva',
  goles_contra: 'Cómo le hacen los goles',
  pp_favor: 'Pelota parada a favor',
  pp_contra: 'Pelota parada en contra',
  propuestas: 'Propuestas para el partido',
} as const
export type SeccionNota = keyof typeof SECCIONES_NOTA

export interface OnceElegido {
  sistema: string
  titulares: (Id | null)[]
}

export interface Previa {
  id: Id
  rival_id: Id
  /** Mi equipo (para el encabezado y los colores). */
  propio_id: Id | null
  /** El partido a jugar, si ya está cargado en el fixture. */
  partido_id: Id | null
  fecha: string | null
  hora: string | null
  lugar: string | null
  /** Partidos del rival que se toman en cuenta. */
  partido_ids: Id[]
  /** Once probable elegido a mano (si no, se calcula solo). */
  once: OnceElegido | null
  /** Notas por jugador del rival (perfil individual). */
  perfiles: Record<Id, string>
  notas: Partial<Record<SeccionNota, string>>
  creado_en: string
}

const a = () => almacen()
const equipo = (id: Id | null | undefined) => a().fila<{ nombre: string; color: string | null }>('equipos', id)
const campeonato = (id: Id | null | undefined) => a().fila<{ nombre: string; temporada_id: Id }>('campeonatos', id)
const temporada = (id: Id | null | undefined) => a().fila<{ nombre: string }>('temporadas', id)

export const listarPrevias = async () =>
  a()
    .filas<Previa>('previas')
    .sort((x, y) => (y.fecha ?? y.creado_en).localeCompare(x.fecha ?? x.creado_en))
export const obtenerPrevia = async (id: Id) => a().fila<Previa>('previas', id) ?? null

// ============ Partidos del rival ============

export interface PartidoElegible {
  id: Id
  fecha: string | null
  jornada: number | null
  campeonato: string
  local: boolean
  contrario_id: Id
  contrario: string
  contrario_color: string | null
  gf: number
  gc: number
  resultado: 'G' | 'E' | 'P'
  con_eventos: boolean
  con_alineacion: boolean
}

const delEquipo = (id: Id) => todosLosPartidos().filter((p) => p.equipo_local_id === id || p.equipo_visitante_id === id)

function aElegible(p: PartidoR, rivalId: Id): PartidoElegible {
  const local = p.equipo_local_id === rivalId
  const contrario_id = local ? p.equipo_visitante_id : p.equipo_local_id
  const gf = (local ? p.goles_local : p.goles_visitante) ?? 0
  const gc = (local ? p.goles_visitante : p.goles_local) ?? 0
  const c = campeonato(p.campeonato_id)
  return {
    id: p.id,
    fecha: p.fecha,
    jornada: p.jornada,
    campeonato: `${c?.nombre ?? ''} ${temporada(c?.temporada_id)?.nombre ?? ''}`.trim(),
    local,
    contrario_id,
    contrario: equipo(contrario_id)?.nombre ?? '?',
    contrario_color: equipo(contrario_id)?.color ?? null,
    gf,
    gc,
    resultado: gf > gc ? 'G' : gf === gc ? 'E' : 'P',
    con_eventos: !!p.eventos?.length,
    con_alineacion: !!p.alineaciones?.[rivalId]?.titulares.some(Boolean),
  }
}

/** Partidos jugados por el rival (antes de la fecha del partido a analizar, si hay), del más reciente al más viejo. */
export function partidosElegibles(rivalId: Id, hasta?: string | null): PartidoElegible[] {
  return delEquipo(rivalId)
    .filter(esJugado)
    .filter((p) => !hasta || !p.fecha || p.fecha < hasta)
    .sort(ordenPartidos)
    .map((p) => aElegible(p, rivalId))
}

/** Partidos del rival que todavía no se jugaron (para elegir cuál se va a analizar). */
export function proximosPartidos(rivalId: Id): { id: Id; texto: string; fecha: string | null; propio_id: Id }[] {
  return delEquipo(rivalId)
    .filter((p) => !esJugado(p))
    .sort((x, y) => (x.fecha ?? '9').localeCompare(y.fecha ?? '9'))
    .map((p) => {
      const propio_id = p.equipo_local_id === rivalId ? p.equipo_visitante_id : p.equipo_local_id
      const c = campeonato(p.campeonato_id)
      return {
        id: p.id,
        fecha: p.fecha,
        propio_id,
        texto: `${equipo(p.equipo_local_id)?.nombre} - ${equipo(p.equipo_visitante_id)?.nombre} · ${c?.nombre ?? ''}${p.jornada ? ` fecha ${p.jornada}` : ''}${p.fecha ? ` · ${p.fecha.split('-').reverse().join('/')}` : ''}`,
      }
    })
}

// ============ Guardar ============

export interface DatosPrevia {
  rival_id: Id
  propio_id?: Id | null
  partido_id?: Id | null
  fecha?: string | null
  hora?: string | null
  lugar?: string | null
}

/** Crea el análisis. De entrada toma los últimos 3 partidos del rival que tengan algo registrado. */
export async function crearPrevia(d: DatosPrevia): Promise<Id> {
  if (!d.rival_id || !equipo(d.rival_id)) throw new ErrorUsuario('Elegí el rival.')
  const partido = d.partido_id ? a().fila<PartidoR>('partidos', d.partido_id) : null
  const fecha = d.fecha || partido?.fecha || null
  const elegibles = partidosElegibles(d.rival_id, fecha)
  const conDatos = elegibles.filter((p) => p.con_eventos || p.con_alineacion)
  const id = nuevoId()
  const previa: Previa = {
    id,
    rival_id: d.rival_id,
    propio_id: d.propio_id || (partido ? (partido.equipo_local_id === d.rival_id ? partido.equipo_visitante_id : partido.equipo_local_id) : null),
    partido_id: d.partido_id || null,
    fecha,
    hora: d.hora?.trim() || null,
    lugar: d.lugar?.trim() || null,
    partido_ids: (conDatos.length ? conDatos : elegibles).slice(0, 3).map((p) => p.id),
    once: null,
    perfiles: {},
    notas: {},
    creado_en: new Date().toISOString(),
  }
  await a().aplicar([{ tabla: 'previas', fila: previa as never }])
  return id
}

export async function actualizarPrevia(id: Id, cambios: Partial<Omit<Previa, 'id' | 'creado_en'>>): Promise<void> {
  const p = a().fila<Previa>('previas', id)
  if (!p) throw new ErrorUsuario('El análisis no existe.')
  if (cambios.rival_id !== undefined && !equipo(cambios.rival_id)) throw new ErrorUsuario('Elegí el rival.')
  await a().aplicar([{ tabla: 'previas', fila: { ...p, ...cambios } as never }])
}

export async function eliminarPrevia(id: Id): Promise<void> {
  await a().aplicar([{ tabla: 'previas', borrar: id }])
}

// ============ Lo que se calcula ============

export interface AlineacionAnalizada {
  partido: PartidoElegible
  sistema: string
  titulares: { jugador_id: Id; numero: number | null; punto: Punto }[]
  suplentes: { jugador_id: Id; numero: number | null }[]
  cambios: { minuto: string; sale: string; entra: string }[]
}

export interface PuestoProbable {
  punto: Punto
  jugador_id: Id | null
  numero: number | null
  veces: number
  /** Otros que jugaron en ese puesto (las dudas). */
  alternativas: { jugador_id: Id; numero: number | null; veces: number }[]
}

export interface OnceProbable {
  sistema: string
  /** Cuántos de los partidos con alineación usaron ese sistema. */
  veces_sistema: number
  partidos: number
  puestos: PuestoProbable[]
  /** true si lo eligió el entrenador. */
  elegido: boolean
}

export interface DiaCalendario {
  id: Id
  fecha: string | null
  texto: string
  campeonato: string
  local: boolean
  resultado: 'G' | 'E' | 'P' | null
  /** Días desde el partido anterior de la lista. */
  dias: number | null
  analizado: boolean
  objetivo: boolean
}

export interface CalculoPrevia {
  rival: { id: Id; nombre: string; color: string | null }
  propio: { id: Id; nombre: string; color: string | null } | null
  competencia: string | null
  elegibles: PartidoElegible[]
  analizados: PartidoElegible[]
  forma: { g: number; e: number; p: number; gf: number; gc: number }
  calendario: DiaCalendario[]
  alineaciones: AlineacionAnalizada[]
  once: OnceProbable | null
  /** Jugadores del rival con amarillas acumuladas en el campeonato del partido. */
  amarillas: { jugador_id: Id; nombre: string; numero: number | null; amarillas: number; rojas: number }[]
  est: EstadisticasEquipo
  /** Cuántos de los partidos elegidos tienen eventos registrados. */
  con_eventos: number
}

/** Número de camiseta de un jugador en un equipo (según la plantilla de la temporada de ese partido). */
function numeroEn(equipoId: Id, jugadorId: Id, p?: PartidoR | null): number | null {
  const temp = campeonato(p?.campeonato_id)?.temporada_id
  const plantillas = a()
    .filas<{ id: Id; equipo_id: Id; temporada_id: Id; items: { jugador_id: Id; numero: number | null }[] }>('plantillas')
    .filter((x) => x.equipo_id === equipoId)
    .sort((x, y) => (x.temporada_id === temp ? -1 : y.temporada_id === temp ? 1 : 0))
  for (const pl of plantillas) {
    const it = pl.items.find((i) => i.jugador_id === jugadorId)
    if (it) return it.numero
  }
  return null
}

const fechaCorta = (f: string | null) => (f ? f.split('-').reverse().slice(0, 2).join('/') : '')

export function calcularPrevia(previa: Previa): CalculoPrevia {
  const rivalId = previa.rival_id
  const rival = { id: rivalId, nombre: equipo(rivalId)?.nombre ?? '?', color: equipo(rivalId)?.color ?? null }
  const propio = previa.propio_id ? { id: previa.propio_id, nombre: equipo(previa.propio_id)?.nombre ?? '?', color: equipo(previa.propio_id)?.color ?? null } : null
  const objetivo = previa.partido_id ? a().fila<PartidoR>('partidos', previa.partido_id) : null
  const competencia = objetivo
    ? `${campeonato(objetivo.campeonato_id)?.nombre ?? ''}${objetivo.jornada ? ` · Fecha ${objetivo.jornada}` : ''}`
    : null
  const elegibles = partidosElegibles(rivalId, previa.fecha)
  const ids = new Set(previa.partido_ids)
  const analizados = elegibles.filter((p) => ids.has(p.id))
  const lista = analizados.map((p) => a().fila<PartidoR>('partidos', p.id)!).filter(Boolean)

  const forma = { g: 0, e: 0, p: 0, gf: 0, gc: 0 }
  for (const p of analizados) {
    forma[p.resultado === 'G' ? 'g' : p.resultado === 'E' ? 'e' : 'p']++
    forma.gf += p.gf
    forma.gc += p.gc
  }

  // Calendario: los últimos 5 partidos antes del objetivo, el objetivo y los 2 siguientes
  const todos = delEquipo(rivalId)
    .filter((p) => p.fecha)
    .sort((x, y) => x.fecha!.localeCompare(y.fecha!))
  const corte = previa.fecha ?? new Date().toISOString().slice(0, 10)
  const antes = todos.filter((p) => p.fecha! < corte && esJugado(p)).slice(-5)
  const despues = todos.filter((p) => p.fecha! >= corte && p.id !== previa.partido_id && !esJugado(p)).slice(0, 2)
  const enCalendario = [...antes, ...(objetivo ? [objetivo] : []), ...despues]
  let anterior: string | null = null
  const calendario: DiaCalendario[] = enCalendario.map((p) => {
    const local = p.equipo_local_id === rivalId
    const e = aElegible(p, rivalId)
    const dias = anterior && p.fecha ? Math.round((Date.parse(p.fecha) - Date.parse(anterior)) / 86400000) : null
    anterior = p.fecha
    return {
      id: p.id,
      fecha: p.fecha,
      texto: esJugado(p)
        ? `${equipo(p.equipo_local_id)?.nombre} ${p.goles_local}-${p.goles_visitante} ${equipo(p.equipo_visitante_id)?.nombre}`
        : `${equipo(p.equipo_local_id)?.nombre} vs ${equipo(p.equipo_visitante_id)?.nombre}`,
      campeonato: campeonato(p.campeonato_id)?.nombre ?? '',
      local,
      resultado: esJugado(p) ? e.resultado : null,
      dias,
      analizado: ids.has(p.id),
      objetivo: p.id === previa.partido_id,
    }
  })

  // Alineaciones de los partidos elegidos
  const alineaciones: AlineacionAnalizada[] = []
  for (const p of lista) {
    const al = p.alineaciones?.[rivalId]
    if (!al?.titulares.some(Boolean)) continue
    const puestos = puestosSistema(al.sistema)
    alineaciones.push({
      partido: analizados.find((x) => x.id === p.id)!,
      sistema: al.sistema,
      titulares: al.titulares
        .map((j, i) => (j && puestos[i] ? { jugador_id: j, numero: numeroEn(rivalId, j, p), punto: puestos[i] } : null))
        .filter((x): x is NonNullable<typeof x> => !!x),
      suplentes: al.suplentes.map((j) => ({ jugador_id: j, numero: numeroEn(rivalId, j, p) })),
      cambios: (p.eventos ?? [])
        .filter((e) => e.tipo === 'cambio' && e.equipo_id === rivalId)
        .map((e) => ({
          minuto: e.minuto !== null ? `${e.minuto}'` : e.tiempo,
          sale: `${numeroEn(rivalId, e.jugador_id ?? '', p) ?? ''} ${nombreJugadorCorto(e.jugador_id)}`.trim(),
          entra: `${e.tipo === 'cambio' && e.entra_id ? (numeroEn(rivalId, e.entra_id, p) ?? '') : ''} ${nombreJugadorCorto(e.tipo === 'cambio' ? e.entra_id : null)}`.trim(),
        })),
    })
  }

  // Once probable: el sistema más usado y, puesto por puesto, el que más veces jugó ahí
  let once: OnceProbable | null = null
  const conteoSistemas = new Map<string, number>()
  for (const al of lista.map((p) => p.alineaciones?.[rivalId]).filter((x) => x?.titulares.some(Boolean))) {
    conteoSistemas.set(al!.sistema, (conteoSistemas.get(al!.sistema) ?? 0) + 1)
  }
  if (previa.once) {
    const puestos = puestosSistema(previa.once.sistema)
    once = {
      sistema: previa.once.sistema,
      veces_sistema: conteoSistemas.get(previa.once.sistema) ?? 0,
      partidos: alineaciones.length,
      elegido: true,
      puestos: puestos.map((punto, i) => {
        const j = previa.once!.titulares[i] ?? null
        return { punto, jugador_id: j, numero: j ? numeroEn(rivalId, j, objetivo ?? lista[0]) : null, veces: 0, alternativas: [] }
      }),
    }
  } else if (conteoSistemas.size) {
    const [sistema, veces] = [...conteoSistemas.entries()].sort((x, y) => y[1] - x[1])[0]
    const puestos = puestosSistema(sistema)
    const usados = new Set<Id>()
    const porPuesto = puestos.map((_, i) => {
      const m = new Map<Id, number>()
      for (const p of lista) {
        const al = p.alineaciones?.[rivalId]
        if (al?.sistema !== sistema) continue
        const j = al.titulares[i]
        if (j) m.set(j, (m.get(j) ?? 0) + 1)
      }
      return [...m.entries()].sort((x, y) => y[1] - x[1])
    })
    once = {
      sistema,
      veces_sistema: veces,
      partidos: alineaciones.length,
      elegido: false,
      puestos: puestos.map((punto, i) => {
        const opciones = porPuesto[i].filter(([j]) => !usados.has(j))
        const [j, n] = opciones[0] ?? [null, 0]
        if (j) usados.add(j)
        return {
          punto,
          jugador_id: j,
          numero: j ? numeroEn(rivalId, j, lista[0]) : null,
          veces: n,
          alternativas: opciones.slice(1).map(([id, v]) => ({ jugador_id: id, numero: numeroEn(rivalId, id, lista[0]), veces: v })),
        }
      }),
    }
    // Como duda solo quedan los que no están ya en el once
    for (const p of once.puestos) p.alternativas = p.alternativas.filter((x) => !usados.has(x.jugador_id))
  }

  // Amarillas acumuladas en el campeonato del partido (o en el del último partido analizado)
  const campId = objetivo?.campeonato_id ?? lista[0]?.campeonato_id
  const tarjetas = new Map<Id, { amarillas: number; rojas: number }>()
  for (const p of delEquipo(rivalId).filter((x) => x.campeonato_id === campId)) {
    for (const e of p.eventos ?? []) {
      if (e.tipo !== 'tarjeta' || e.equipo_id !== rivalId || !e.jugador_id) continue
      const t = tarjetas.get(e.jugador_id) ?? { amarillas: 0, rojas: 0 }
      t[e.color === 'roja' ? 'rojas' : 'amarillas']++
      tarjetas.set(e.jugador_id, t)
    }
  }
  const amarillas = [...tarjetas.entries()]
    .map(([jugador_id, t]) => ({ jugador_id, nombre: nombreJugadorCorto(jugador_id), numero: numeroEn(rivalId, jugador_id, objetivo), ...t }))
    .filter((t) => t.amarillas >= 3 || t.rojas > 0)
    .sort((x, y) => y.amarillas - x.amarillas || y.rojas - x.rojas)

  return {
    rival,
    propio,
    competencia,
    elegibles,
    analizados,
    forma,
    calendario,
    alineaciones,
    once,
    amarillas,
    est: estadisticasDePartidos(rivalId, lista),
    con_eventos: lista.filter((p) => p.eventos?.length).length,
  }
}

export { fechaCorta }

/** Corners y faltas (sin laterales ni saques de arco): cuántas hubo y cuántas terminaron en remate o gol. */
export function peligroPelotaParada(est: EstadisticasEquipo, lado: 'favor' | 'contra') {
  const tipos = est.pelota_parada_tipos.filter((t) => t.subtipo !== 'lateral' && t.subtipo !== 'saque_arco')
  return {
    total: tipos.reduce((s, t) => s + t[lado], 0),
    peligro: tipos.reduce((s, t) => s + t[`${lado}_remate`] + t[`${lado}_gol`], 0),
  }
}
