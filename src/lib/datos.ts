import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

// Versión global de los datos: cualquier cambio la incrementa y todas las pantallas se recargan solas.
let version = 0
const suscriptores = new Set<() => void>()

export function invalidarDatos() {
  version++
  suscriptores.forEach((f) => f())
}

function suscribir(f: () => void) {
  suscriptores.add(f)
  return () => suscriptores.delete(f)
}

export interface EstadoDatos<T> {
  datos: T | undefined
  cargando: boolean
  error: Error | null
}

/** Ejecuta una consulta y la repite cuando cambian las dependencias o los datos de la app. */
export function useDatos<T>(consulta: () => Promise<T>, deps: unknown[]): EstadoDatos<T> {
  const v = useSyncExternalStore(suscribir, () => version)
  const [estado, setEstado] = useState<EstadoDatos<T>>({ datos: undefined, cargando: true, error: null })

  useEffect(() => {
    let vigente = true
    setEstado((e) => ({ ...e, cargando: true }))
    consulta().then(
      (datos) => vigente && setEstado({ datos, cargando: false, error: null }),
      (error: Error) => vigente && setEstado((e) => ({ ...e, cargando: false, error })),
    )
    return () => {
      vigente = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, v])

  return estado
}

/** Para guardar cambios: ejecuta la acción, refresca los datos y devuelve el error (si hubo) en texto. */
export function useAccion() {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ejecutar = useCallback(async <T,>(accion: () => Promise<T>): Promise<T | undefined> => {
    setOcupado(true)
    setError(null)
    try {
      const r = await accion()
      invalidarDatos()
      return r
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      return undefined
    } finally {
      setOcupado(false)
    }
  }, [])

  return { ejecutar, ocupado, error, limpiarError: () => setError(null) }
}
