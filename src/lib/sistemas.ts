import type { Punto } from '../data/partidos'

/** Sistemas tácticos disponibles (sin contar al golero). */
export const SISTEMAS = ['4-4-2', '4-3-3', '4-2-3-1', '4-1-4-1', '4-4-1-1', '4-3-1-2', '3-5-2', '3-4-3', '5-3-2', '5-4-1']

/**
 * Posiciones de los 11 titulares en la cancha para un sistema.
 * La cancha va de 0 a 100: x a lo largo (el equipo ataca hacia la derecha), y a lo ancho.
 * El primer puesto es el golero; en cada línea se va de derecha a izquierda.
 */
export function puestosSistema(sistema: string): Punto[] {
  const lineas = sistema.split('-').map(Number).filter((n) => n > 0)
  const puestos: Punto[] = [{ x: 6, y: 50 }]
  lineas.forEach((n, i) => {
    const x = lineas.length === 1 ? 50 : 24 + (i * (82 - 24)) / (lineas.length - 1)
    for (let k = 0; k < n; k++) puestos.push({ x, y: 100 - ((k + 1) * 100) / (n + 1) })
  })
  return puestos
}
