/**
 * Partidos: datos del encuentro, alineaciones y eventos registrados después de verlo.
 * Cada partido es un único documento con todo adentro.
 */
import { almacen, nuevoId, type Cambio, type Fila } from '../db/almacen'
import { ErrorUsuario, opcional } from './errores'
import type { Id } from './tipos'

// ============ Tipos ============

export type Tiempo = '1T' | '2T'
/** Punto en la cancha (0–100). x: a lo largo, el equipo que registra ataca hacia la derecha. y: a lo ancho. */
export interface Punto {
  x: number
  y: number
}
export type ResultadoRemate = 'gol' | 'atajada' | 'desviada' | 'afuera'
export type Pierna = 'derecha' | 'izquierda' | 'cabeza' | 'otra'
export type Habilidad = 'habil' | 'inhabil'
/** Un tramo de la jugada dibujada: pase (punteada), conducción (línea llena) o remate (roja). */
export type TipoTramo = 'pase' | 'conduccion' | 'remate'
export interface Tramo {
  tipo: TipoTramo
  desde: Punto
  hasta: Punto
  /** Quién hace el pase, conduce o remata. */
  jugador_id: Id | null
}
export type SubtipoPelotaParada = 'corner' | 'falta_lateral' | 'falta_frontal' | 'falta_lejana' | 'lateral' | 'saque_arco'
export type ResultadoPelotaParada = 'nada' | 'remate' | 'gol'
export type ColorTarjeta = 'amarilla' | 'roja'

interface EventoBase {
  id: Id
  /** Equipo al que se le cuenta el evento (en un gol en contra: el equipo beneficiado). */
  equipo_id: Id
  minuto: number | null
  tiempo: Tiempo
  /** Jugador protagonista (en un cambio: el que sale; en un gol en contra: el rival que la metió). */
  jugador_id: Id | null
}
export interface EventoRemate extends EventoBase {
  tipo: 'remate'
  resultado: ResultadoRemate
  /** Desde dónde remató (de acá sale la zona). */
  ubicacion: Punto | null
  /** La jugada dibujada en la cancha (opcional). */
  jugada: Tramo[]
  pierna: Pierna | null
  habil: Habilidad | null
  /** Orígenes de la jugada (se pueden marcar varios, ej.: Contraataque + Centro). */
  origen_ids: Id[]
  asistencia_id: Id | null
}
export interface EventoGolEnContra extends EventoBase {
  tipo: 'gol_en_contra'
  /** Orígenes de la jugada (se pueden marcar varios, ej.: Contraataque + Centro). */
  origen_ids: Id[]
}
export interface EventoSituacion extends EventoBase {
  tipo: 'situacion_clara'
  /** Orígenes de la jugada (se pueden marcar varios, ej.: Contraataque + Centro). */
  origen_ids: Id[]
}
export interface EventoPelotaParada extends EventoBase {
  tipo: 'pelota_parada'
  subtipo: SubtipoPelotaParada
  resultado: ResultadoPelotaParada
  /** Dónde ocurre (de acá sale la zona). */
  ubicacion: Punto | null
}
export interface EventoTarjeta extends EventoBase {
  tipo: 'tarjeta'
  color: ColorTarjeta
}
export interface EventoCambio extends EventoBase {
  tipo: 'cambio'
  entra_id: Id | null
}
/** Algo que se repite en este partido y se quiere contar (lo crea el entrenador con el «+»). */
export interface Patron {
  id: Id
  nombre: string
  color: string
}
export interface EventoPatron extends EventoBase {
  tipo: 'patron'
  patron_id: Id
  ubicacion: Punto | null
  nota: string | null
}
export type Evento = EventoRemate | EventoGolEnContra | EventoSituacion | EventoPelotaParada | EventoTarjeta | EventoCambio | EventoPatron
export type TipoEvento = Evento['tipo']
type SinId<T> = T extends unknown ? Omit<T, 'id'> : never
export type DatosEvento = SinId<Evento>

export interface Alineacion {
  sistema: string
  /** 11 lugares, en el orden de los puestos del sistema (el primero es el golero). */
  titulares: (Id | null)[]
  suplentes: Id[]
}

export interface PartidoR {
  id: Id
  campeonato_id: Id
  fecha: string | null
  jornada: number | null
  equipo_local_id: Id
  equipo_visitante_id: Id
  goles_local: number | null
  goles_visitante: number | null
  tecnico_local_id: Id | null
  tecnico_visitante_id: Id | null
  estado: 'jugado' | 'pendiente'
  /** true: el resultado sale solo de los goles registrados. false (o sin dato): se carga a mano. */
  marcador_auto?: boolean
  notas: string | null
  alineaciones: Record<Id, Alineacion> | null
  eventos: Evento[]
  /** Patrones propios de este partido. */
  patrones?: Patron[]
  /** Eventos y alineaciones inventados como datos de prueba (se borran desde Configuración). */
  datos_azar?: boolean
  creado_en: string
}

export interface PartidoListado {
  id: Id
  campeonato_id: Id
  campeonato_nombre: string
  temporada_id: Id
  temporada_nombre: string
  fecha: string | null
  jornada: number | null
  equipo_local_id: Id
  equipo_visitante_id: Id
  local_nombre: string
  visitante_nombre: string
  local_color: string | null
  visitante_color: string | null
  goles_local: number | null
  goles_visitante: number | null
  jugado: boolean
  cantidad_eventos: number
}

export interface Partido extends PartidoListado {
  tecnico_local_id: Id | null
  tecnico_visitante_id: Id | null
  tecnico_local_nombre: string | null
  tecnico_visitante_nombre: string | null
  notas: string | null
  marcador_auto: boolean
  alineaciones: Record<Id, Alineacion>
  eventos: Evento[]
  patrones: Patron[]
  datos_azar: boolean
}

export interface JugadorPartido {
  jugador_id: Id
  nombre: string
  apellido: string
  numero: number | null
  pie: 'derecho' | 'izquierdo' | 'ambidiestro' | null
}

// ============ Acceso a datos ============

interface Nombrado {
  id: Id
  nombre: string
  apellido?: string
  color?: string | null
  anio?: number
  pie?: JugadorPartido['pie']
}
interface CampeonatoMin {
  id: Id
  nombre: string
  temporada_id: Id
  equipo_ids: Id[]
}
interface AsignacionMin {
  tecnico_id: Id
  equipo_id: Id
  temporada_id: Id
  fecha_desde: string | null
  fecha_hasta: string | null
}
interface PlantillaMin {
  equipo_id: Id
  temporada_id: Id
  items: { jugador_id: Id; numero: number | null; fecha_baja: string | null }[]
}

const a = () => almacen()
export const todosLosPartidos = () => a().filas<PartidoR>('partidos')
const partidoR = (id: Id) => a().fila<PartidoR>('partidos', id)
const campeonato = (id: Id) => a().fila<CampeonatoMin>('campeonatos', id)
const equipo = (id: Id) => a().fila<Nombrado>('equipos', id)
const comparar = (x: string, y: string) => x.localeCompare(y, 'es', { sensitivity: 'base' })

function nombrePersona(tabla: 'tecnicos' | 'jugadores', id: Id | null | undefined): string | null {
  const p = a().fila<Nombrado>(tabla, id)
  return p ? `${p.nombre} ${p.apellido ?? ''}`.trim() : null
}

export function nombreJugadorCorto(id: Id | null | undefined): string {
  const p = a().fila<Nombrado>('jugadores', id)
  return p ? `${p.nombre.charAt(0)}. ${p.apellido ?? ''}`.trim() : '—'
}

/** Todos los jugadores que aparecen en un partido (alineaciones y eventos). */
export function jugadoresEnPartido(p: PartidoR): Id[] {
  const ids = new Set<Id>()
  for (const al of Object.values(p.alineaciones ?? {})) {
    al.titulares.forEach((j) => j && ids.add(j))
    al.suplentes.forEach((j) => ids.add(j))
  }
  for (const e of p.eventos ?? []) {
    if (e.jugador_id) ids.add(e.jugador_id)
    if (e.tipo === 'remate' && e.asistencia_id) ids.add(e.asistencia_id)
    if (e.tipo === 'remate') for (const t of e.jugada ?? []) if (t.jugador_id) ids.add(t.jugador_id)
    if (e.tipo === 'cambio' && e.entra_id) ids.add(e.entra_id)
  }
  return [...ids]
}

export const esJugado = (p: PartidoR) => p.goles_local !== null && p.goles_visitante !== null && p.goles_local !== undefined

export function aListado(p: PartidoR): PartidoListado {
  const c = campeonato(p.campeonato_id)
  const t = a().fila<Nombrado>('temporadas', c?.temporada_id)
  const l = equipo(p.equipo_local_id)
  const v = equipo(p.equipo_visitante_id)
  return {
    id: p.id,
    campeonato_id: p.campeonato_id,
    campeonato_nombre: c?.nombre ?? '?',
    temporada_id: c?.temporada_id ?? '',
    temporada_nombre: t?.nombre ?? '?',
    fecha: p.fecha ?? null,
    jornada: p.jornada ?? null,
    equipo_local_id: p.equipo_local_id,
    equipo_visitante_id: p.equipo_visitante_id,
    local_nombre: l?.nombre ?? '?',
    visitante_nombre: v?.nombre ?? '?',
    local_color: l?.color ?? null,
    visitante_color: v?.color ?? null,
    goles_local: p.goles_local ?? null,
    goles_visitante: p.goles_visitante ?? null,
    jugado: esJugado(p),
    cantidad_eventos: p.eventos?.length ?? 0,
  }
}

/** Orden: más recientes primero (por fecha y, si no hay, por jornada). */
export function ordenPartidos(x: PartidoR, y: PartidoR): number {
  return (y.fecha ?? '').localeCompare(x.fecha ?? '') || (y.jornada ?? 0) - (x.jornada ?? 0)
}

// ============ Consultas ============

export interface FiltroPartidos {
  temporada_id?: Id
  campeonato_id?: Id
  equipo_id?: Id
}

export async function listarPartidos(f: FiltroPartidos = {}): Promise<PartidoListado[]> {
  return todosLosPartidos()
    .filter((p) => !f.campeonato_id || p.campeonato_id === f.campeonato_id)
    .filter((p) => !f.temporada_id || campeonato(p.campeonato_id)?.temporada_id === f.temporada_id)
    .filter((p) => !f.equipo_id || p.equipo_local_id === f.equipo_id || p.equipo_visitante_id === f.equipo_id)
    .sort(ordenPartidos)
    .map(aListado)
}

export async function obtenerPartido(id: Id): Promise<Partido | null> {
  const p = partidoR(id)
  if (!p) return null
  return {
    ...aListado(p),
    tecnico_local_id: p.tecnico_local_id ?? null,
    tecnico_visitante_id: p.tecnico_visitante_id ?? null,
    tecnico_local_nombre: nombrePersona('tecnicos', p.tecnico_local_id),
    tecnico_visitante_nombre: nombrePersona('tecnicos', p.tecnico_visitante_id),
    notas: p.notas ?? null,
    marcador_auto: !!p.marcador_auto,
    alineaciones: structuredClone(p.alineaciones ?? {}),
    eventos: ordenarEventos(structuredClone(p.eventos ?? [])),
    patrones: structuredClone(p.patrones ?? []),
    datos_azar: !!p.datos_azar,
  }
}

const valorTiempo = (e: Pick<Evento, 'tiempo' | 'minuto'>) => (e.tiempo === '2T' ? 1000 : 0) + (e.minuto ?? 999)
export function ordenarEventos<T extends Pick<Evento, 'tiempo' | 'minuto'>>(es: T[]): T[] {
  return es.sort((x, y) => valorTiempo(x) - valorTiempo(y))
}

/** Técnico que dirigía al equipo en esa fecha, según lo cargado en el equipo. */
export function tecnicoSugerido(equipoId: Id, campeonatoId: Id, fecha: string | null): Id | null {
  const c = campeonato(campeonatoId)
  if (!c || !equipoId) return null
  const asig = a()
    .filas<AsignacionMin>('asignaciones')
    .filter((x) => x.equipo_id === equipoId && x.temporada_id === c.temporada_id)
  if (asig.length === 1) return asig[0].tecnico_id
  if (!fecha) return null
  const vigentes = asig
    .filter((x) => (!x.fecha_desde || x.fecha_desde <= fecha) && (!x.fecha_hasta || x.fecha_hasta >= fecha))
    .sort((x, y) => (y.fecha_desde ?? '').localeCompare(x.fecha_desde ?? ''))
  return vigentes[0]?.tecnico_id ?? null
}

/** Jugadores que se pueden elegir para un equipo en un partido: su plantilla de esa temporada. */
export async function jugadoresParaPartido(partidoId: Id, equipoId: Id): Promise<JugadorPartido[]> {
  const p = partidoR(partidoId)
  const c = p && campeonato(p.campeonato_id)
  if (!p || !c) return []
  const plantilla = a().fila<PlantillaMin>('plantillas', `${equipoId}__${c.temporada_id}`)
  const numeros = new Map<Id, number | null>()
  for (const it of plantilla?.items ?? []) {
    if (!it.fecha_baja || !p.fecha || it.fecha_baja >= p.fecha) numeros.set(it.jugador_id, it.numero)
  }
  // Los que ya están cargados en el partido para este equipo siempre aparecen.
  const al = p.alineaciones?.[equipoId]
  for (const j of [...(al?.titulares ?? []), ...(al?.suplentes ?? [])]) if (j && !numeros.has(j)) numeros.set(j, null)
  for (const e of p.eventos ?? []) {
    const propio = e.tipo === 'gol_en_contra' ? e.equipo_id !== equipoId : e.equipo_id === equipoId
    if (!propio) continue
    const enJugada = e.tipo === 'remate' ? (e.jugada ?? []).map((t) => t.jugador_id) : []
    for (const j of [e.jugador_id, e.tipo === 'remate' ? e.asistencia_id : null, e.tipo === 'cambio' ? e.entra_id : null, ...enJugada]) {
      if (j && !numeros.has(j)) numeros.set(j, null)
    }
  }
  return [...numeros.entries()]
    .map(([jugador_id, numero]) => {
      const j = a().fila<Nombrado>('jugadores', jugador_id)
      return {
        jugador_id,
        numero,
        nombre: j?.nombre ?? '?',
        apellido: j?.apellido ?? '',
        pie: j?.pie ?? null,
      }
    })
    .sort((x, y) => (x.numero ?? 999) - (y.numero ?? 999) || comparar(x.apellido, y.apellido))
}

/** Goles que surgen de los eventos registrados (remates que fueron gol + goles en contra). */
export function golesSegunEventos(p: Pick<PartidoR, 'equipo_local_id' | 'equipo_visitante_id' | 'eventos'>) {
  const goles = (eq: Id) =>
    (p.eventos ?? []).filter((e) => e.equipo_id === eq && ((e.tipo === 'remate' && e.resultado === 'gol') || e.tipo === 'gol_en_contra'))
      .length
  return {
    local: goles(p.equipo_local_id),
    visitante: goles(p.equipo_visitante_id),
  }
}

/** Aviso si los goles registrados como eventos no coinciden con el resultado cargado. */
export function avisoConsistencia(p: Partido): string | null {
  if (p.marcador_auto || !p.jugado || !p.eventos.length) return null
  const g = golesSegunEventos(p)
  if (g.local === p.goles_local && g.visitante === p.goles_visitante) return null
  return `El resultado es ${p.goles_local}-${p.goles_visitante}, pero los goles registrados suman ${g.local}-${g.visitante}.`
}

// ============ Crear y editar partidos ============

export interface DatosPartido {
  campeonato_id: Id
  fecha?: string | null
  jornada?: number | string | null
  equipo_local_id: Id
  equipo_visitante_id: Id
  goles_local?: number | string | null
  goles_visitante?: number | string | null
  tecnico_local_id?: Id | null
  tecnico_visitante_id?: Id | null
  notas?: string | null
  /** true: el resultado se calcula con los goles registrados (los goles de arriba se ignoran). */
  marcador_auto?: boolean
}

function entero(v: number | string | null | undefined, max: number, mensaje: string): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  if (!Number.isInteger(n) || n < 0 || n > max) throw new ErrorUsuario(mensaje)
  return n
}

function validarPartido(d: DatosPartido) {
  const c = campeonato(d.campeonato_id)
  if (!c) throw new ErrorUsuario('Elegí un campeonato.')
  if (!d.equipo_local_id || !d.equipo_visitante_id) throw new ErrorUsuario('Elegí los dos equipos.')
  if (d.equipo_local_id === d.equipo_visitante_id) throw new ErrorUsuario('El local y el visitante no pueden ser el mismo equipo.')
  if (!equipo(d.equipo_local_id) || !equipo(d.equipo_visitante_id)) throw new ErrorUsuario('Uno de los equipos no existe.')
  const fecha = opcional(d.fecha)
  if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new ErrorUsuario('La fecha no es válida.')
  const auto = !!d.marcador_auto
  const goles_local = auto ? null : entero(d.goles_local, 50, 'Los goles deben ser un número entre 0 y 50.')
  const goles_visitante = auto ? null : entero(d.goles_visitante, 50, 'Los goles deben ser un número entre 0 y 50.')
  if ((goles_local === null) !== (goles_visitante === null)) {
    throw new ErrorUsuario('Completá los goles de los dos equipos (o dejá los dos vacíos si todavía no se jugó).')
  }
  return {
    campeonato_id: c.id,
    fecha,
    jornada: entero(d.jornada, 99, 'La fecha del campeonato debe ser un número entre 0 y 99.'),
    equipo_local_id: d.equipo_local_id,
    equipo_visitante_id: d.equipo_visitante_id,
    goles_local,
    goles_visitante,
    tecnico_local_id: d.tecnico_local_id || null,
    tecnico_visitante_id: d.tecnico_visitante_id || null,
    estado: goles_local === null ? ('pendiente' as const) : ('jugado' as const),
    marcador_auto: auto,
    notas: opcional(d.notas),
  }
}

/**
 * Con marcador automático, el resultado es la suma de los goles registrados
 * (remates con resultado «Gol» y goles en contra). Sin eventos, el partido figura sin jugar.
 */
function conMarcador(p: PartidoR): PartidoR {
  if (!p.marcador_auto) return p
  const hay = (p.eventos ?? []).length > 0
  const g = golesSegunEventos(p)
  return {
    ...p,
    goles_local: hay ? g.local : null,
    goles_visitante: hay ? g.visitante : null,
    estado: hay ? 'jugado' : 'pendiente',
  }
}

/** Pasar un partido a marcador automático (o volver a cargarlo a mano, conservando el resultado actual). */
export async function cambiarMarcadorAutomatico(id: Id, auto: boolean): Promise<void> {
  const p = partidoR(id)
  if (!p) throw new ErrorUsuario('El partido no existe.')
  await guardarPartido({ ...p, marcador_auto: auto })
}

export async function crearPartido(d: DatosPartido): Promise<Id> {
  const id = nuevoId()
  const fila = conMarcador({
    id,
    ...validarPartido(d),
    alineaciones: null,
    eventos: [],
    creado_en: new Date().toISOString(),
  })
  await a().aplicar([{ tabla: 'partidos', fila: fila as unknown as Fila }])
  return id
}

export async function actualizarPartido(id: Id, d: DatosPartido): Promise<void> {
  const p = partidoR(id)
  if (!p) throw new ErrorUsuario('El partido no existe.')
  const v = validarPartido(d)
  const cambiaEquipos = v.equipo_local_id !== p.equipo_local_id || v.equipo_visitante_id !== p.equipo_visitante_id
  const mismos =
    new Set([v.equipo_local_id, v.equipo_visitante_id]).size === 2 &&
    [v.equipo_local_id, v.equipo_visitante_id].every((e) => e === p.equipo_local_id || e === p.equipo_visitante_id)
  if (cambiaEquipos && !mismos && (p.eventos?.length || Object.keys(p.alineaciones ?? {}).length)) {
    throw new ErrorUsuario('No se pueden cambiar los equipos porque el partido ya tiene alineaciones o eventos cargados.')
  }
  await guardarPartido({ ...p, ...v })
}

export async function eliminarPartido(id: Id): Promise<void> {
  historial.delete(id)
  await a().aplicar([{ tabla: 'partidos', borrar: id }])
}

// ============ Deshacer ============

/** Versiones anteriores de cada partido (solo mientras la app está abierta). */
const historial = new Map<Id, PartidoR[]>()

async function guardarPartido(nuevo: PartidoR) {
  const anterior = partidoR(nuevo.id)
  if (anterior) {
    const pila = historial.get(nuevo.id) ?? []
    pila.push(structuredClone(anterior))
    if (pila.length > 30) pila.shift()
    historial.set(nuevo.id, pila)
  }
  const cambio: Cambio = {
    tabla: 'partidos',
    fila: conMarcador(nuevo) as unknown as Fila,
  }
  await a().aplicar([cambio])
}

export function puedeDeshacer(id: Id): boolean {
  return (historial.get(id)?.length ?? 0) > 0
}

export async function deshacer(id: Id): Promise<void> {
  const anterior = historial.get(id)?.pop()
  if (!anterior) throw new ErrorUsuario('No hay cambios para deshacer.')
  await a().aplicar([{ tabla: 'partidos', fila: anterior as unknown as Fila }])
}

// ============ Alineaciones ============

export async function guardarAlineacion(partidoId: Id, equipoId: Id, al: Alineacion | null): Promise<void> {
  const p = partidoR(partidoId)
  if (!p) throw new ErrorUsuario('El partido no existe.')
  if (equipoId !== p.equipo_local_id && equipoId !== p.equipo_visitante_id) throw new ErrorUsuario('El equipo no juega este partido.')
  const alineaciones = { ...(p.alineaciones ?? {}) }
  if (al) {
    const titulares = al.titulares.slice(0, 11).map((j) => j || null)
    while (titulares.length < 11) titulares.push(null)
    const elegidos = titulares.filter(Boolean) as Id[]
    if (new Set(elegidos).size !== elegidos.length) throw new ErrorUsuario('Un jugador está repetido entre los titulares.')
    const suplentes = [...new Set(al.suplentes)].filter((j) => !elegidos.includes(j))
    alineaciones[equipoId] = { sistema: al.sistema, titulares, suplentes }
  } else {
    delete alineaciones[equipoId]
  }
  await guardarPartido({ ...p, alineaciones })
}

// ============ Eventos ============

/** Orígenes de un evento (incluye los guardados con la versión anterior, que tenían uno solo). */
export function origenesDe(e: Evento | DatosEvento): Id[] {
  if (!('origen_ids' in e) && !('origen_id' in e)) return []
  const viejo = (e as { origen_id?: Id | null }).origen_id
  const ids = ('origen_ids' in e ? e.origen_ids : null) ?? []
  return [...new Set([...ids, ...(viejo ? [viejo] : [])])].filter(Boolean)
}

function limpiarOrigenes<T extends DatosEvento>(base: T): Id[] {
  const ids = origenesDe(base)
  delete (base as { origen_id?: unknown }).origen_id
  return ids
}

function validarEvento(p: PartidoR, d: DatosEvento): DatosEvento {
  if (d.equipo_id !== p.equipo_local_id && d.equipo_id !== p.equipo_visitante_id) throw new ErrorUsuario('Elegí el equipo.')
  const minuto = entero(d.minuto, 130, 'El minuto debe ser un número entre 0 y 130.')
  if (d.tiempo !== '1T' && d.tiempo !== '2T') throw new ErrorUsuario('Elegí el tiempo (1T o 2T).')
  const base = { ...d, minuto, jugador_id: d.jugador_id || null }
  switch (base.tipo) {
    case 'remate': {
      if (!['gol', 'atajada', 'desviada', 'afuera'].includes(base.resultado)) throw new ErrorUsuario('Elegí el resultado del remate.')
      if (base.asistencia_id && base.asistencia_id === base.jugador_id) {
        throw new ErrorUsuario('El que asiste no puede ser el mismo que remata.')
      }
      const jugada = (base.jugada ?? []).map((t) => ({
        ...t,
        jugador_id: t.jugador_id || null,
      }))
      // El lugar del remate es donde empieza la línea roja (si se dibujó).
      const tramoRemate = jugada.find((t) => t.tipo === 'remate')
      const { recuperacion: _r, inicio: _i, ...resto } = base as typeof base & { recuperacion?: unknown; inicio?: unknown }
      return {
        ...resto,
        jugada,
        ubicacion: tramoRemate?.desde ?? base.ubicacion ?? null,
        pierna: base.pierna || null,
        habil: base.pierna === 'derecha' || base.pierna === 'izquierda' ? base.habil || null : null,
        origen_ids: limpiarOrigenes(base),
        asistencia_id: base.resultado === 'gol' ? base.asistencia_id || null : null,
      }
    }
    case 'gol_en_contra':
    case 'situacion_clara':
      return { ...base, origen_ids: limpiarOrigenes(base) }
    case 'pelota_parada':
      if (!base.subtipo) throw new ErrorUsuario('Elegí el tipo de pelota parada.')
      if (!['nada', 'remate', 'gol'].includes(base.resultado)) throw new ErrorUsuario('Elegí cómo terminó la jugada.')
      return { ...base, ubicacion: base.ubicacion ?? null }
    case 'tarjeta':
      if (!base.jugador_id) throw new ErrorUsuario('Elegí el jugador.')
      return base
    case 'cambio':
      if (!base.jugador_id || !base.entra_id) throw new ErrorUsuario('Elegí quién sale y quién entra.')
      if (base.jugador_id === base.entra_id) throw new ErrorUsuario('El que sale y el que entra no pueden ser el mismo.')
      return base
    case 'patron':
      if (!(p.patrones ?? []).some((x) => x.id === base.patron_id)) throw new ErrorUsuario('Ese patrón ya no existe en este partido.')
      return {
        ...base,
        ubicacion: base.ubicacion ?? null,
        nota: opcional(base.nota),
      }
    default:
      throw new ErrorUsuario('Tipo de evento desconocido.')
  }
}

export async function agregarEvento(partidoId: Id, d: DatosEvento): Promise<Id> {
  const p = partidoR(partidoId)
  if (!p) throw new ErrorUsuario('El partido no existe.')
  const id = nuevoId()
  const ev = { ...validarEvento(p, d), id } as Evento
  await guardarPartido({ ...p, eventos: [...(p.eventos ?? []), ev] })
  return id
}

export async function actualizarEvento(partidoId: Id, eventoId: Id, d: DatosEvento): Promise<void> {
  const p = partidoR(partidoId)
  if (!p) throw new ErrorUsuario('El partido no existe.')
  if (!p.eventos?.some((e) => e.id === eventoId)) throw new ErrorUsuario('El evento no existe.')
  const ev = { ...validarEvento(p, d), id: eventoId } as Evento
  await guardarPartido({
    ...p,
    eventos: p.eventos.map((e) => (e.id === eventoId ? ev : e)),
  })
}

export async function eliminarEvento(partidoId: Id, eventoId: Id): Promise<void> {
  const p = partidoR(partidoId)
  if (!p) throw new ErrorUsuario('El partido no existe.')
  await guardarPartido({
    ...p,
    eventos: (p.eventos ?? []).filter((e) => e.id !== eventoId),
  })
}

// ============ Textos ============

export const NOMBRE_TIPO_EVENTO: Record<TipoEvento, string> = {
  remate: 'Remate',
  gol_en_contra: 'Gol en contra',
  situacion_clara: 'Situación clara',
  pelota_parada: 'Pelota parada',
  tarjeta: 'Tarjeta',
  cambio: 'Cambio',
  patron: 'Patrón',
}

// ============ Patrones del partido ============

const COLORES_PATRON = ['#7c3aed', '#db2777', '#0891b2', '#ea580c', '#65a30d', '#2563eb', '#c026d3', '#0d9488', '#b45309', '#4f46e5']

function validarNombrePatron(p: PartidoR, nombre: string, id?: Id): string {
  const n = nombre.trim()
  if (!n) throw new ErrorUsuario('Escribí un nombre para el patrón.')
  if (n.length > 40) throw new ErrorUsuario('El nombre es muy largo (máximo 40 letras).')
  if ((p.patrones ?? []).some((x) => x.id !== id && x.nombre.toLowerCase() === n.toLowerCase())) {
    throw new ErrorUsuario('Ya hay un patrón con ese nombre en este partido.')
  }
  return n
}

function colorLibre(patrones: Patron[], preferido?: string): string {
  const usados = new Set(patrones.map((x) => x.color))
  if (preferido && !usados.has(preferido)) return preferido
  return COLORES_PATRON.find((c) => !usados.has(c)) ?? COLORES_PATRON[patrones.length % COLORES_PATRON.length]
}

/** Si el nombre ya se usó en otro partido, se mantiene el mismo color. */
function colorHabitual(nombre: string): string | undefined {
  const n = nombre.trim().toLowerCase()
  for (const p of todosLosPartidos()) {
    const pt = (p.patrones ?? []).find((x) => x.nombre.trim().toLowerCase() === n)
    if (pt) return pt.color
  }
  return undefined
}

export async function agregarPatron(partidoId: Id, nombre: string): Promise<Id> {
  const p = partidoR(partidoId)
  if (!p) throw new ErrorUsuario('El partido no existe.')
  const patrones = p.patrones ?? []
  const n = validarNombrePatron(p, nombre)
  const id = nuevoId()
  await guardarPartido({
    ...p,
    patrones: [...patrones, { id, nombre: n, color: colorLibre(patrones, colorHabitual(n)) }],
  })
  return id
}

export interface PatronHabitual {
  nombre: string
  color: string
  /** En cuántos partidos se usó. */
  partidos: number
}

/** Patrones usados en otros partidos (los más usados primero), que todavía no están en este. */
export function patronesHabituales(partidoId: Id): PatronHabitual[] {
  const p = partidoR(partidoId)
  const ya = new Set((p?.patrones ?? []).map((x) => x.nombre.trim().toLowerCase()))
  const m = new Map<string, PatronHabitual>()
  for (const otro of todosLosPartidos()) {
    if (otro.id === partidoId) continue
    for (const pt of otro.patrones ?? []) {
      const clave = pt.nombre.trim().toLowerCase()
      if (ya.has(clave)) continue
      const h = m.get(clave) ?? {
        nombre: pt.nombre.trim(),
        color: pt.color,
        partidos: 0,
      }
      h.partidos++
      m.set(clave, h)
    }
  }
  return [...m.values()].sort((x, y) => y.partidos - x.partidos || x.nombre.localeCompare(y.nombre, 'es'))
}

/** Agrega de una vez varios patrones (por ejemplo, los habituales). */
export async function agregarPatrones(partidoId: Id, nombres: string[]): Promise<void> {
  const p = partidoR(partidoId)
  if (!p) throw new ErrorUsuario('El partido no existe.')
  const patrones = [...(p.patrones ?? [])]
  for (const nombre of nombres) {
    const n = validarNombrePatron({ ...p, patrones }, nombre)
    patrones.push({
      id: nuevoId(),
      nombre: n,
      color: colorLibre(patrones, colorHabitual(n)),
    })
  }
  await guardarPartido({ ...p, patrones })
}

export async function renombrarPatron(partidoId: Id, patronId: Id, nombre: string): Promise<void> {
  const p = partidoR(partidoId)
  if (!p) throw new ErrorUsuario('El partido no existe.')
  const n = validarNombrePatron(p, nombre, patronId)
  await guardarPartido({
    ...p,
    patrones: (p.patrones ?? []).map((x) => (x.id === patronId ? { ...x, nombre: n } : x)),
  })
}

/** Borra el patrón y las veces que se anotó. */
export async function eliminarPatron(partidoId: Id, patronId: Id): Promise<void> {
  const p = partidoR(partidoId)
  if (!p) throw new ErrorUsuario('El partido no existe.')
  await guardarPartido({
    ...p,
    patrones: (p.patrones ?? []).filter((x) => x.id !== patronId),
    eventos: (p.eventos ?? []).filter((e) => !(e.tipo === 'patron' && e.patron_id === patronId)),
  })
}
export const NOMBRE_RESULTADO_REMATE: Record<ResultadoRemate, string> = {
  gol: 'Gol',
  atajada: 'Atajada',
  desviada: 'Desviada',
  afuera: 'Afuera',
}
export const NOMBRE_PIERNA: Record<Pierna, string> = {
  derecha: 'Derecha',
  izquierda: 'Izquierda',
  cabeza: 'Cabeza',
  otra: 'Otra',
}
export const NOMBRE_HABIL: Record<Habilidad, string> = {
  habil: 'Pierna hábil',
  inhabil: 'Pierna inhábil',
}

/** Hábil o inhábil según el pie del jugador (si está cargado en su ficha). */
export function habilidadSegunPie(pie: JugadorPartido['pie'], pierna: Pierna | null): Habilidad | null {
  if (!pie || (pierna !== 'derecha' && pierna !== 'izquierda')) return null
  if (pie === 'ambidiestro') return 'habil'
  return (pie === 'derecho') === (pierna === 'derecha') ? 'habil' : 'inhabil'
}
export const NOMBRE_PELOTA_PARADA: Record<SubtipoPelotaParada, string> = {
  corner: 'Corner',
  falta_lateral: 'Falta lateral',
  falta_frontal: 'Falta frontal',
  falta_lejana: 'Falta lejana',
  lateral: 'Lateral',
  saque_arco: 'Saque de arco',
}
export const NOMBRE_RESULTADO_PP: Record<ResultadoPelotaParada, string> = {
  nada: 'No pasó nada',
  remate: 'Terminó en remate',
  gol: 'Terminó en gol',
}
