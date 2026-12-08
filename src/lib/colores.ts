/** Colores de camiseta que se ven sobre el verde de la cancha. */
const CESPED = [31, 122, 73]

function rgb(hex: string): number[] | null {
  const h = hex.replace('#', '')
  if (!/^[0-9a-f]{6}$/i.test(h)) return null
  const n = parseInt(h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Si el color del equipo se confunde con el césped (verdes), usa uno que contraste. */
export function colorSobreCesped(color: string | null | undefined, reserva = '#b91c1c'): string {
  const c = color ? rgb(color) : null
  if (!c) return reserva
  const dist = Math.sqrt(c.reduce((s, v, i) => s + (v - CESPED[i]) ** 2, 0))
  const verde = c[1] > c[0] + 25 && c[1] > c[2] + 10
  return dist < 90 || verde ? reserva : color!
}
