/**
 * Datos de prueba: inventa eventos, alineaciones y patrones "medio coherentes" para los partidos jugados
 * que todavía no tienen nada cargado. Respeta el resultado y, si están en las notas, los goleadores y minutos.
 * Todo lo inventado queda marcado (datos_azar) para poder borrarlo con un botón.
 */
import { almacen, nuevoId, type Cambio, type Fila } from '../db/almacen'
import { normalizar } from '../lib/futbol'
import { SISTEMAS } from '../lib/sistemas'
import {
  esJugado,
  jugadoresParaPartido,
  ordenarEventos,
  todosLosPartidos,
  type Alineacion,
  type Evento,
  type PartidoR,
  type Patron,
  type Pierna,
  type Punto,
  type SubtipoPelotaParada,
  type Tiempo,
} from './partidos'
import type { Id } from './tipos'

type Azar = () => number

// ---------- Herramientas de azar ----------

const entre = (r: Azar, min: number, max: number) => min + Math.floor(r() * (max - min + 1))
const decimal = (r: Azar, min: number, max: number) => Math.round((min + r() * (max - min)) * 10) / 10
function pesado<T>(r: Azar, opciones: [T, number][]): T {
  const total = opciones.reduce((a, [, p]) => a + p, 0)
  let x = r() * total
  for (const [v, p] of opciones) if ((x -= p) < 0) return v
  return opciones[opciones.length - 1][0]
}
function mezclar<T>(r: Azar, lista: T[]): T[] {
  const l = [...lista]
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[l[i], l[j]] = [l[j], l[i]]
  }
  return l
}

/** Minuto al azar y el tiempo que le corresponde (con algún adicionado). */
function momento(r: Azar, desde = 1, hasta = 90): { minuto: number; tiempo: Tiempo } {
  let m = entre(r, desde, hasta)
  if (m === 45 && r() < 0.3) return { minuto: 45 + entre(r, 1, 3), tiempo: '1T' }
  if (m === 90 && r() < 0.5) m = 90 + entre(r, 1, 5)
  return { minuto: m, tiempo: m <= 45 ? '1T' : '2T' }
}

// ---------- Goles según las notas ----------

export interface GolNota {
  nombre: string | null
  minuto: number
  tiempo: Tiempo
  penal: boolean
  en_contra: boolean
}

/** Lee «Goles: A 37, B 81, 88pen; C 45+2og» → goles de local y de visitante. */
export function golesDeNotas(notas: string | null, golesLocal: number, golesVisitante: number): { local: GolNota[]; visitante: GolNota[] } | null {
  const m = (notas ?? '').match(/Goles:\s*([^\n]*)/)
  if (!m) return null
  const partes = m[1].split(';')
  const leer = (texto: string): GolNota[] => {
    const goles: GolNota[] = []
    let ultimo: string | null = null
    for (const trozo of texto.split(',')) {
      const t = trozo.trim().match(/^(.*?)\s*(\d+)(?:\+(\d+))?\s*(pen|og)?$/i)
      if (!t) continue
      const nombre: string | null = t[1].trim() || ultimo
      ultimo = nombre
      const base = Number(t[2])
      const extra = t[3] ? Number(t[3]) : 0
      goles.push({
        nombre,
        minuto: base + extra,
        tiempo: base <= 45 ? '1T' : '2T',
        penal: t[4]?.toLowerCase() === 'pen',
        en_contra: t[4]?.toLowerCase() === 'og',
      })
    }
    return goles
  }
  let local: GolNota[]
  let visitante: GolNota[]
  if (partes.length >= 2) {
    local = leer(partes[0])
    visitante = leer(partes[1])
  } else if (golesLocal > 0 && golesVisitante === 0) {
    local = leer(partes[0])
    visitante = []
  } else if (golesVisitante > 0 && golesLocal === 0) {
    local = []
    visitante = leer(partes[0])
  } else return null
  if (local.length !== golesLocal || visitante.length !== golesVisitante) return null
  return { local, visitante }
}

// ---------- Generación de un partido ----------

interface JugadorP {
  jugador_id: Id
  numero: number | null
  nombre: string
  apellido: string
}

function buscarJugador(nombre: string | null, lista: JugadorP[]): Id | null {
  if (!nombre) return null
  const palabras = normalizar(nombre).split(/\s+/).filter((w) => w.length > 2)
  let mejor: { id: Id; puntos: number } | null = null
  for (const j of lista) {
    const suyo = new Set(normalizar(`${j.nombre} ${j.apellido}`).split(/\s+/))
    const puntos = palabras.filter((w) => suyo.has(w)).length
    if (puntos >= 2 && (!mejor || puntos > mejor.puntos)) mejor = { id: j.jugador_id, puntos }
  }
  return mejor?.id ?? null
}

const ORIGENES_GOL: [string, number][] = [
  ['ataque-organizado', 30],
  ['centro', 20],
  ['contraataque', 15],
  ['pase-al-espacio', 12],
  ['pelota-parada', 12],
  ['transicion', 8],
  ['pelota-dividida', 5],
]

export const PATRONES_AZAR = [
  { nombre: 'Pérdida en salida', color: '#7c3aed', zona: [5, 35] },
  { nombre: 'Recuperación alta', color: '#db2777', zona: [65, 95] },
] as const

interface Equipo {
  id: Id
  rival: Id
  local: boolean
  al: Alineacion
  /** Titulares de campo, de los más defensivos a los más ofensivos. */
  campo: Id[]
  golero: Id | null
  suplentes: Id[]
  plantilla: JugadorP[]
}

/** Alguien de campo: con atacantes=true, más chances para los de adelante; si no, para los de atrás. */
function deCampo(r: Azar, eq: Equipo, atacantes: boolean, menos: (Id | null)[] = []): Id | null {
  const lista = eq.campo.filter((j) => !menos.includes(j))
  if (!lista.length) return null
  return pesado(
    r,
    lista.map((j, i) => [j, atacantes ? 1 + i * i : 1 + (lista.length - i)] as [Id, number]),
  )
}

function armarAlineacion(r: Azar, plantilla: JugadorP[], obligados: Id[]): { al: Alineacion; campo: Id[]; golero: Id | null; suplentes: Id[] } {
  const sistema = pesado(r, [
    ['4-4-2', 4],
    ['4-3-3', 4],
    ['4-2-3-1', 4],
    ['4-1-4-1', 1],
    ['4-4-1-1', 1],
    ['3-5-2', 1],
    ['5-3-2', 1],
  ] as [string, number][])
  if (!SISTEMAS.includes(sistema)) throw new Error('Sistema desconocido')
  const golero =
    plantilla.find((j) => j.numero === 1)?.jugador_id ??
    plantilla.find((j) => j.numero === 12 || j.numero === 25)?.jugador_id ??
    plantilla[0]?.jugador_id ??
    null
  const resto = mezclar(
    r,
    plantilla.map((j) => j.jugador_id).filter((id) => id !== golero && !obligados.includes(id)),
  )
  const ofensivos = obligados.filter((id) => id !== golero).slice(0, 10)
  const campo = [...resto.slice(0, 10 - ofensivos.length), ...ofensivos]
  const suplentes = resto.slice(10 - ofensivos.length, 10 - ofensivos.length + 7)
  const titulares: (Id | null)[] = [golero, ...campo]
  while (titulares.length < 11) titulares.push(null)
  return { al: { sistema, titulares, suplentes }, campo, golero, suplentes }
}

/** Lugar de remate: casi siempre en el área o cerca. */
function lugarRemate(r: Azar): Punto {
  const donde = pesado(r, [['area', 55], ['borde', 30], ['costado', 15]] as [string, number][])
  if (donde === 'area') return { x: decimal(r, 84, 97), y: decimal(r, 25, 75) }
  if (donde === 'borde') return { x: decimal(r, 68, 84), y: decimal(r, 25, 75) }
  return { x: decimal(r, 72, 95), y: r() < 0.5 ? decimal(r, 8, 25) : decimal(r, 75, 92) }
}

const piernaAzar = (r: Azar): Pierna => pesado(r, [['derecha', 55], ['izquierda', 30], ['cabeza', 13], ['otra', 2]] as [Pierna, number][])

export async function generarPartido(p: PartidoR, r: Azar = Math.random): Promise<PartidoR> {
  const gl = p.goles_local ?? 0
  const gv = p.goles_visitante ?? 0
  const notas = golesDeNotas(p.notas, gl, gv)
  const plantillas = {
    [p.equipo_local_id]: (await jugadoresParaPartido(p.id, p.equipo_local_id)) as JugadorP[],
    [p.equipo_visitante_id]: (await jugadoresParaPartido(p.id, p.equipo_visitante_id)) as JugadorP[],
  }

  // Goles: los de las notas, o inventados si no se pueden leer.
  const inventar = (n: number): GolNota[] =>
    Array.from({ length: n }, () => ({ nombre: null, ...momento(r), penal: r() < 0.1, en_contra: r() < 0.04 }))
  const goles = {
    [p.equipo_local_id]: notas?.local ?? inventar(gl),
    [p.equipo_visitante_id]: notas?.visitante ?? inventar(gv),
  }

  // Goleadores encontrados: tienen que estar en la cancha.
  const goleadorDe = new Map<GolNota, Id | null>()
  const obligados: Record<Id, Id[]> = { [p.equipo_local_id]: [], [p.equipo_visitante_id]: [] }
  for (const eq of [p.equipo_local_id, p.equipo_visitante_id]) {
    const rival = eq === p.equipo_local_id ? p.equipo_visitante_id : p.equipo_local_id
    for (const g of goles[eq]) {
      const deQuien = g.en_contra ? rival : eq
      const id = buscarJugador(g.nombre, plantillas[deQuien])
      goleadorDe.set(g, id)
      if (id && !obligados[deQuien].includes(id)) obligados[deQuien].push(id)
    }
  }

  const equipos: Record<Id, Equipo> = {}
  for (const eq of [p.equipo_local_id, p.equipo_visitante_id]) {
    const { al, campo, golero, suplentes } = armarAlineacion(r, plantillas[eq], obligados[eq])
    equipos[eq] = {
      id: eq,
      rival: eq === p.equipo_local_id ? p.equipo_visitante_id : p.equipo_local_id,
      local: eq === p.equipo_local_id,
      al,
      campo,
      golero,
      suplentes,
      plantilla: plantillas[eq],
    }
  }

  const eventos: Evento[] = []
  const base = (eq: Id, m: { minuto: number; tiempo: Tiempo }, jugador_id: Id | null) => ({ id: nuevoId(), equipo_id: eq, ...m, jugador_id })
  const remate = (
    eq: Equipo,
    m: { minuto: number; tiempo: Tiempo },
    resultado: 'gol' | 'atajada' | 'desviada' | 'afuera',
    extra: Partial<Extract<Evento, { tipo: 'remate' }>> = {},
  ) => {
    const pierna = extra.pierna ?? piernaAzar(r)
    eventos.push({
      ...base(eq.id, m, extra.jugador_id ?? deCampo(r, eq, true)),
      tipo: 'remate',
      resultado,
      ubicacion: extra.ubicacion ?? lugarRemate(r),
      jugada: extra.jugada ?? [],
      pierna,
      habil: pierna === 'derecha' || pierna === 'izquierda' ? (r() < 0.75 ? 'habil' : 'inhabil') : null,
      origen_ids: extra.origen_ids ?? (r() < 0.5 ? [pesado(r, ORIGENES_GOL)] : []),
      asistencia_id: extra.asistencia_id ?? null,
    })
  }
  const pelotaParada = (
    eq: Equipo,
    m: { minuto: number; tiempo: Tiempo },
    subtipo: SubtipoPelotaParada,
    resultado: 'nada' | 'remate' | 'gol',
    jugador_id: Id | null = null,
  ) => {
    const arriba = r() < 0.5
    const ubicacion: Punto =
      subtipo === 'corner'
        ? { x: 99.5, y: arriba ? 0.5 : 99.5 }
        : subtipo === 'lateral'
          ? { x: decimal(r, 8, 95), y: arriba ? 0.5 : 99.5 }
          : subtipo === 'saque_arco'
            ? { x: 4, y: 50 }
            : subtipo === 'falta_frontal'
              ? { x: decimal(r, 70, 80), y: decimal(r, 35, 65) }
              : subtipo === 'falta_lateral'
                ? { x: decimal(r, 70, 90), y: arriba ? decimal(r, 3, 25) : decimal(r, 75, 97) }
                : { x: decimal(r, 50, 68), y: decimal(r, 15, 85) }
    eventos.push({ ...base(eq.id, m, jugador_id), tipo: 'pelota_parada', subtipo, resultado, ubicacion })
  }

  for (const eq of Object.values(equipos)) {
    const rival = equipos[eq.rival]
    // ---- Goles ----
    for (const g of goles[eq.id]) {
      const m = { minuto: g.minuto, tiempo: g.tiempo }
      const autor = goleadorDe.get(g) ?? null
      if (g.en_contra) {
        eventos.push({ ...base(eq.id, m, autor ?? deCampo(r, rival, false)), tipo: 'gol_en_contra', origen_ids: [pesado(r, [['centro', 3], ['ataque-organizado', 1]])] })
        continue
      }
      const goleador = autor ?? deCampo(r, eq, true)
      if (g.penal) {
        remate(eq, m, 'gol', { jugador_id: goleador, ubicacion: { x: 88.5, y: 50 }, origen_ids: ['penal'], pierna: r() < 0.7 ? 'derecha' : 'izquierda', jugada: [] })
        continue
      }
      const origen = pesado(r, ORIGENES_GOL)
      const origenes = r() < 0.25 && origen !== 'centro' && origen !== 'pelota-parada' ? [origen, 'centro'] : [origen]
      const deCentro = origenes.includes('centro') || origen === 'pelota-parada'
      const lugar = deCentro ? { x: decimal(r, 88, 96), y: decimal(r, 38, 62) } : lugarRemate(r)
      const asistente = origen === 'pelota-parada' || r() < 0.7 ? deCampo(r, eq, true, [goleador]) : null
      const desde: Punto = deCentro
        ? r() < 0.5
          ? { x: decimal(r, 82, 97), y: decimal(r, 3, 15) }
          : { x: decimal(r, 82, 97), y: decimal(r, 85, 97) }
        : { x: decimal(r, 55, 80), y: decimal(r, 15, 85) }
      const jugada = [
        { tipo: 'pase' as const, desde, hasta: lugar, jugador_id: asistente },
        { tipo: 'remate' as const, desde: lugar, hasta: { x: 100, y: decimal(r, 46, 54) }, jugador_id: goleador },
      ]
      remate(eq, m, 'gol', {
        jugador_id: goleador,
        ubicacion: lugar,
        jugada,
        origen_ids: origenes,
        asistencia_id: asistente,
        pierna: deCentro && r() < 0.5 ? 'cabeza' : undefined,
      })
      if (origen === 'pelota-parada') pelotaParada(eq, m, r() < 0.7 ? 'corner' : 'falta_lateral', 'gol', asistente)
    }

    // ---- Otros remates: más si hizo más goles y si es local ----
    const extras = entre(r, 5, 10) + goles[eq.id].length + (eq.local ? 1 : 0)
    for (let i = 0; i < extras; i++) {
      const resultado = pesado(r, [['atajada', 33], ['desviada', 22], ['afuera', 45]] as ['atajada' | 'desviada' | 'afuera', number][])
      const m = momento(r)
      remate(eq, m, resultado)
      if (resultado === 'desviada' && r() < 0.6) pelotaParada(eq, m, 'corner', 'nada', deCampo(r, eq, false))
      if (resultado === 'afuera') pelotaParada(rival, m, 'saque_arco', 'nada', rival.golero)
    }

    // ---- Más pelota parada ----
    for (let i = entre(r, 1, 4); i > 0; i--) {
      const m = momento(r)
      const termino = pesado(r, [['nada', 70], ['remate', 30]] as ['nada' | 'remate', number][])
      pelotaParada(eq, m, 'corner', termino, deCampo(r, eq, false))
      if (termino === 'remate') {
        const res = pesado(r, [['atajada', 1], ['afuera', 2]] as ['atajada' | 'afuera', number][])
        remate(eq, m, res, {
          ubicacion: { x: decimal(r, 88, 96), y: decimal(r, 35, 65) },
          pierna: 'cabeza',
          origen_ids: ['pelota-parada'],
        })
        if (res === 'afuera') pelotaParada(rival, m, 'saque_arco', 'nada', rival.golero)
      }
    }
    for (let i = entre(r, 1, 4); i > 0; i--) {
      const sub = pesado(r, [['falta_lateral', 3], ['falta_frontal', 2], ['falta_lejana', 3]] as [SubtipoPelotaParada, number][])
      pelotaParada(eq, momento(r), sub, r() < 0.25 ? 'remate' : 'nada', deCampo(r, eq, true))
    }
    for (let i = entre(r, 12, 22); i > 0; i--) {
      pelotaParada(eq, momento(r), 'lateral', r() < 0.04 ? 'remate' : 'nada', deCampo(r, eq, false))
    }
    for (let i = entre(r, 1, 3); i > 0; i--) pelotaParada(eq, momento(r), 'saque_arco', 'nada', eq.golero)

    // ---- Situaciones claras ----
    for (let i = entre(r, 1, 3) + Math.min(goles[eq.id].length, 2); i > 0; i--) {
      eventos.push({ ...base(eq.id, momento(r), deCampo(r, eq, true)), tipo: 'situacion_clara', origen_ids: [pesado(r, ORIGENES_GOL)] })
    }

    // ---- Tarjetas: un poco más para el que pierde ----
    const pierde = goles[eq.id].length < goles[eq.rival].length
    for (let i = entre(r, 0, 3) + (pierde ? 1 : 0); i > 0; i--) {
      eventos.push({ ...base(eq.id, momento(r, 10, 90), deCampo(r, eq, false)), tipo: 'tarjeta', color: 'amarilla' })
    }
    if (r() < 0.07) eventos.push({ ...base(eq.id, momento(r, 30, 90), deCampo(r, eq, false)), tipo: 'tarjeta', color: 'roja' })

    // ---- Cambios en el segundo tiempo (no sale nadie que haga un gol después) ----
    const salen: Id[] = []
    const cambios = Math.min(entre(r, 3, 5), eq.suplentes.length)
    for (let i = 0; i < cambios; i++) {
      const m = { minuto: entre(r, 55, 87), tiempo: '2T' as const }
      const golesDespues = goles[eq.id]
        .filter((g) => !g.en_contra && g.tiempo === '2T' && g.minuto > m.minuto)
        .map((g) => goleadorDe.get(g) ?? null)
      const sale = deCampo(r, eq, true, [...salen, ...golesDespues])
      if (!sale) break
      salen.push(sale)
      eventos.push({ ...base(eq.id, m, sale), tipo: 'cambio', entra_id: eq.suplentes[i] })
    }
  }

  // ---- Patrones (en algo más de la mitad de los partidos) ----
  const patrones: Patron[] = []
  if (r() < 0.6) {
    for (const pt of PATRONES_AZAR) {
      const patron = { id: nuevoId(), nombre: pt.nombre, color: pt.color }
      patrones.push(patron)
      for (const eq of Object.values(equipos)) {
        for (let i = entre(r, 0, 4); i > 0; i--) {
          eventos.push({
            ...base(eq.id, momento(r), deCampo(r, eq, pt.zona[0] > 50)),
            tipo: 'patron',
            patron_id: patron.id,
            ubicacion: { x: decimal(r, pt.zona[0], pt.zona[1]), y: decimal(r, 8, 92) },
            nota: null,
          })
        }
      }
    }
  }

  return {
    ...p,
    alineaciones: Object.fromEntries(Object.values(equipos).map((e) => [e.id, e.al])),
    eventos: ordenarEventos(eventos),
    patrones,
    datos_azar: true,
  }
}

// ---------- Cargar y borrar ----------

/** Partidos jugados sin nada cargado: los únicos que se llenan (no se pisa nada hecho a mano). */
export const partidosParaAzar = () => todosLosPartidos().filter((p) => esJugado(p) && !p.eventos?.length && !p.alineaciones && !p.datos_azar)
export const partidosConAzar = () => todosLosPartidos().filter((p) => p.datos_azar)

async function guardarDeA(filas: PartidoR[], alAvanzar?: (hechos: number, total: number) => void) {
  for (let i = 0; i < filas.length; i += 10) {
    const tanda = filas.slice(i, i + 10)
    const cambios: Cambio[] = tanda.map((p) => ({ tabla: 'partidos', fila: p as unknown as Fila }))
    await almacen().aplicar(cambios)
    alAvanzar?.(Math.min(i + 10, filas.length), filas.length)
  }
}

export async function cargarDatosAzar(alAvanzar?: (hechos: number, total: number) => void): Promise<number> {
  const lista = partidosParaAzar()
  const nuevos: PartidoR[] = []
  for (const p of lista) nuevos.push(await generarPartido(p))
  await guardarDeA(nuevos, alAvanzar)
  return nuevos.length
}

export async function borrarDatosAzar(alAvanzar?: (hechos: number, total: number) => void): Promise<number> {
  const lista = partidosConAzar().map((p) => {
    const { datos_azar: _, ...resto } = p
    return { ...resto, eventos: [], alineaciones: null, patrones: [] } as PartidoR
  })
  await guardarDeA(lista, alAvanzar)
  return lista.length
}
