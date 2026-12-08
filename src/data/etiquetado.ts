/**
 * Etiquetado de partidos (como un programa de análisis de video):
 * - Botoneras: plantillas de botones que arma el entrenador según lo que quiera analizar.
 * - Análisis: una sesión sobre un partido. Cada toque de un botón crea un clip que va
 *   desde «antes» segundos antes hasta «despues» segundos después del momento del toque.
 * Los clips con la misma etiqueta se agrupan solos y se pueden corregir después.
 */
import { almacen, nuevoId, type Fila } from '../db/almacen'
import { ErrorUsuario } from './errores'
import type { Tiempo } from './partidos'
import type { Id } from './tipos'

export interface Boton {
  id: Id
  nombre: string
  color: string
  /** Segundos para atrás desde el toque. */
  antes: number
  /** Segundos para adelante desde el toque. */
  despues: number
  /** Tecla del teclado que lo activa (una letra o número), opcional. */
  tecla: string | null
}

export interface Botonera {
  id: Id
  nombre: string
  botones: Boton[]
  creado_en: string
}

export interface Clip {
  id: Id
  /** Etiqueta (se guarda el nombre y el color: si después se cambia la botonera, el clip no se pierde). */
  nombre: string
  color: string
  /** Segundos del video (o del reloj) en que se tocó el botón. */
  t: number
  inicio: number
  fin: number
  tiempo: Tiempo | null
  nota: string | null
}

export interface Analisis {
  id: Id
  nombre: string
  partido_id: Id | null
  botonera_ids: Id[]
  clips: Clip[]
  /** Nombre del archivo de video usado (el video no se sube: queda en el aparato). */
  video_nombre: string | null
  creado_en: string
}

const a = () => almacen()
const ahora = () => new Date().toISOString()

export const COLORES_BOTON = ['#2563eb', '#dc2626', '#16a34a', '#f59e0b', '#7c3aed', '#db2777', '#0891b2', '#ea580c', '#65a30d', '#475569']

// ============ Botoneras ============

export async function listarBotoneras(): Promise<Botonera[]> {
  return a()
    .filas<Botonera>('botoneras')
    .sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'))
}

export const obtenerBotonera = (id: Id) => a().fila<Botonera>('botoneras', id) ?? null

export interface DatosBoton {
  id?: Id
  nombre: string
  color?: string
  antes?: number | string
  despues?: number | string
  tecla?: string | null
}

function segundos(v: number | string | undefined, porDefecto: number, que: string): number {
  if (v === undefined || v === '') return porDefecto
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0 || n > 300) throw new ErrorUsuario(`Los segundos ${que} tienen que ser un número entre 0 y 300.`)
  return Math.round(n)
}

function validarBotonera(nombre: string, botones: DatosBoton[]): { nombre: string; botones: Boton[] } {
  const n = nombre.trim()
  if (!n) throw new ErrorUsuario('Escribí un nombre para la botonera.')
  const vistos = new Set<string>()
  const teclas = new Set<string>()
  const lista = botones
    .filter((b) => b.nombre.trim())
    .map((b, i): Boton => {
      const nombreB = b.nombre.trim()
      if (vistos.has(nombreB.toLowerCase())) throw new ErrorUsuario(`El botón «${nombreB}» está repetido.`)
      vistos.add(nombreB.toLowerCase())
      const tecla = b.tecla?.trim().toLowerCase().slice(0, 1) || null
      if (tecla && teclas.has(tecla)) throw new ErrorUsuario(`La tecla «${tecla.toUpperCase()}» está en dos botones.`)
      if (tecla === ' ') throw new ErrorUsuario('La barra espaciadora está reservada para pausar.')
      if (tecla) teclas.add(tecla)
      return {
        id: b.id ?? nuevoId(),
        nombre: nombreB,
        color: b.color || COLORES_BOTON[i % COLORES_BOTON.length],
        antes: segundos(b.antes, 10, 'para atrás'),
        despues: segundos(b.despues, 5, 'para adelante'),
        tecla,
      }
    })
  if (!lista.length) throw new ErrorUsuario('Agregá al menos un botón.')
  return { nombre: n, botones: lista }
}

export async function crearBotonera(nombre: string, botones: DatosBoton[]): Promise<Id> {
  const v = validarBotonera(nombre, botones)
  const b: Botonera = { id: nuevoId(), ...v, creado_en: ahora() }
  await a().aplicar([{ tabla: 'botoneras', fila: b as unknown as Fila }])
  return b.id
}

export async function actualizarBotonera(id: Id, nombre: string, botones: DatosBoton[]): Promise<void> {
  const b = obtenerBotonera(id)
  if (!b) throw new ErrorUsuario('La botonera no existe.')
  await a().aplicar([{ tabla: 'botoneras', fila: { ...b, ...validarBotonera(nombre, botones) } as unknown as Fila }])
}

export async function eliminarBotonera(id: Id): Promise<void> {
  // Los análisis guardan el nombre y color de cada clip, así que no se pierde nada.
  await a().aplicar([{ tabla: 'botoneras', borrar: id }])
}

/** Botoneras de ejemplo para empezar. */
export const EJEMPLOS: { nombre: string; botones: DatosBoton[] }[] = [
  {
    nombre: 'Fases del juego',
    botones: [
      { nombre: 'Ataque organizado', antes: 10, despues: 5, tecla: 'a' },
      { nombre: 'Transición ofensiva', antes: 8, despues: 6, tecla: 's' },
      { nombre: 'Defensa organizada', antes: 10, despues: 5, tecla: 'd' },
      { nombre: 'Transición defensiva', antes: 8, despues: 6, tecla: 'f' },
      { nombre: 'Pelota parada a favor', antes: 5, despues: 10, tecla: 'g' },
      { nombre: 'Pelota parada en contra', antes: 5, despues: 10, tecla: 'h' },
    ],
  },
  {
    nombre: 'Presión y salida',
    botones: [
      { nombre: 'Presión alta', antes: 6, despues: 6, tecla: 'q' },
      { nombre: 'Recuperación alta', antes: 8, despues: 4, tecla: 'w' },
      { nombre: 'Salida limpia', antes: 4, despues: 10, tecla: 'e' },
      { nombre: 'Pérdida en salida', antes: 8, despues: 6, tecla: 'r' },
      { nombre: 'Juego directo', antes: 4, despues: 8, tecla: 't' },
    ],
  },
]

// ============ Análisis ============

export async function listarAnalisis(): Promise<Analisis[]> {
  return a()
    .filas<Analisis>('analisis')
    .sort((x, y) => y.creado_en.localeCompare(x.creado_en))
}

export const obtenerAnalisis = (id: Id) => a().fila<Analisis>('analisis', id) ?? null

export async function crearAnalisis(d: { nombre: string; partido_id: Id | null; botonera_ids: Id[] }): Promise<Id> {
  const nombre = d.nombre.trim()
  if (!nombre) throw new ErrorUsuario('Escribí un nombre para el análisis.')
  if (!d.botonera_ids.length) throw new ErrorUsuario('Elegí al menos una botonera.')
  const an: Analisis = {
    id: nuevoId(),
    nombre,
    partido_id: d.partido_id || null,
    botonera_ids: d.botonera_ids,
    clips: [],
    video_nombre: null,
    creado_en: ahora(),
  }
  await guardar(an)
  return an.id
}

async function guardar(an: Analisis) {
  await a().aplicar([{ tabla: 'analisis', fila: { ...an, clips: ordenarClips(an.clips) } as unknown as Fila }])
}

function exigir(id: Id): Analisis {
  const an = obtenerAnalisis(id)
  if (!an) throw new ErrorUsuario('El análisis no existe.')
  return an
}

export async function actualizarAnalisis(id: Id, d: Partial<Pick<Analisis, 'nombre' | 'partido_id' | 'botonera_ids' | 'video_nombre'>>) {
  const an = exigir(id)
  if (d.nombre !== undefined && !d.nombre.trim()) throw new ErrorUsuario('Escribí un nombre para el análisis.')
  await guardar({ ...an, ...d, nombre: (d.nombre ?? an.nombre).trim() })
}

export async function eliminarAnalisis(id: Id): Promise<void> {
  await a().aplicar([{ tabla: 'analisis', borrar: id }])
}

export const ordenarClips = (clips: Clip[]) => [...clips].sort((x, y) => x.inicio - y.inicio || x.t - y.t)

/** Clip a partir de un toque: desde «antes» segundos antes hasta «despues» segundos después (nunca antes de 0). */
export function clipDeToque(b: Pick<Boton, 'nombre' | 'color' | 'antes' | 'despues'>, t: number, tiempo: Tiempo | null): Clip {
  const tt = Math.max(0, Math.round(t * 10) / 10)
  return {
    id: nuevoId(),
    nombre: b.nombre,
    color: b.color,
    t: tt,
    inicio: Math.max(0, tt - b.antes),
    fin: tt + b.despues,
    tiempo,
    nota: null,
  }
}

export async function agregarClip(analisisId: Id, clip: Clip): Promise<void> {
  const an = exigir(analisisId)
  await guardar({ ...an, clips: [...an.clips, clip] })
}

export async function actualizarClip(analisisId: Id, clipId: Id, cambios: Partial<Omit<Clip, 'id'>>): Promise<void> {
  const an = exigir(analisisId)
  const clips = an.clips.map((c) => {
    if (c.id !== clipId) return c
    const n = { ...c, ...cambios }
    n.inicio = Math.max(0, Math.round(n.inicio * 10) / 10)
    n.fin = Math.round(n.fin * 10) / 10
    if (n.fin <= n.inicio) throw new ErrorUsuario('El final del clip tiene que ser después del inicio.')
    if (!n.nombre.trim()) throw new ErrorUsuario('La etiqueta no puede quedar vacía.')
    return n
  })
  await guardar({ ...an, clips })
}

export async function eliminarClip(analisisId: Id, clipId: Id): Promise<void> {
  const an = exigir(analisisId)
  await guardar({ ...an, clips: an.clips.filter((c) => c.id !== clipId) })
}

/** Cambia el nombre de toda una etiqueta (todos sus clips). Si ya existe otra con ese nombre, se juntan. */
export async function renombrarEtiqueta(analisisId: Id, nombre: string, nuevo: string, color?: string): Promise<void> {
  const an = exigir(analisisId)
  const n = nuevo.trim()
  if (!n) throw new ErrorUsuario('La etiqueta no puede quedar vacía.')
  const existente = an.clips.find((c) => clave(c.nombre) === clave(n) && clave(c.nombre) !== clave(nombre))
  await guardar({
    ...an,
    clips: an.clips.map((c) => (clave(c.nombre) === clave(nombre) ? { ...c, nombre: existente?.nombre ?? n, color: existente?.color ?? color ?? c.color } : c)),
  })
}

/** Une los clips de una etiqueta que se pisan (o se tocan) en uno solo. */
export async function unirSuperpuestos(analisisId: Id, nombre: string): Promise<number> {
  const an = exigir(analisisId)
  const propios = ordenarClips(an.clips.filter((c) => clave(c.nombre) === clave(nombre)))
  const unidos = unir(propios)
  await guardar({ ...an, clips: [...an.clips.filter((c) => clave(c.nombre) !== clave(nombre)), ...unidos] })
  return propios.length - unidos.length
}

// ============ Agrupar ============

const clave = (s: string) => s.trim().toLowerCase()

export function unir(clips: Clip[]): Clip[] {
  const r: Clip[] = []
  for (const c of ordenarClips(clips)) {
    const ult = r[r.length - 1]
    if (ult && c.inicio <= ult.fin) {
      ult.fin = Math.max(ult.fin, c.fin)
      if (c.nota) ult.nota = ult.nota ? `${ult.nota} · ${c.nota}` : c.nota
    } else r.push({ ...c })
  }
  return r
}

export interface Grupo {
  nombre: string
  color: string
  clips: Clip[]
  /** Duración total en segundos. */
  duracion: number
  /** Cuántos clips se pisan con el anterior de la misma etiqueta. */
  superpuestos: number
}

/** Los clips agrupados por etiqueta (las iguales juntas), en el orden de la botonera y después por cantidad. */
export function agrupar(clips: Clip[], orden: string[] = []): Grupo[] {
  const m = new Map<string, Grupo>()
  for (const c of ordenarClips(clips)) {
    const k = clave(c.nombre)
    const g = m.get(k) ?? { nombre: c.nombre, color: c.color, clips: [], duracion: 0, superpuestos: 0 }
    const ult = g.clips[g.clips.length - 1]
    if (ult && c.inicio <= ult.fin) g.superpuestos++
    g.clips.push(c)
    g.duracion += c.fin - c.inicio
    m.set(k, g)
  }
  const pos = (n: string) => {
    const i = orden.findIndex((o) => clave(o) === clave(n))
    return i < 0 ? 999 : i
  }
  return [...m.values()].sort((x, y) => pos(x.nombre) - pos(y.nombre) || y.clips.length - x.clips.length)
}

export function formatoSegundos(s: number): string {
  const t = Math.max(0, Math.floor(s))
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const ss = t % 60
  const mm = h ? String(m).padStart(2, '0') : String(m).padStart(2, '0')
  return `${h ? h + ':' : ''}${mm}:${String(ss).padStart(2, '0')}`
}

/** Lista de clips para llevar a otro programa (una fila por clip). */
export function clipsComoTexto(an: Analisis): string {
  const filas = [['Etiqueta', 'Inicio', 'Fin', 'Duración (s)', 'Tiempo', 'Nota']]
  for (const c of ordenarClips(an.clips)) {
    filas.push([c.nombre, formatoSegundos(c.inicio), formatoSegundos(c.fin), String(Math.round(c.fin - c.inicio)), c.tiempo ?? '', c.nota ?? ''])
  }
  return filas.map((f) => f.map((x) => (/[",;\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x)).join(';')).join('\n')
}
