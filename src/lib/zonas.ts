import type { Punto } from '../data/partidos'

/**
 * Las 18 zonas de la cancha: 6 franjas a lo largo × 3 a lo ancho.
 * Se numeran desde el arco propio: 1-2-3 es la franja del área propia y 16-17-18 la del área rival.
 * La 14 es la zona central justo afuera del área rival.
 * En cada franja, la primera es la de la izquierda del equipo que ataca (hacia la derecha: arriba).
 */
export const ZONAS = Array.from({ length: 18 }, (_, i) => i + 1)

export function zonaDe(p: Punto | null | undefined): number | null {
  if (!p) return null
  const fila = Math.min(5, Math.floor(p.x / (100 / 6)))
  const col = Math.min(2, Math.floor(p.y / (100 / 3)))
  return fila * 3 + col + 1
}

/** Rectángulo de una zona, en 0–100. */
export function rectZona(z: number) {
  const fila = Math.floor((z - 1) / 3)
  const col = (z - 1) % 3
  return { x: (fila * 100) / 6, y: (col * 100) / 3, ancho: 100 / 6, alto: 100 / 3 }
}

/** Lista de 19 ceros (posición 0 sin usar) para contar por zona. */
export const conteoZonas = () => Array<number>(19).fill(0)
