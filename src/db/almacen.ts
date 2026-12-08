/**
 * Almacenamiento de los datos.
 *
 * Toda la información vive en colecciones de documentos JSON. La app trabaja
 * sobre una copia en memoria (rápida para consultar y calcular estadísticas)
 * y cada cambio se escribe en el almacenamiento persistente:
 *  - en Claude: la base de datos del artifact (se ve igual desde la compu y la tablet);
 *  - en pruebas: memoria.
 */

export const TABLAS = [
  'temporadas',
  'campeonatos',
  'equipos',
  'jugadores',
  'plantillas',
  'tecnicos',
  'asignaciones',
  'origenes',
  'partidos',
  'botoneras',
  'analisis',
] as const

export type Tabla = (typeof TABLAS)[number]

export interface Fila {
  id: string
  [k: string]: unknown
}

export type Cambio = { tabla: Tabla; fila: Fila } | { tabla: Tabla; borrar: string }

export interface Persistencia {
  /** Carga todo y avisa cuando otro dispositivo cambia algo. */
  conectar(alCambiar: (tabla: Tabla, filas: Fila[]) => void): Promise<Record<Tabla, Fila[]>>
  escribir(tabla: Tabla, fila: Fila): Promise<void>
  borrar(tabla: Tabla, id: string): Promise<void>
}

export class Almacen {
  private datos = new Map<Tabla, Map<string, Fila>>()
  private oyentes = new Set<() => void>()
  /** Cola de escrituras pendientes (una a la vez). */
  private cola: Promise<void> = Promise.resolve()
  private persistencia: Persistencia

  constructor(persistencia: Persistencia) {
    this.persistencia = persistencia
    for (const t of TABLAS) this.datos.set(t, new Map())
  }

  async iniciar(): Promise<void> {
    const inicial = await this.persistencia.conectar((tabla, filas) => {
      this.datos.set(tabla, new Map(filas.map((f) => [f.id, f])))
      this.avisar()
    })
    for (const t of TABLAS) this.datos.set(t, new Map((inicial[t] ?? []).map((f) => [f.id, f])))
  }

  alCambiar(f: () => void): () => void {
    this.oyentes.add(f)
    return () => this.oyentes.delete(f)
  }

  private avisar() {
    this.oyentes.forEach((f) => f())
  }

  filas<T>(tabla: Tabla): T[] {
    return [...this.datos.get(tabla)!.values()] as unknown as T[]
  }

  fila<T>(tabla: Tabla, id: string | null | undefined): T | undefined {
    if (!id) return undefined
    return this.datos.get(tabla)!.get(id) as unknown as T | undefined
  }

  /**
   * Aplica varios cambios: primero en memoria (la pantalla se actualiza al instante)
   * y después en el almacenamiento persistente. Las validaciones se hacen antes de llamar.
   */
  async aplicar(cambios: Cambio[]): Promise<void> {
    for (const c of cambios) {
      const m = this.datos.get(c.tabla)!
      if ('fila' in c) m.set(c.fila.id, structuredClone(c.fila))
      else m.delete(c.borrar)
    }
    this.avisar()
    // Las escrituras van de a una, en orden: así nunca hay dos a la vez sobre el mismo
    // documento y no se superan los límites de la base al restaurar muchos datos.
    const tanda = this.cola
      .catch(() => {})
      .then(async () => {
        for (const c of cambios) {
          if ('fila' in c) await this.persistencia.escribir(c.tabla, JSON.parse(JSON.stringify(c.fila)))
          else await this.persistencia.borrar(c.tabla, c.borrar)
        }
      })
    this.cola = tanda
    await tanda
  }

  /** Copia de todo (para respaldo). */
  exportar(): Record<Tabla, Fila[]> {
    return Object.fromEntries(TABLAS.map((t) => [t, this.filas<Fila>(t)])) as Record<Tabla, Fila[]>
  }
}

// ---------------- Persistencias ----------------

/** En memoria: para pruebas. */
export function persistenciaEnMemoria(inicial?: Partial<Record<Tabla, Fila[]>>): Persistencia {
  const datos = new Map<Tabla, Map<string, Fila>>(
    TABLAS.map((t) => [t, new Map((inicial?.[t] ?? []).map((f) => [f.id, f]))]),
  )
  return {
    async conectar() {
      return Object.fromEntries(TABLAS.map((t) => [t, [...datos.get(t)!.values()]])) as Record<Tabla, Fila[]>
    },
    async escribir(t, f) {
      datos.get(t)!.set(f.id, f)
    },
    async borrar(t, id) {
      datos.get(t)!.delete(id)
    },
  }
}

// Tipos mínimos de la base de datos de Claude que usamos.
interface DocSnap {
  id: string
  data(): Record<string, unknown> | undefined
}
interface QuerySnap {
  docs: DocSnap[]
  metadata: { fromCache: boolean }
}
interface DbError {
  code: string
  message: string
}
interface ClaudeDb {
  collection(path: string): {
    doc(id: string): { set(d: Record<string, unknown>): Promise<void>; delete(): Promise<void> }
    onSnapshot(next: (s: QuerySnap) => void, error?: (e: DbError) => void): () => void
  }
}

export class ErrorAlmacen extends Error {}

function mensajeError(e: unknown): string {
  const code = (e as DbError)?.code
  if (code === 'quota_exceeded') return 'Se llenó el espacio de almacenamiento. Avisale a Claude para reorganizar los datos.'
  if (code === 'resource_exhausted') return 'Demasiados cambios seguidos. Esperá unos segundos y volvé a intentar.'
  if (code === 'invalid_argument') return 'No tenés permiso para guardar cambios en esta app (o el dato es inválido).'
  return 'No se pudo guardar. Revisá la conexión a internet y volvé a intentar.'
}

/** Base de datos del artifact de Claude: los datos quedan en la cuenta y se ven en todos los dispositivos. */
export function persistenciaClaude(db: ClaudeDb): Persistencia {
  return {
    conectar(alCambiar) {
      return new Promise((resolve, reject) => {
        const inicial: Partial<Record<Tabla, Fila[]>> = {}
        let pendientes = TABLAS.length
        let listo = false
        const timer = setTimeout(() => {
          if (!listo) reject(new ErrorAlmacen('No se pudieron leer los datos. Revisá la conexión a internet y volvé a abrir la app.'))
        }, 20000)
        for (const t of TABLAS) {
          let primera = true
          db.collection(t).onSnapshot(
            (snap) => {
              const filas = snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as Fila)
              if (primera && !snap.metadata.fromCache) {
                primera = false
                inicial[t] = filas
                if (--pendientes === 0) {
                  listo = true
                  clearTimeout(timer)
                  resolve(inicial as Record<Tabla, Fila[]>)
                }
              } else if (!primera) {
                alCambiar(t, filas)
              }
            },
            (e) => {
              if (!listo) {
                listo = true
                clearTimeout(timer)
                reject(new ErrorAlmacen(`No se pudieron leer los datos (${e.code}).`))
              }
            },
          )
        }
      })
    },
    async escribir(t, f) {
      const { id, ...resto } = f
      try {
        await db.collection(t).doc(id).set(resto)
      } catch (e) {
        if ((e as DbError)?.code === 'unavailable') {
          await new Promise((r) => setTimeout(r, 500 + Math.random() * 1000))
          try {
            return await db.collection(t).doc(id).set(resto)
          } catch (e2) {
            throw new ErrorAlmacen(mensajeError(e2))
          }
        }
        throw new ErrorAlmacen(mensajeError(e))
      }
    },
    async borrar(t, id) {
      try {
        await db.collection(t).doc(id).delete()
      } catch (e) {
        throw new ErrorAlmacen(mensajeError(e))
      }
    },
  }
}

// ---------------- Instancia de la app ----------------

let actual: Almacen | null = null

export function almacen(): Almacen {
  if (!actual) throw new Error('El almacenamiento no está iniciado.')
  return actual
}

export async function iniciarAlmacen(p: Persistencia): Promise<Almacen> {
  const a = new Almacen(p)
  await a.iniciar()
  actual = a
  return a
}

export function nuevoId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
}

/** En el navegador (localStorage): solo para probar la app fuera de Claude. */
export function persistenciaLocal(clave = 'videoanalisis'): Persistencia {
  const leer = (): Record<string, Record<string, Fila>> => {
    try {
      return JSON.parse(localStorage.getItem(clave) ?? '{}')
    } catch {
      return {}
    }
  }
  const escribirTodo = (d: Record<string, Record<string, Fila>>) => localStorage.setItem(clave, JSON.stringify(d))
  return {
    async conectar() {
      const d = leer()
      return Object.fromEntries(TABLAS.map((t) => [t, Object.values(d[t] ?? {})])) as Record<Tabla, Fila[]>
    },
    async escribir(t, f) {
      const d = leer()
      d[t] = { ...(d[t] ?? {}), [f.id]: f }
      escribirTodo(d)
    },
    async borrar(t, id) {
      const d = leer()
      if (d[t]) delete d[t][id]
      escribirTodo(d)
    },
  }
}
