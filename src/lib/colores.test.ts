import { expect, it } from 'vitest'
import { colorSobreCesped } from './colores'

it('cambia los colores que no se ven sobre la cancha', () => {
  expect(colorSobreCesped('#17633b')).toBe('#b91c1c')
  expect(colorSobreCesped('#16a34a')).toBe('#b91c1c')
  expect(colorSobreCesped('#1d4ed8')).toBe('#1d4ed8')
  expect(colorSobreCesped(null)).toBe('#b91c1c')
})
