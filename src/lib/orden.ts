import { useMemo, useState } from 'react'

type Valor = string | number | null | undefined

/**
 * Ordenar una lista tocando los encabezados de la tabla.
 * Tocar la misma columna invierte el orden.
 */
export function useOrden<T, K extends string>(filas: T[], claves: Record<K, (x: T) => Valor>, inicial: { clave: NoInfer<K>; desc?: boolean }) {
  const [orden, setOrden] = useState(inicial)
  const ordenadas = useMemo(() => {
    const f = claves[orden.clave]
    const r = [...filas].sort((a, b) => {
      const x = f(a)
      const y = f(b)
      // Los vacíos siempre al final
      const vx = x === null || x === undefined || x === ''
      const vy = y === null || y === undefined || y === ''
      if (vx && vy) return 0
      if (x === null || x === undefined || x === '') return 1
      if (y === null || y === undefined || y === '') return -1
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es', { sensitivity: 'base' })
      return orden.desc ? -c : c
    })
    return r
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filas, orden])

  const columna = (clave: K) => ({
    orden: orden.clave === clave ? (orden.desc ? ('desc' as const) : ('asc' as const)) : null,
    onOrdenar: () => setOrden((o) => ({ clave, desc: o.clave === clave ? !o.desc : false })),
  })
  return { ordenadas, columna }
}
