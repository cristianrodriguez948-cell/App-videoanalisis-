import { almacen, nuevoId, type Cambio, type Fila } from '../db/almacen'
import { normalizar } from '../lib/futbol'
import { ErrorUsuario, opcional, requerido } from './errores'
import type {
  AsignacionTecnico,
  Campeonato,
  Equipo,
  HistorialPlantilla,
  Id,
  ItemPlantilla,
  Jugador,
  JugadorListado,
  OrigenJugada,
  Pie,
  Temporada,
  Tecnico,
  TipoCampeonato,
} from './tipos'

// ============ Registros guardados ============

interface TemporadaR extends Temporada {
  creado_en: string
}
interface CampeonatoR {
  id: Id
  temporada_id: Id
  nombre: string
  tipo: TipoCampeonato
  archivado: boolean
  equipo_ids: Id[]
  creado_en: string
}
interface EquipoR extends Equipo {
  creado_en: string
}
interface JugadorR extends Jugador {
  creado_en: string
}
interface ItemR {
  id: Id
  jugador_id: Id
  numero: number | null
  posicion: string | null
  fecha_alta: string | null
  fecha_baja: string | null
  creado_en: string
}
/** Una plantilla = un equipo en una temporada (un solo documento con todos sus jugadores). */
interface PlantillaR {
  id: Id
  equipo_id: Id
  temporada_id: Id
  items: ItemR[]
}
interface TecnicoR extends Tecnico {
  creado_en: string
}
interface AsignacionR {
  id: Id
  tecnico_id: Id
  equipo_id: Id
  temporada_id: Id
  fecha_desde: string | null
  fecha_hasta: string | null
}
/** La Etapa 2 completa el partido; acá solo se usan sus referencias. */
interface PartidoR {
  id: Id
  campeonato_id: Id
  equipo_local_id: Id
  equipo_visitante_id: Id
  tecnico_local_id?: Id | null
  tecnico_visitante_id?: Id | null
  jugador_ids?: Id[]
}

// ============ utilidades ============

const a = () => almacen()
const ahora = () => new Date().toISOString()
const comparar = (x: string, y: string) => x.localeCompare(y, 'es', { sensitivity: 'base' })
const igualTexto = (x: string, y: string) => normalizar(x.trim()) === normalizar(y.trim())

function guardar(tabla: Cambio['tabla'], fila: object): Cambio {
  return { tabla, fila: fila as Fila }
}
function borrar(tabla: Cambio['tabla'], id: Id): Cambio {
  return { tabla, borrar: id }
}
const aplicar = (cambios: Cambio[]) => a().aplicar(cambios)

function numeroCamiseta(n: number | string | null | undefined): number | null {
  if (n === null || n === undefined || n === '') return null
  const v = Number(n)
  if (!Number.isInteger(v) || v < 0 || v > 99) throw new ErrorUsuario('El número de camiseta debe estar entre 0 y 99.')
  return v
}

function fecha(valor: string | null | undefined): string | null {
  const v = opcional(valor)
  if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new ErrorUsuario('La fecha no es válida.')
  return v
}

const temporadas = () => a().filas<TemporadaR>('temporadas')
const campeonatos = () => a().filas<CampeonatoR>('campeonatos')
const equipos = () => a().filas<EquipoR>('equipos')
const jugadores = () => a().filas<JugadorR>('jugadores')
const plantillas = () => a().filas<PlantillaR>('plantillas')
const tecnicos = () => a().filas<TecnicoR>('tecnicos')
const asignaciones = () => a().filas<AsignacionR>('asignaciones')
const partidos = () => a().filas<PartidoR>('partidos')

const anioTemporada = (id: Id) => a().fila<TemporadaR>('temporadas', id)?.anio ?? 0
const nombreTemporada = (id: Id) => a().fila<TemporadaR>('temporadas', id)?.nombre ?? '?'
const nombreEquipo = (id: Id) => a().fila<EquipoR>('equipos', id)?.nombre ?? '?'
const idPlantilla = (equipoId: Id, temporadaId: Id) => `${equipoId}__${temporadaId}`

const SIN_BORRAR = 'No se puede eliminar porque tiene datos asociados. Podés archivarlo para ocultarlo sin perder información.'

// ============ resumen ============

export interface Resumen {
  temporadas: number
  campeonatos: number
  equipos: number
  jugadores: number
  tecnicos: number
  partidos: number
}

export async function obtenerResumen(): Promise<Resumen> {
  const activos = (xs: { archivado: boolean }[]) => xs.filter((x) => !x.archivado).length
  return {
    temporadas: activos(temporadas()),
    campeonatos: activos(campeonatos()),
    equipos: activos(equipos()),
    jugadores: activos(jugadores()),
    tecnicos: activos(tecnicos()),
    partidos: partidos().length,
  }
}

// ============ temporadas ============

const aTemporada = ({ id, nombre, anio, archivado }: TemporadaR): Temporada => ({ id, nombre, anio, archivado })

export async function listarTemporadas(): Promise<Temporada[]> {
  return temporadas()
    .sort((x, y) => y.anio - x.anio || comparar(y.nombre, x.nombre))
    .map(aTemporada)
}

export interface DatosTemporada {
  nombre: string
  anio: number
}

function validarTemporada(d: DatosTemporada, id?: Id): [string, number] {
  const anio = Number(d.anio)
  if (!Number.isInteger(anio) || anio < 1900 || anio > 2200) throw new ErrorUsuario('El año no es válido.')
  const nombre = opcional(d.nombre) ?? String(anio)
  if (temporadas().some((t) => t.id !== id && igualTexto(t.nombre, nombre))) {
    throw new ErrorUsuario('Ya existe una temporada con ese nombre.')
  }
  return [nombre, anio]
}

export async function crearTemporada(d: DatosTemporada): Promise<Id> {
  const [nombre, anio] = validarTemporada(d)
  const id = nuevoId()
  await aplicar([guardar('temporadas', { id, nombre, anio, archivado: false, creado_en: ahora() })])
  return id
}

export async function actualizarTemporada(id: Id, d: DatosTemporada): Promise<void> {
  const t = a().fila<TemporadaR>('temporadas', id)
  if (!t) throw new ErrorUsuario('La temporada no existe.')
  const [nombre, anio] = validarTemporada(d, id)
  await aplicar([guardar('temporadas', { ...t, nombre, anio })])
}

export async function archivarTemporada(id: Id, archivado: boolean): Promise<void> {
  const t = a().fila<TemporadaR>('temporadas', id)
  if (t) await aplicar([guardar('temporadas', { ...t, archivado })])
}

export async function eliminarTemporada(id: Id): Promise<void> {
  const usada =
    campeonatos().some((c) => c.temporada_id === id) ||
    plantillas().some((p) => p.temporada_id === id && p.items.length > 0) ||
    asignaciones().some((x) => x.temporada_id === id)
  if (usada) throw new ErrorUsuario(SIN_BORRAR)
  const vacias = plantillas().filter((p) => p.temporada_id === id)
  await aplicar([...vacias.map((p) => borrar('plantillas', p.id)), borrar('temporadas', id)])
}

// ============ equipos ============

const aEquipo = ({ id, nombre, nombre_corto, color, archivado }: EquipoR): Equipo => ({
  id,
  nombre,
  nombre_corto: nombre_corto ?? null,
  color: color ?? null,
  archivado,
})

export async function listarEquipos(): Promise<Equipo[]> {
  return equipos()
    .sort((x, y) => comparar(x.nombre, y.nombre))
    .map(aEquipo)
}

export async function obtenerEquipo(id: Id): Promise<Equipo | null> {
  const e = a().fila<EquipoR>('equipos', id)
  return e ? aEquipo(e) : null
}

export interface DatosEquipo {
  nombre: string
  nombre_corto?: string | null
  color?: string | null
}

const COLORES_EQUIPO = ['#17633b', '#1d4ed8', '#b91c1c', '#0f172a', '#7c3aed', '#ca8a04', '#0891b2', '#c2410c', '#be185d']

function validarEquipo(d: DatosEquipo, id?: Id) {
  const nombre = requerido(d.nombre, 'El nombre')
  if (equipos().some((e) => e.id !== id && igualTexto(e.nombre, nombre))) throw new ErrorUsuario('Ya existe un equipo con ese nombre.')
  return nombre
}

export async function crearEquipo(d: DatosEquipo): Promise<Id> {
  const nombre = validarEquipo(d)
  // Sin color elegido: uno de la paleta, para distinguir equipos en gráficos.
  const color = opcional(d.color) ?? COLORES_EQUIPO[[...nombre].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORES_EQUIPO.length]
  const id = nuevoId()
  await aplicar([
    guardar('equipos', { id, nombre, nombre_corto: opcional(d.nombre_corto), color, archivado: false, creado_en: ahora() }),
  ])
  return id
}

export async function actualizarEquipo(id: Id, d: DatosEquipo): Promise<void> {
  const e = a().fila<EquipoR>('equipos', id)
  if (!e) throw new ErrorUsuario('El equipo no existe.')
  const nombre = validarEquipo(d, id)
  await aplicar([guardar('equipos', { ...e, nombre, nombre_corto: opcional(d.nombre_corto), color: opcional(d.color) })])
}

export async function archivarEquipo(id: Id, archivado: boolean): Promise<void> {
  const e = a().fila<EquipoR>('equipos', id)
  if (e) await aplicar([guardar('equipos', { ...e, archivado })])
}

/** Elimina el equipo con sus plantillas y técnicos asignados. Si jugó partidos, no se puede. */
export async function eliminarEquipo(id: Id): Promise<void> {
  if (partidos().some((p) => p.equipo_local_id === id || p.equipo_visitante_id === id)) throw new ErrorUsuario(SIN_BORRAR)
  await aplicar([
    ...plantillas()
      .filter((p) => p.equipo_id === id)
      .map((p) => borrar('plantillas', p.id)),
    ...asignaciones()
      .filter((x) => x.equipo_id === id)
      .map((x) => borrar('asignaciones', x.id)),
    ...campeonatos()
      .filter((c) => c.equipo_ids.includes(id))
      .map((c) => guardar('campeonatos', { ...c, equipo_ids: c.equipo_ids.filter((e) => e !== id) })),
    borrar('equipos', id),
  ])
}

// ============ campeonatos ============

function aCampeonato(c: CampeonatoR): Campeonato {
  const nombres = c.equipo_ids.map(nombreEquipo).sort(comparar)
  return {
    id: c.id,
    temporada_id: c.temporada_id,
    temporada_nombre: nombreTemporada(c.temporada_id),
    nombre: c.nombre,
    tipo: c.tipo,
    archivado: c.archivado,
    cantidad_equipos: c.equipo_ids.length,
    equipos_nombres: nombres.length ? nombres.join(', ') : null,
  }
}

const ordenCampeonatos = (x: CampeonatoR, y: CampeonatoR) =>
  anioTemporada(y.temporada_id) - anioTemporada(x.temporada_id) || comparar(x.nombre, y.nombre)

export async function listarCampeonatos(temporadaId?: Id | null): Promise<Campeonato[]> {
  return campeonatos()
    .filter((c) => !temporadaId || c.temporada_id === temporadaId)
    .sort(ordenCampeonatos)
    .map(aCampeonato)
}

export async function campeonatosDeEquipo(equipoId: Id): Promise<Campeonato[]> {
  return campeonatos()
    .filter((c) => c.equipo_ids.includes(equipoId))
    .sort(ordenCampeonatos)
    .map(aCampeonato)
}

export async function obtenerCampeonato(id: Id): Promise<(Campeonato & { equipo_ids: Id[] }) | null> {
  const c = a().fila<CampeonatoR>('campeonatos', id)
  return c ? { ...aCampeonato(c), equipo_ids: [...c.equipo_ids] } : null
}

export async function equiposDeCampeonato(id: Id): Promise<Equipo[]> {
  const c = a().fila<CampeonatoR>('campeonatos', id)
  return (c?.equipo_ids ?? [])
    .map((e) => a().fila<EquipoR>('equipos', e))
    .filter((e): e is EquipoR => !!e)
    .sort((x, y) => comparar(x.nombre, y.nombre))
    .map(aEquipo)
}

export interface DatosCampeonato {
  temporada_id: Id
  nombre: string
  tipo: TipoCampeonato
  equipo_ids: Id[]
}

function validarCampeonato(d: DatosCampeonato, id?: Id) {
  if (!d.temporada_id || !a().fila('temporadas', d.temporada_id)) throw new ErrorUsuario('Elegí una temporada.')
  const nombre = requerido(d.nombre, 'El nombre')
  if (campeonatos().some((c) => c.id !== id && c.temporada_id === d.temporada_id && igualTexto(c.nombre, nombre))) {
    throw new ErrorUsuario('Ya existe un campeonato con ese nombre en esa temporada.')
  }
  const equipoIds = [...new Set(d.equipo_ids)].filter((e) => a().fila('equipos', e))
  if (id) {
    const quitados = partidos()
      .filter((p) => p.campeonato_id === id)
      .flatMap((p) => [p.equipo_local_id, p.equipo_visitante_id])
      .filter((e) => !equipoIds.includes(e))
    if (quitados.length) {
      throw new ErrorUsuario(
        `No se puede quitar a ${[...new Set(quitados)].map(nombreEquipo).join(', ')}: tiene partidos en este campeonato.`,
      )
    }
  }
  return { nombre, equipoIds }
}

export async function crearCampeonato(d: DatosCampeonato): Promise<Id> {
  const { nombre, equipoIds } = validarCampeonato(d)
  const id = nuevoId()
  await aplicar([
    guardar('campeonatos', {
      id,
      temporada_id: d.temporada_id,
      nombre,
      tipo: d.tipo,
      archivado: false,
      equipo_ids: equipoIds,
      creado_en: ahora(),
    }),
  ])
  return id
}

export async function actualizarCampeonato(id: Id, d: DatosCampeonato): Promise<void> {
  const c = a().fila<CampeonatoR>('campeonatos', id)
  if (!c) throw new ErrorUsuario('El campeonato no existe.')
  const { nombre, equipoIds } = validarCampeonato(d, id)
  await aplicar([guardar('campeonatos', { ...c, temporada_id: d.temporada_id, nombre, tipo: d.tipo, equipo_ids: equipoIds })])
}

export async function archivarCampeonato(id: Id, archivado: boolean): Promise<void> {
  const c = a().fila<CampeonatoR>('campeonatos', id)
  if (c) await aplicar([guardar('campeonatos', { ...c, archivado })])
}

export async function eliminarCampeonato(id: Id): Promise<void> {
  if (partidos().some((p) => p.campeonato_id === id)) throw new ErrorUsuario(SIN_BORRAR)
  await aplicar([borrar('campeonatos', id)])
}

// ============ jugadores ============

const aJugador = (j: JugadorR): Jugador => ({
  id: j.id,
  nombre: j.nombre,
  apellido: j.apellido,
  fecha_nacimiento: j.fecha_nacimiento ?? null,
  posicion: j.posicion ?? null,
  pie: j.pie ?? null,
  archivado: j.archivado,
})

/** Todas las apariciones de cada jugador en plantillas, con su temporada y equipo. */
function apariciones() {
  return plantillas().flatMap((p) => p.items.map((it) => ({ p, it })))
}

export async function listarJugadores(): Promise<JugadorListado[]> {
  // Último equipo conocido: primero los activos, luego la temporada más reciente.
  const ultimo = new Map<Id, { anio: number; activo: boolean; creado: string; equipo: string; numero: number | null }>()
  for (const { p, it } of apariciones()) {
    const c = {
      anio: anioTemporada(p.temporada_id),
      activo: !it.fecha_baja,
      creado: it.creado_en ?? '',
      equipo: nombreEquipo(p.equipo_id),
      numero: it.numero,
    }
    const prev = ultimo.get(it.jugador_id)
    const mejor =
      !prev ||
      (c.activo && !prev.activo) ||
      (c.activo === prev.activo && (c.anio > prev.anio || (c.anio === prev.anio && c.creado > prev.creado)))
    if (mejor) ultimo.set(it.jugador_id, c)
  }
  return jugadores()
    .sort((x, y) => comparar(x.apellido, y.apellido) || comparar(x.nombre, y.nombre))
    .map((j) => {
      const u = ultimo.get(j.id)
      return { ...aJugador(j), equipo_actual: u?.equipo ?? null, numero_actual: u?.numero ?? null }
    })
}

export async function obtenerJugador(id: Id): Promise<Jugador | null> {
  const j = a().fila<JugadorR>('jugadores', id)
  return j ? aJugador(j) : null
}

export async function historialJugador(id: Id): Promise<HistorialPlantilla[]> {
  return apariciones()
    .filter(({ it }) => it.jugador_id === id)
    .sort(
      (x, y) =>
        anioTemporada(y.p.temporada_id) - anioTemporada(x.p.temporada_id) ||
        (y.it.creado_en ?? '').localeCompare(x.it.creado_en ?? ''),
    )
    .map(({ p, it }) => ({
      id: it.id,
      equipo_id: p.equipo_id,
      equipo_nombre: nombreEquipo(p.equipo_id),
      temporada_nombre: nombreTemporada(p.temporada_id),
      numero: it.numero,
      posicion: it.posicion,
      fecha_baja: it.fecha_baja,
    }))
}

export interface DatosJugador {
  nombre: string
  apellido: string
  fecha_nacimiento?: string | null
  posicion?: string | null
  pie?: Pie | null
}

function nuevoJugador(d: DatosJugador, id: Id = nuevoId()): JugadorR {
  return {
    id,
    nombre: requerido(d.nombre, 'El nombre'),
    apellido: requerido(d.apellido, 'El apellido'),
    fecha_nacimiento: fecha(d.fecha_nacimiento),
    posicion: opcional(d.posicion),
    pie: d.pie || null,
    archivado: false,
    creado_en: ahora(),
  }
}

export async function crearJugador(d: DatosJugador): Promise<Id> {
  const j = nuevoJugador(d)
  await aplicar([guardar('jugadores', j)])
  return j.id
}

export async function actualizarJugador(id: Id, d: DatosJugador): Promise<void> {
  const j = a().fila<JugadorR>('jugadores', id)
  if (!j) throw new ErrorUsuario('El jugador no existe.')
  const n = nuevoJugador(d, id)
  await aplicar([guardar('jugadores', { ...j, ...n, archivado: j.archivado, creado_en: j.creado_en })])
}

export async function archivarJugador(id: Id, archivado: boolean): Promise<void> {
  const j = a().fila<JugadorR>('jugadores', id)
  if (j) await aplicar([guardar('jugadores', { ...j, archivado })])
}

/** Elimina el jugador y lo quita de las plantillas. Si participó en partidos, no se puede. */
export async function eliminarJugador(id: Id): Promise<void> {
  if (partidos().some((p) => p.jugador_ids?.includes(id))) throw new ErrorUsuario(SIN_BORRAR)
  await aplicar([
    ...plantillas()
      .filter((p) => p.items.some((it) => it.jugador_id === id))
      .map((p) => guardar('plantillas', { ...p, items: p.items.filter((it) => it.jugador_id !== id) })),
    borrar('jugadores', id),
  ])
}

// ============ plantillas ============

function plantillaDe(equipoId: Id, temporadaId: Id): PlantillaR {
  return (
    a().fila<PlantillaR>('plantillas', idPlantilla(equipoId, temporadaId)) ?? {
      id: idPlantilla(equipoId, temporadaId),
      equipo_id: equipoId,
      temporada_id: temporadaId,
      items: [],
    }
  )
}

/** Busca el documento de plantilla que contiene un ítem. */
function buscarItem(itemId: Id): { p: PlantillaR; it: ItemR } {
  for (const p of plantillas()) {
    const it = p.items.find((x) => x.id === itemId)
    if (it) return { p, it }
  }
  throw new ErrorUsuario('El jugador ya no está en esa plantilla.')
}

/** Reglas de una plantilla: jugador una sola vez, número único entre activos, fechas coherentes. */
function validarPlantilla(items: ItemR[]) {
  const vistos = new Set<Id>()
  const numeros = new Set<number>()
  for (const it of items) {
    if (vistos.has(it.jugador_id)) throw new ErrorUsuario('El jugador ya está en la plantilla de este equipo en esta temporada.')
    vistos.add(it.jugador_id)
    if (it.fecha_alta && it.fecha_baja && it.fecha_baja < it.fecha_alta) {
      throw new ErrorUsuario('La fecha de baja no puede ser anterior a la fecha de alta.')
    }
    if (it.numero !== null && !it.fecha_baja) {
      if (numeros.has(it.numero)) {
        throw new ErrorUsuario(`Ese número de camiseta (${it.numero}) ya lo usa otro jugador activo del equipo en esta temporada.`)
      }
      numeros.add(it.numero)
    }
  }
}

export async function listarPlantilla(equipoId: Id, temporadaId: Id): Promise<ItemPlantilla[]> {
  return plantillaDe(equipoId, temporadaId)
    .items.map((it) => {
      const j = a().fila<JugadorR>('jugadores', it.jugador_id)
      return {
        id: it.id,
        jugador_id: it.jugador_id,
        nombre: j?.nombre ?? '?',
        apellido: j?.apellido ?? '?',
        numero: it.numero,
        posicion: it.posicion ?? j?.posicion ?? null,
        fecha_alta: it.fecha_alta,
        fecha_baja: it.fecha_baja,
      }
    })
    .sort(
      (x, y) =>
        Number(!!x.fecha_baja) - Number(!!y.fecha_baja) || (x.numero ?? 999) - (y.numero ?? 999) || comparar(x.apellido, y.apellido),
    )
}

export interface DatosItemPlantilla {
  numero?: number | string | null
  posicion?: string | null
  fecha_alta?: string | null
  fecha_baja?: string | null
}

function nuevoItem(jugadorId: Id, d: DatosItemPlantilla): ItemR {
  return {
    id: nuevoId(),
    jugador_id: jugadorId,
    numero: numeroCamiseta(d.numero),
    posicion: opcional(d.posicion),
    fecha_alta: fecha(d.fecha_alta),
    fecha_baja: fecha(d.fecha_baja),
    creado_en: ahora(),
  }
}

function existeEquipoYTemporada(equipoId: Id, temporadaId: Id) {
  if (!a().fila('equipos', equipoId)) throw new ErrorUsuario('El equipo no existe.')
  if (!a().fila('temporadas', temporadaId)) throw new ErrorUsuario('La temporada no existe.')
}

/** Agrega a la plantilla un jugador existente, o crea uno nuevo si se pasan sus datos. */
export async function agregarAPlantilla(
  equipoId: Id,
  temporadaId: Id,
  jugador: { id: Id } | DatosJugador,
  d: DatosItemPlantilla,
): Promise<Id> {
  existeEquipoYTemporada(equipoId, temporadaId)
  const cambios: Cambio[] = []
  let jugadorId: Id
  if ('id' in jugador) {
    if (!a().fila('jugadores', jugador.id)) throw new ErrorUsuario('El jugador no existe.')
    jugadorId = jugador.id
  } else {
    const j = nuevoJugador(jugador)
    jugadorId = j.id
    cambios.push(guardar('jugadores', j))
  }
  const p = plantillaDe(equipoId, temporadaId)
  const item = nuevoItem(jugadorId, d)
  const items = [...p.items, item]
  validarPlantilla(items)
  await aplicar([...cambios, guardar('plantillas', { ...p, items })])
  return item.id
}

export async function actualizarItemPlantilla(id: Id, d: DatosItemPlantilla): Promise<void> {
  const { p, it } = buscarItem(id)
  const nuevo: ItemR = {
    ...it,
    numero: numeroCamiseta(d.numero),
    posicion: opcional(d.posicion),
    fecha_alta: fecha(d.fecha_alta),
    fecha_baja: fecha(d.fecha_baja),
  }
  const items = p.items.map((x) => (x.id === id ? nuevo : x))
  validarPlantilla(items)
  await aplicar([guardar('plantillas', { ...p, items })])
}

export async function quitarDePlantilla(id: Id): Promise<void> {
  const { p } = buscarItem(id)
  await aplicar([guardar('plantillas', { ...p, items: p.items.filter((x) => x.id !== id) })])
}

/** Copia los jugadores activos de una temporada a otra (los que ya estén se omiten). Devuelve cuántos copió. */
export async function copiarPlantilla(equipoId: Id, desdeTemporadaId: Id, haciaTemporadaId: Id): Promise<number> {
  if (desdeTemporadaId === haciaTemporadaId) throw new ErrorUsuario('Elegí una temporada distinta.')
  existeEquipoYTemporada(equipoId, haciaTemporadaId)
  const origen = plantillaDe(equipoId, desdeTemporadaId)
  const destino = plantillaDe(equipoId, haciaTemporadaId)
  const ya = new Set(destino.items.map((x) => x.jugador_id))
  const usados = new Set(destino.items.filter((x) => !x.fecha_baja && x.numero !== null).map((x) => x.numero))
  const nuevos = origen.items
    .filter((x) => !x.fecha_baja && !ya.has(x.jugador_id))
    // Si el número ya lo usa otro en la temporada destino, se copia sin número.
    .map((x) => nuevoItem(x.jugador_id, { numero: usados.has(x.numero) ? null : x.numero, posicion: x.posicion }))
  if (nuevos.length) await aplicar([guardar('plantillas', { ...destino, items: [...destino.items, ...nuevos] })])
  return nuevos.length
}

export interface FilaCargaPlantilla {
  numero: number | null
  nombre: string
  apellido: string
  posicion?: string | null
  /** Si se indica, se usa ese jugador existente en lugar de crear uno nuevo. */
  jugador_id?: Id | null
}

/** Agrega varios jugadores a la plantilla en una sola operación (todo o nada). */
export async function agregarVariosAPlantilla(equipoId: Id, temporadaId: Id, filas: FilaCargaPlantilla[]): Promise<number> {
  if (!filas.length) throw new ErrorUsuario('No hay jugadores para agregar.')
  existeEquipoYTemporada(equipoId, temporadaId)
  const nuevosJugadores: JugadorR[] = []
  const items: ItemR[] = []
  for (const f of filas) {
    let jugadorId = f.jugador_id ?? null
    if (!jugadorId) {
      const j = nuevoJugador({ nombre: f.nombre, apellido: f.apellido, posicion: f.posicion })
      nuevosJugadores.push(j)
      jugadorId = j.id
    }
    items.push(nuevoItem(jugadorId, { numero: f.numero, posicion: f.posicion }))
  }
  const p = plantillaDe(equipoId, temporadaId)
  const todos = [...p.items, ...items]
  validarPlantilla(todos)
  await aplicar([...nuevosJugadores.map((j) => guardar('jugadores', j)), guardar('plantillas', { ...p, items: todos })])
  return items.length
}

// ============ técnicos ============

export async function listarTecnicos(): Promise<(Tecnico & { equipo_actual: string | null })[]> {
  return tecnicos()
    .sort((x, y) => comparar(x.apellido, y.apellido) || comparar(x.nombre, y.nombre))
    .map((t) => {
      const ult = asignaciones()
        .filter((x) => x.tecnico_id === t.id)
        .sort(
          (x, y) =>
            Number(!!x.fecha_hasta) - Number(!!y.fecha_hasta) ||
            anioTemporada(y.temporada_id) - anioTemporada(x.temporada_id) ||
            (y.fecha_desde ?? '').localeCompare(x.fecha_desde ?? ''),
        )[0]
      return {
        id: t.id,
        nombre: t.nombre,
        apellido: t.apellido,
        archivado: t.archivado,
        equipo_actual: ult ? nombreEquipo(ult.equipo_id) : null,
      }
    })
}

export interface DatosTecnico {
  nombre: string
  apellido: string
}

export async function crearTecnico(d: DatosTecnico): Promise<Id> {
  const id = nuevoId()
  await aplicar([
    guardar('tecnicos', {
      id,
      nombre: requerido(d.nombre, 'El nombre'),
      apellido: requerido(d.apellido, 'El apellido'),
      archivado: false,
      creado_en: ahora(),
    }),
  ])
  return id
}

export async function actualizarTecnico(id: Id, d: DatosTecnico): Promise<void> {
  const t = a().fila<TecnicoR>('tecnicos', id)
  if (!t) throw new ErrorUsuario('El técnico no existe.')
  await aplicar([
    guardar('tecnicos', { ...t, nombre: requerido(d.nombre, 'El nombre'), apellido: requerido(d.apellido, 'El apellido') }),
  ])
}

export async function archivarTecnico(id: Id, archivado: boolean): Promise<void> {
  const t = a().fila<TecnicoR>('tecnicos', id)
  if (t) await aplicar([guardar('tecnicos', { ...t, archivado })])
}

export async function eliminarTecnico(id: Id): Promise<void> {
  if (partidos().some((p) => p.tecnico_local_id === id || p.tecnico_visitante_id === id)) throw new ErrorUsuario(SIN_BORRAR)
  await aplicar([
    ...asignaciones()
      .filter((x) => x.tecnico_id === id)
      .map((x) => borrar('asignaciones', x.id)),
    borrar('tecnicos', id),
  ])
}

function aAsignacion(x: AsignacionR): AsignacionTecnico {
  const t = a().fila<TecnicoR>('tecnicos', x.tecnico_id)
  return {
    ...x,
    tecnico_nombre: t ? `${t.apellido}, ${t.nombre}` : '?',
    equipo_nombre: nombreEquipo(x.equipo_id),
    temporada_nombre: nombreTemporada(x.temporada_id),
  }
}

export async function tecnicosDeEquipo(equipoId: Id, temporadaId: Id): Promise<AsignacionTecnico[]> {
  return asignaciones()
    .filter((x) => x.equipo_id === equipoId && x.temporada_id === temporadaId)
    .sort((x, y) => (x.fecha_desde ?? '').localeCompare(y.fecha_desde ?? ''))
    .map(aAsignacion)
}

export async function equiposDeTecnico(tecnicoId: Id): Promise<AsignacionTecnico[]> {
  return asignaciones()
    .filter((x) => x.tecnico_id === tecnicoId)
    .sort(
      (x, y) =>
        anioTemporada(y.temporada_id) - anioTemporada(x.temporada_id) || (y.fecha_desde ?? '').localeCompare(x.fecha_desde ?? ''),
    )
    .map(aAsignacion)
}

export interface DatosAsignacion {
  tecnico_id: Id
  equipo_id: Id
  temporada_id: Id
  fecha_desde?: string | null
  fecha_hasta?: string | null
}

function validarFechasAsignacion(desde: string | null, hasta: string | null) {
  if (desde && hasta && hasta < desde) throw new ErrorUsuario('La fecha de fin no puede ser anterior a la fecha de inicio.')
}

export async function asignarTecnico(d: DatosAsignacion): Promise<Id> {
  if (!d.tecnico_id || !a().fila('tecnicos', d.tecnico_id)) throw new ErrorUsuario('Elegí un técnico.')
  existeEquipoYTemporada(d.equipo_id, d.temporada_id)
  if (
    asignaciones().some((x) => x.tecnico_id === d.tecnico_id && x.equipo_id === d.equipo_id && x.temporada_id === d.temporada_id)
  ) {
    throw new ErrorUsuario('Ese técnico ya está asignado al equipo en esta temporada.')
  }
  const desde = fecha(d.fecha_desde)
  const hasta = fecha(d.fecha_hasta)
  validarFechasAsignacion(desde, hasta)
  const id = nuevoId()
  await aplicar([
    guardar('asignaciones', {
      id,
      tecnico_id: d.tecnico_id,
      equipo_id: d.equipo_id,
      temporada_id: d.temporada_id,
      fecha_desde: desde,
      fecha_hasta: hasta,
    }),
  ])
  return id
}

export async function actualizarAsignacion(id: Id, d: Pick<DatosAsignacion, 'fecha_desde' | 'fecha_hasta'>) {
  const x = a().fila<AsignacionR>('asignaciones', id)
  if (!x) throw new ErrorUsuario('La asignación no existe.')
  const desde = fecha(d.fecha_desde)
  const hasta = fecha(d.fecha_hasta)
  validarFechasAsignacion(desde, hasta)
  await aplicar([guardar('asignaciones', { ...x, fecha_desde: desde, fecha_hasta: hasta })])
}

export async function quitarAsignacion(id: Id): Promise<void> {
  await aplicar([borrar('asignaciones', id)])
}

// ============ orígenes de jugada ============

/** Lista inicial: se carga en la base de datos una sola vez, al publicar la app. */
export const ORIGENES_PREDEFINIDOS = ['Pelota parada', 'Penal', 'Transición', 'Ataque organizado', 'Contraataque']

export async function listarOrigenes(): Promise<OrigenJugada[]> {
  return a()
    .filas<OrigenJugada>('origenes')
    .sort((x, y) => x.orden - y.orden || comparar(x.nombre, y.nombre))
    .map(({ id, nombre, es_sistema, activo, orden }) => ({ id, nombre, es_sistema, activo, orden }))
}

function validarOrigen(nombre: string, id?: Id) {
  const n = requerido(nombre, 'El nombre')
  if (a().filas<OrigenJugada>('origenes').some((o) => o.id !== id && igualTexto(o.nombre, n))) {
    throw new ErrorUsuario('Ya existe un origen con ese nombre.')
  }
  return n
}

export async function crearOrigen(nombre: string): Promise<Id> {
  const n = validarOrigen(nombre)
  const orden = Math.max(0, ...a().filas<OrigenJugada>('origenes').map((o) => o.orden)) + 1
  const id = nuevoId()
  await aplicar([guardar('origenes', { id, nombre: n, es_sistema: false, activo: true, orden })])
  return id
}

export async function actualizarOrigen(id: Id, d: { nombre: string; activo: boolean }): Promise<void> {
  const o = a().fila<OrigenJugada>('origenes', id)
  if (!o) throw new ErrorUsuario('El origen no existe.')
  await aplicar([guardar('origenes', { ...o, nombre: validarOrigen(d.nombre, id), activo: d.activo })])
}

export async function moverOrigen(id: Id, direccion: -1 | 1): Promise<void> {
  const lista = await listarOrigenes()
  const i = lista.findIndex((o) => o.id === id)
  const j = i + direccion
  if (i < 0 || j < 0 || j >= lista.length) return
  ;[lista[i], lista[j]] = [lista[j], lista[i]]
  const cambios = lista
    .map((o, k) => ({ ...a().fila<OrigenJugada>('origenes', o.id)!, orden: k + 1 }))
    .filter((o) => a().fila<OrigenJugada>('origenes', o.id)?.orden !== o.orden)
    .map((o) => guardar('origenes', o))
  await aplicar(cambios)
}

export async function eliminarOrigen(id: Id): Promise<void> {
  const o = a().fila<OrigenJugada>('origenes', id)
  if (o?.es_sistema) throw new ErrorUsuario('Los orígenes predefinidos no se eliminan; podés desactivarlos.')
  await aplicar([borrar('origenes', id)])
}
