import { getDb } from '../db/client'
import { migraciones } from '../db/migrations'
import { ErrorUsuario, traducirError } from './errores'

/** Tablas en orden de dependencias (padres primero). */
const TABLAS = [
  'temporada',
  'equipo',
  'campeonato',
  'campeonato_equipo',
  'jugador',
  'plantilla',
  'tecnico',
  'tecnico_equipo',
  'origen_jugada',
  'partido',
  'alineacion',
  'evento',
] as const

export interface Respaldo {
  aplicacion: 'videoanalisis'
  version_esquema: number
  creado_en: string
  datos: Record<string, unknown[]>
}

export async function exportarRespaldo(): Promise<Respaldo> {
  const db = await getDb()
  const datos: Record<string, unknown[]> = {}
  for (const t of TABLAS) {
    const { rows } = await db.query<{ d: unknown[] }>(`SELECT coalesce(json_agg(x), '[]'::json) AS d FROM ${t} x`)
    datos[t] = rows[0].d
  }
  return {
    aplicacion: 'videoanalisis',
    version_esquema: migraciones[migraciones.length - 1].version,
    creado_en: new Date().toISOString(),
    datos,
  }
}

/** Reemplaza TODOS los datos actuales por los del respaldo. */
export async function importarRespaldo(r: Respaldo): Promise<void> {
  if (r?.aplicacion !== 'videoanalisis' || typeof r.datos !== 'object') {
    throw new ErrorUsuario('El archivo no es un respaldo válido de esta aplicación.')
  }
  const actual = migraciones[migraciones.length - 1].version
  if (r.version_esquema > actual) {
    throw new ErrorUsuario('El respaldo es de una versión más nueva de la aplicación. Actualizá la aplicación primero.')
  }
  const db = await getDb()
  try {
    await db.transaction(async (tx) => {
      for (const t of [...TABLAS].reverse()) await tx.exec(`DELETE FROM ${t}`)
      for (const t of TABLAS) {
        const filas = r.datos[t] ?? []
        if (!filas.length) continue
        await tx.query(`INSERT INTO ${t} SELECT * FROM json_populate_recordset(null::${t}, $1::json)`, [
          JSON.stringify(filas),
        ])
      }
    })
  } catch (e) {
    throw traducirError(e)
  }
}
