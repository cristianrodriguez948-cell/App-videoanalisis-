import { getDb, type Tx } from '../db/client'
import { ErrorUsuario, opcional, requerido, traducirError } from './errores'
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

// ---------- utilidades ----------

async function q<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const db = await getDb()
  try {
    return (await db.query<T>(sql, params)).rows
  } catch (e) {
    throw traducirError(e)
  }
}

async function tx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const db = await getDb()
  try {
    return await db.transaction(fn)
  } catch (e) {
    throw traducirError(e)
  }
}

function numeroCamiseta(n: number | string | null | undefined): number | null {
  if (n === null || n === undefined || n === '') return null
  const v = Number(n)
  if (!Number.isInteger(v) || v < 0 || v > 99) throw new ErrorUsuario('El número de camiseta debe estar entre 0 y 99.')
  return v
}

// ---------- resumen ----------

export interface Resumen {
  temporadas: number
  campeonatos: number
  equipos: number
  jugadores: number
  tecnicos: number
  partidos: number
}

export async function obtenerResumen(): Promise<Resumen> {
  const [r] = await q<Resumen>(`SELECT
    (SELECT count(*)::int FROM temporada  WHERE NOT archivado) AS temporadas,
    (SELECT count(*)::int FROM campeonato WHERE NOT archivado) AS campeonatos,
    (SELECT count(*)::int FROM equipo     WHERE NOT archivado) AS equipos,
    (SELECT count(*)::int FROM jugador    WHERE NOT archivado) AS jugadores,
    (SELECT count(*)::int FROM tecnico    WHERE NOT archivado) AS tecnicos,
    (SELECT count(*)::int FROM partido) AS partidos`)
  return r
}

// ---------- temporadas ----------

export function listarTemporadas(): Promise<Temporada[]> {
  return q<Temporada>('SELECT id, nombre, anio, archivado FROM temporada ORDER BY anio DESC, nombre DESC')
}

export interface DatosTemporada {
  nombre: string
  anio: number
}

function validarTemporada(d: DatosTemporada): [string, number] {
  const anio = Number(d.anio)
  if (!Number.isInteger(anio) || anio < 1900 || anio > 2200) throw new ErrorUsuario('El año no es válido.')
  const nombre = opcional(d.nombre) ?? String(anio)
  return [nombre, anio]
}

export async function crearTemporada(d: DatosTemporada): Promise<Id> {
  const [nombre, anio] = validarTemporada(d)
  const [r] = await q<{ id: Id }>('INSERT INTO temporada (nombre, anio) VALUES ($1, $2) RETURNING id', [nombre, anio])
  return r.id
}

export async function actualizarTemporada(id: Id, d: DatosTemporada & { archivado?: boolean }): Promise<void> {
  const [nombre, anio] = validarTemporada(d)
  await q('UPDATE temporada SET nombre = $2, anio = $3, archivado = coalesce($4, archivado) WHERE id = $1', [
    id,
    nombre,
    anio,
    d.archivado ?? null,
  ])
}

export async function archivarTemporada(id: Id, archivado: boolean): Promise<void> {
  await q('UPDATE temporada SET archivado = $2 WHERE id = $1', [id, archivado])
}

export async function eliminarTemporada(id: Id): Promise<void> {
  await q('DELETE FROM temporada WHERE id = $1', [id])
}

// ---------- equipos ----------

export function listarEquipos(): Promise<Equipo[]> {
  return q<Equipo>('SELECT id, nombre, nombre_corto, color, archivado FROM equipo ORDER BY nombre')
}

export async function obtenerEquipo(id: Id): Promise<Equipo | null> {
  const [r] = await q<Equipo>('SELECT id, nombre, nombre_corto, color, archivado FROM equipo WHERE id = $1', [id])
  return r ?? null
}

export interface DatosEquipo {
  nombre: string
  nombre_corto?: string | null
  color?: string | null
}

const COLORES_EQUIPO = ['#17633b', '#1d4ed8', '#b91c1c', '#0f172a', '#7c3aed', '#ca8a04', '#0891b2', '#c2410c', '#be185d']

export async function crearEquipo(d: DatosEquipo): Promise<Id> {
  const nombre = requerido(d.nombre, 'El nombre')
  // Sin color elegido: uno de la paleta, para distinguir equipos en gráficos.
  const color = opcional(d.color) ?? COLORES_EQUIPO[[...nombre].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORES_EQUIPO.length]
  const [r] = await q<{ id: Id }>(
    'INSERT INTO equipo (nombre, nombre_corto, color) VALUES ($1, $2, $3) RETURNING id',
    [nombre, opcional(d.nombre_corto), color],
  )
  return r.id
}

export async function actualizarEquipo(id: Id, d: DatosEquipo): Promise<void> {
  await q('UPDATE equipo SET nombre = $2, nombre_corto = $3, color = $4 WHERE id = $1', [
    id,
    requerido(d.nombre, 'El nombre'),
    opcional(d.nombre_corto),
    opcional(d.color),
  ])
}

export async function archivarEquipo(id: Id, archivado: boolean): Promise<void> {
  await q('UPDATE equipo SET archivado = $2 WHERE id = $1', [id, archivado])
}

/** Elimina el equipo. Si solo tiene plantillas/técnicos cargados, se borran también; si jugó partidos, no se puede. */
export async function eliminarEquipo(id: Id): Promise<void> {
  await tx(async (t) => {
    await t.query('DELETE FROM plantilla WHERE equipo_id = $1', [id])
    await t.query('DELETE FROM tecnico_equipo WHERE equipo_id = $1', [id])
    await t.query('DELETE FROM campeonato_equipo WHERE equipo_id = $1', [id])
    await t.query('DELETE FROM equipo WHERE id = $1', [id])
  })
}

export function campeonatosDeEquipo(equipoId: Id): Promise<Campeonato[]> {
  return q<Campeonato>(
    `${SELECT_CAMPEONATO}
     WHERE c.id IN (SELECT campeonato_id FROM campeonato_equipo WHERE equipo_id = $1)
     ORDER BY t.anio DESC, c.nombre`,
    [equipoId],
  )
}

// ---------- campeonatos ----------

const SELECT_CAMPEONATO = `
  SELECT c.id, c.temporada_id, t.nombre AS temporada_nombre, c.nombre, c.tipo, c.archivado,
         (SELECT count(*)::int FROM campeonato_equipo ce WHERE ce.campeonato_id = c.id) AS cantidad_equipos,
         (SELECT string_agg(e.nombre, ', ' ORDER BY e.nombre) FROM campeonato_equipo ce
            JOIN equipo e ON e.id = ce.equipo_id WHERE ce.campeonato_id = c.id) AS equipos_nombres
  FROM campeonato c JOIN temporada t ON t.id = c.temporada_id`

export function listarCampeonatos(temporadaId?: Id | null): Promise<Campeonato[]> {
  return q<Campeonato>(
    `${SELECT_CAMPEONATO}
     WHERE ($1::uuid IS NULL OR c.temporada_id = $1)
     ORDER BY t.anio DESC, c.nombre`,
    [temporadaId ?? null],
  )
}

export async function obtenerCampeonato(id: Id): Promise<(Campeonato & { equipo_ids: Id[] }) | null> {
  const [c] = await q<Campeonato>(`${SELECT_CAMPEONATO} WHERE c.id = $1`, [id])
  if (!c) return null
  const equipos = await q<{ equipo_id: Id }>('SELECT equipo_id FROM campeonato_equipo WHERE campeonato_id = $1', [id])
  return { ...c, equipo_ids: equipos.map((e) => e.equipo_id) }
}

export function equiposDeCampeonato(id: Id): Promise<Equipo[]> {
  return q<Equipo>(
    `SELECT e.id, e.nombre, e.nombre_corto, e.color, e.archivado
     FROM campeonato_equipo ce JOIN equipo e ON e.id = ce.equipo_id
     WHERE ce.campeonato_id = $1 ORDER BY e.nombre`,
    [id],
  )
}

export interface DatosCampeonato {
  temporada_id: Id
  nombre: string
  tipo: TipoCampeonato
  equipo_ids: Id[]
}

async function guardarEquiposCampeonato(t: Tx, campeonatoId: Id, equipoIds: Id[]) {
  const ids = [...new Set(equipoIds)]
  // Un equipo que ya jugó partidos en el campeonato no se puede quitar.
  const conPartidos = await t.query<{ nombre: string }>(
    `SELECT DISTINCT e.nombre FROM partido p
     JOIN equipo e ON e.id IN (p.equipo_local_id, p.equipo_visitante_id)
     WHERE p.campeonato_id = $1 AND NOT (e.id = ANY($2::uuid[]))`,
    [campeonatoId, ids],
  )
  if (conPartidos.rows.length) {
    throw new ErrorUsuario(
      `No se puede quitar a ${conPartidos.rows.map((r) => r.nombre).join(', ')}: tiene partidos en este campeonato.`,
    )
  }
  await t.query('DELETE FROM campeonato_equipo WHERE campeonato_id = $1 AND NOT (equipo_id = ANY($2::uuid[]))', [
    campeonatoId,
    ids,
  ])
  await t.query(
    `INSERT INTO campeonato_equipo (campeonato_id, equipo_id)
     SELECT $1, unnest($2::uuid[]) ON CONFLICT DO NOTHING`,
    [campeonatoId, ids],
  )
}

export async function crearCampeonato(d: DatosCampeonato): Promise<Id> {
  if (!d.temporada_id) throw new ErrorUsuario('Elegí una temporada.')
  const nombre = requerido(d.nombre, 'El nombre')
  return tx(async (t) => {
    const { rows } = await t.query<{ id: Id }>(
      'INSERT INTO campeonato (temporada_id, nombre, tipo) VALUES ($1, $2, $3) RETURNING id',
      [d.temporada_id, nombre, d.tipo],
    )
    await guardarEquiposCampeonato(t, rows[0].id, d.equipo_ids)
    return rows[0].id
  })
}

export async function actualizarCampeonato(id: Id, d: DatosCampeonato): Promise<void> {
  if (!d.temporada_id) throw new ErrorUsuario('Elegí una temporada.')
  const nombre = requerido(d.nombre, 'El nombre')
  await tx(async (t) => {
    await t.query('UPDATE campeonato SET temporada_id = $2, nombre = $3, tipo = $4 WHERE id = $1', [
      id,
      d.temporada_id,
      nombre,
      d.tipo,
    ])
    await guardarEquiposCampeonato(t, id, d.equipo_ids)
  })
}

export async function archivarCampeonato(id: Id, archivado: boolean): Promise<void> {
  await q('UPDATE campeonato SET archivado = $2 WHERE id = $1', [id, archivado])
}

export async function eliminarCampeonato(id: Id): Promise<void> {
  await q('DELETE FROM campeonato WHERE id = $1', [id])
}

// ---------- jugadores ----------

export function listarJugadores(): Promise<JugadorListado[]> {
  return q<JugadorListado>(
    `SELECT j.id, j.nombre, j.apellido, j.fecha_nacimiento::text AS fecha_nacimiento, j.posicion, j.pie, j.archivado,
            ult.equipo_nombre AS equipo_actual, ult.numero AS numero_actual
     FROM jugador j
     LEFT JOIN LATERAL (
       SELECT e.nombre AS equipo_nombre, p.numero
       FROM plantilla p JOIN equipo e ON e.id = p.equipo_id JOIN temporada t ON t.id = p.temporada_id
       WHERE p.jugador_id = j.id
       ORDER BY (p.fecha_baja IS NULL) DESC, t.anio DESC, p.creado_en DESC
       LIMIT 1
     ) ult ON true
     ORDER BY j.apellido, j.nombre`,
  )
}

export async function obtenerJugador(id: Id): Promise<Jugador | null> {
  const [r] = await q<Jugador>(
    `SELECT id, nombre, apellido, fecha_nacimiento::text AS fecha_nacimiento, posicion, pie, archivado
     FROM jugador WHERE id = $1`,
    [id],
  )
  return r ?? null
}

export function historialJugador(id: Id): Promise<HistorialPlantilla[]> {
  return q<HistorialPlantilla>(
    `SELECT p.id, p.equipo_id, e.nombre AS equipo_nombre, t.nombre AS temporada_nombre, p.numero, p.posicion,
            p.fecha_baja::text AS fecha_baja
     FROM plantilla p JOIN equipo e ON e.id = p.equipo_id JOIN temporada t ON t.id = p.temporada_id
     WHERE p.jugador_id = $1 ORDER BY t.anio DESC, p.creado_en DESC`,
    [id],
  )
}

export interface DatosJugador {
  nombre: string
  apellido: string
  fecha_nacimiento?: string | null
  posicion?: string | null
  pie?: Pie | null
}

function valoresJugador(d: DatosJugador) {
  return [
    requerido(d.nombre, 'El nombre'),
    requerido(d.apellido, 'El apellido'),
    opcional(d.fecha_nacimiento),
    opcional(d.posicion),
    d.pie || null,
  ]
}

async function insertarJugador(t: Tx, d: DatosJugador): Promise<Id> {
  const { rows } = await t.query<{ id: Id }>(
    `INSERT INTO jugador (nombre, apellido, fecha_nacimiento, posicion, pie)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    valoresJugador(d),
  )
  return rows[0].id
}

export function crearJugador(d: DatosJugador): Promise<Id> {
  return tx((t) => insertarJugador(t, d))
}

export async function actualizarJugador(id: Id, d: DatosJugador): Promise<void> {
  await q(
    `UPDATE jugador SET nombre = $2, apellido = $3, fecha_nacimiento = $4, posicion = $5, pie = $6 WHERE id = $1`,
    [id, ...valoresJugador(d)],
  )
}

export async function archivarJugador(id: Id, archivado: boolean): Promise<void> {
  await q('UPDATE jugador SET archivado = $2 WHERE id = $1', [id, archivado])
}

/** Elimina el jugador y sus plantillas. Si participó en partidos, no se puede. */
export async function eliminarJugador(id: Id): Promise<void> {
  await tx(async (t) => {
    await t.query('DELETE FROM plantilla WHERE jugador_id = $1', [id])
    await t.query('DELETE FROM jugador WHERE id = $1', [id])
  })
}

// ---------- plantillas ----------

export function listarPlantilla(equipoId: Id, temporadaId: Id): Promise<ItemPlantilla[]> {
  return q<ItemPlantilla>(
    `SELECT p.id, p.jugador_id, j.nombre, j.apellido, p.numero, coalesce(p.posicion, j.posicion) AS posicion,
            p.fecha_alta::text AS fecha_alta, p.fecha_baja::text AS fecha_baja
     FROM plantilla p JOIN jugador j ON j.id = p.jugador_id
     WHERE p.equipo_id = $1 AND p.temporada_id = $2
     ORDER BY (p.fecha_baja IS NOT NULL), p.numero NULLS LAST, j.apellido`,
    [equipoId, temporadaId],
  )
}

export interface DatosItemPlantilla {
  numero?: number | string | null
  posicion?: string | null
  fecha_alta?: string | null
  fecha_baja?: string | null
}

/** Agrega a la plantilla un jugador existente, o crea uno nuevo si se pasan sus datos. */
export async function agregarAPlantilla(
  equipoId: Id,
  temporadaId: Id,
  jugador: { id: Id } | DatosJugador,
  d: DatosItemPlantilla,
): Promise<Id> {
  const numero = numeroCamiseta(d.numero)
  return tx(async (t) => {
    const jugadorId = 'id' in jugador ? jugador.id : await insertarJugador(t, jugador)
    const { rows } = await t.query<{ id: Id }>(
      `INSERT INTO plantilla (jugador_id, equipo_id, temporada_id, numero, posicion, fecha_alta)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [jugadorId, equipoId, temporadaId, numero, opcional(d.posicion), opcional(d.fecha_alta)],
    )
    return rows[0].id
  })
}

export async function actualizarItemPlantilla(id: Id, d: DatosItemPlantilla): Promise<void> {
  await q('UPDATE plantilla SET numero = $2, posicion = $3, fecha_alta = $4, fecha_baja = $5 WHERE id = $1', [
    id,
    numeroCamiseta(d.numero),
    opcional(d.posicion),
    opcional(d.fecha_alta),
    opcional(d.fecha_baja),
  ])
}

export async function quitarDePlantilla(id: Id): Promise<void> {
  await q('DELETE FROM plantilla WHERE id = $1', [id])
}

/** Copia los jugadores activos de una temporada a otra (los que ya estén se omiten). Devuelve cuántos copió. */
export async function copiarPlantilla(equipoId: Id, desdeTemporadaId: Id, haciaTemporadaId: Id): Promise<number> {
  if (desdeTemporadaId === haciaTemporadaId) throw new ErrorUsuario('Elegí una temporada distinta.')
  const rows = await q<{ id: Id }>(
    `INSERT INTO plantilla (jugador_id, equipo_id, temporada_id, numero, posicion)
     SELECT o.jugador_id, o.equipo_id, $3, o.numero, o.posicion
     FROM plantilla o
     WHERE o.equipo_id = $1 AND o.temporada_id = $2 AND o.fecha_baja IS NULL
       AND NOT EXISTS (SELECT 1 FROM plantilla d
                       WHERE d.equipo_id = $1 AND d.temporada_id = $3 AND d.jugador_id = o.jugador_id)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [equipoId, desdeTemporadaId, haciaTemporadaId],
  )
  return rows.length
}

// ---------- técnicos ----------

export function listarTecnicos(): Promise<(Tecnico & { equipo_actual: string | null })[]> {
  return q(
    `SELECT tc.id, tc.nombre, tc.apellido, tc.archivado, ult.equipo_nombre AS equipo_actual
     FROM tecnico tc
     LEFT JOIN LATERAL (
       SELECT e.nombre AS equipo_nombre FROM tecnico_equipo te
       JOIN equipo e ON e.id = te.equipo_id JOIN temporada t ON t.id = te.temporada_id
       WHERE te.tecnico_id = tc.id
       ORDER BY (te.fecha_hasta IS NULL) DESC, t.anio DESC, te.fecha_desde DESC NULLS LAST
       LIMIT 1
     ) ult ON true
     ORDER BY tc.apellido, tc.nombre`,
  )
}

export interface DatosTecnico {
  nombre: string
  apellido: string
}

export async function crearTecnico(d: DatosTecnico): Promise<Id> {
  const [r] = await q<{ id: Id }>('INSERT INTO tecnico (nombre, apellido) VALUES ($1, $2) RETURNING id', [
    requerido(d.nombre, 'El nombre'),
    requerido(d.apellido, 'El apellido'),
  ])
  return r.id
}

export async function actualizarTecnico(id: Id, d: DatosTecnico): Promise<void> {
  await q('UPDATE tecnico SET nombre = $2, apellido = $3 WHERE id = $1', [
    id,
    requerido(d.nombre, 'El nombre'),
    requerido(d.apellido, 'El apellido'),
  ])
}

export async function archivarTecnico(id: Id, archivado: boolean): Promise<void> {
  await q('UPDATE tecnico SET archivado = $2 WHERE id = $1', [id, archivado])
}

export async function eliminarTecnico(id: Id): Promise<void> {
  await tx(async (t) => {
    await t.query('DELETE FROM tecnico_equipo WHERE tecnico_id = $1', [id])
    await t.query('DELETE FROM tecnico WHERE id = $1', [id])
  })
}

const SELECT_ASIGNACION = `
  SELECT te.id, te.tecnico_id, te.equipo_id, te.temporada_id,
         tc.apellido || ', ' || tc.nombre AS tecnico_nombre, e.nombre AS equipo_nombre, t.nombre AS temporada_nombre,
         te.fecha_desde::text AS fecha_desde, te.fecha_hasta::text AS fecha_hasta
  FROM tecnico_equipo te
  JOIN tecnico tc ON tc.id = te.tecnico_id
  JOIN equipo e ON e.id = te.equipo_id
  JOIN temporada t ON t.id = te.temporada_id`

export function tecnicosDeEquipo(equipoId: Id, temporadaId: Id): Promise<AsignacionTecnico[]> {
  return q<AsignacionTecnico>(
    `${SELECT_ASIGNACION} WHERE te.equipo_id = $1 AND te.temporada_id = $2 ORDER BY te.fecha_desde NULLS FIRST`,
    [equipoId, temporadaId],
  )
}

export function equiposDeTecnico(tecnicoId: Id): Promise<AsignacionTecnico[]> {
  return q<AsignacionTecnico>(
    `${SELECT_ASIGNACION} WHERE te.tecnico_id = $1 ORDER BY t.anio DESC, te.fecha_desde DESC NULLS LAST`,
    [tecnicoId],
  )
}

export interface DatosAsignacion {
  tecnico_id: Id
  equipo_id: Id
  temporada_id: Id
  fecha_desde?: string | null
  fecha_hasta?: string | null
}

export async function asignarTecnico(d: DatosAsignacion): Promise<Id> {
  if (!d.tecnico_id) throw new ErrorUsuario('Elegí un técnico.')
  const [r] = await q<{ id: Id }>(
    `INSERT INTO tecnico_equipo (tecnico_id, equipo_id, temporada_id, fecha_desde, fecha_hasta)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [d.tecnico_id, d.equipo_id, d.temporada_id, opcional(d.fecha_desde), opcional(d.fecha_hasta)],
  )
  return r.id
}

export async function actualizarAsignacion(id: Id, d: Pick<DatosAsignacion, 'fecha_desde' | 'fecha_hasta'>) {
  await q('UPDATE tecnico_equipo SET fecha_desde = $2, fecha_hasta = $3 WHERE id = $1', [
    id,
    opcional(d.fecha_desde),
    opcional(d.fecha_hasta),
  ])
}

export async function quitarAsignacion(id: Id): Promise<void> {
  await q('DELETE FROM tecnico_equipo WHERE id = $1', [id])
}

// ---------- orígenes de jugada ----------

export function listarOrigenes(): Promise<OrigenJugada[]> {
  return q<OrigenJugada>('SELECT id, nombre, es_sistema, activo, orden FROM origen_jugada ORDER BY orden, nombre')
}

export async function crearOrigen(nombre: string): Promise<Id> {
  const [r] = await q<{ id: Id }>(
    `INSERT INTO origen_jugada (nombre, orden)
     VALUES ($1, (SELECT coalesce(max(orden), 0) + 1 FROM origen_jugada)) RETURNING id`,
    [requerido(nombre, 'El nombre')],
  )
  return r.id
}

export async function actualizarOrigen(id: Id, d: { nombre: string; activo: boolean }): Promise<void> {
  await q('UPDATE origen_jugada SET nombre = $2, activo = $3 WHERE id = $1', [id, requerido(d.nombre, 'El nombre'), d.activo])
}

export async function moverOrigen(id: Id, direccion: -1 | 1): Promise<void> {
  await tx(async (t) => {
    const { rows } = await t.query<{ id: Id }>('SELECT id FROM origen_jugada ORDER BY orden, nombre')
    const ids = rows.map((r) => r.id)
    const i = ids.indexOf(id)
    const j = i + direccion
    if (i < 0 || j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    for (let k = 0; k < ids.length; k++) {
      await t.query('UPDATE origen_jugada SET orden = $2 WHERE id = $1', [ids[k], k + 1])
    }
  })
}

export async function eliminarOrigen(id: Id): Promise<void> {
  const [o] = await q<{ es_sistema: boolean }>('SELECT es_sistema FROM origen_jugada WHERE id = $1', [id])
  if (o?.es_sistema) throw new ErrorUsuario('Los orígenes predefinidos no se eliminan; podés desactivarlos.')
  await q('DELETE FROM origen_jugada WHERE id = $1', [id])
}

// ---------- carga rápida de plantilla ----------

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
  const numeros = filas.map((f) => numeroCamiseta(f.numero)).filter((n) => n !== null)
  const repetido = numeros.find((n, i) => numeros.indexOf(n) !== i)
  if (repetido !== undefined) throw new ErrorUsuario(`El número ${repetido} está repetido en la lista.`)
  return tx(async (t) => {
    for (const f of filas) {
      const jugadorId =
        f.jugador_id ?? (await insertarJugador(t, { nombre: f.nombre, apellido: f.apellido, posicion: f.posicion }))
      await t.query(
        `INSERT INTO plantilla (jugador_id, equipo_id, temporada_id, numero, posicion) VALUES ($1, $2, $3, $4, $5)`,
        [jugadorId, equipoId, temporadaId, numeroCamiseta(f.numero), opcional(f.posicion)],
      )
    }
    return filas.length
  })
}
