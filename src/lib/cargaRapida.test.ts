import { describe, expect, it } from 'vitest'
import { leerListaJugadores } from './cargaRapida'

describe('leerListaJugadores', () => {
  it('entiende los formatos habituales', () => {
    const f = leerListaJugadores(
      ['9 Luis Suárez', '10. Recoba, Álvaro', '1 Sergio Rochet GOL', '', '5\tArévalo Ríos\tEgidio\tVolante central', 'Juan Manuel Sanabria'].join('\n'),
      [{ id: 'x', nombre: 'Luis', apellido: 'Suarez' }],
    )
    expect(f.map(({ numero, nombre, apellido, posicion, jugador_id }) => ({ numero, nombre, apellido, posicion, jugador_id }))).toEqual([
      { numero: 9, nombre: 'Luis', apellido: 'Suárez', posicion: null, jugador_id: 'x' },
      { numero: 10, nombre: 'Álvaro', apellido: 'Recoba', posicion: null, jugador_id: null },
      { numero: 1, nombre: 'Sergio', apellido: 'Rochet', posicion: 'GOL', jugador_id: null },
      { numero: 5, nombre: 'Egidio', apellido: 'Arévalo Ríos', posicion: 'VOL', jugador_id: null },
      { numero: null, nombre: 'Juan Manuel', apellido: 'Sanabria', posicion: null, jugador_id: null },
    ])
  })

  it('marca las líneas incompletas', () => {
    expect(leerListaJugadores('7 Pérez', [])[0].error).toBe('Falta el nombre')
  })
})
