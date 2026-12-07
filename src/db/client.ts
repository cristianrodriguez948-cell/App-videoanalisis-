import { PGlite } from '@electric-sql/pglite'
import { migraciones } from './migrations'

/** Lo mínimo que la app necesita de una base de datos PostgreSQL. */
export interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>
  exec(sql: string): Promise<unknown>
  transaction<T>(fn: (tx: Pick<Db, 'query' | 'exec'>) => Promise<T>): Promise<T>
}

export type Tx = Pick<Db, 'query' | 'exec'>

const NOMBRE_BASE = 'idb://videoanalisis'

let instancia: Promise<Db> | null = null

/** Aplica las migraciones pendientes en orden. */
export async function migrar(db: Db): Promise<void> {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_version (
    version integer PRIMARY KEY,
    aplicada_en timestamptz NOT NULL DEFAULT now()
  )`)
  const { rows } = await db.query<{ v: number | null }>('SELECT max(version) AS v FROM schema_version')
  const actual = rows[0]?.v ?? 0
  for (const m of migraciones) {
    if (m.version <= actual) continue
    await db.transaction(async (tx) => {
      await tx.exec(m.sql)
      await tx.query('INSERT INTO schema_version (version) VALUES ($1)', [m.version])
    })
  }
}

async function crear(dataDir?: string): Promise<Db> {
  const pg = new PGlite(dataDir)
  await pg.waitReady
  const db = pg as unknown as Db
  await migrar(db)
  return db
}

/** Base de datos de la aplicación (persistida en el navegador). */
export function getDb(): Promise<Db> {
  if (!instancia) {
    // Pedir al navegador que no borre estos datos para liberar espacio.
    if (typeof navigator !== 'undefined') navigator.storage?.persist?.().catch(() => {})
    instancia = crear(NOMBRE_BASE)
  }
  return instancia
}

/** Solo para pruebas: base en memoria, vacía y migrada. */
export async function usarBaseEnMemoria(): Promise<Db> {
  const db = crear()
  instancia = db
  return db
}
