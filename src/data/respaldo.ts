import { almacen, TABLAS, type Cambio, type Fila, type Tabla } from '../db/almacen'
import { ErrorUsuario } from './errores'

export const VERSION_DATOS = 1

export interface Respaldo {
  aplicacion: 'videoanalisis'
  version_datos: number
  creado_en: string
  datos: Partial<Record<Tabla, Fila[]>>
}

export function exportarRespaldo(): Respaldo {
  return {
    aplicacion: 'videoanalisis',
    version_datos: VERSION_DATOS,
    creado_en: new Date().toISOString(),
    datos: almacen().exportar(),
  }
}

/** Reemplaza TODOS los datos actuales por los del respaldo. */
export async function importarRespaldo(r: Respaldo): Promise<void> {
  if (r?.aplicacion !== 'videoanalisis' || typeof r.datos !== 'object' || r.datos === null) {
    throw new ErrorUsuario('El archivo no es un respaldo válido de esta aplicación.')
  }
  if ((r.version_datos ?? 0) > VERSION_DATOS) {
    throw new ErrorUsuario('El respaldo es de una versión más nueva de la aplicación.')
  }
  const a = almacen()
  const cambios: Cambio[] = []
  for (const t of TABLAS) {
    const nuevas = (r.datos[t] ?? []).filter((f): f is Fila => !!f && typeof f.id === 'string')
    const ids = new Set(nuevas.map((f) => f.id))
    for (const f of a.filas<Fila>(t)) if (!ids.has(f.id)) cambios.push({ tabla: t, borrar: f.id })
    for (const f of nuevas) cambios.push({ tabla: t, fila: f })
  }
  await a.aplicar(cambios)
}
