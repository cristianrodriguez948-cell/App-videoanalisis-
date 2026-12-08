import { describe, expect, it } from 'vitest'
import { ajustar, cronometroNuevo, empezarTiempo, fijar, formatoReloj, leerReloj, marchar, minutoDe, pausar, segundosActuales } from './cronometro'

describe('cronómetro en vivo', () => {
  it('corre, pausa y sigue sin perder tiempo', () => {
    let c = marchar(cronometroNuevo(), 1_000)
    expect(segundosActuales(c, 1_000 + 754_000)).toBe(754) // 12:34
    c = pausar(c, 1_000 + 754_000)
    expect(segundosActuales(c, 9_999_999)).toBe(754) // en pausa no avanza
    c = marchar(c, 2_000_000)
    expect(segundosActuales(c, 2_000_000 + 10_000)).toBe(764)
    expect(minutoDe(764)).toBe(12)
    expect(formatoReloj(764)).toBe('12:44')
  })
  it('el segundo tiempo arranca en 45:00 y en pausa', () => {
    const c = empezarTiempo('2T')
    expect(c).toEqual({ tiempo: '2T', segundos: 2700, desde: null })
    expect(minutoDe(segundosActuales(c))).toBe(45)
  })
  it('se ajusta para emparejar con el video', () => {
    const c = marchar(cronometroNuevo(), 0)
    expect(segundosActuales(ajustar(c, 60, 30_000), 30_000)).toBe(90)
    expect(segundosActuales(ajustar(c, -60, 30_000), 30_000)).toBe(0) // nunca negativo
    expect(segundosActuales(fijar(c, 600, 30_000), 40_000)).toBe(610)
  })
  it('entiende la hora escrita', () => {
    expect(leerReloj('12')).toBe(720)
    expect(leerReloj('12:30')).toBe(750)
    expect(leerReloj('45.05')).toBe(2705)
    expect(leerReloj('12:75')).toBeNull()
    expect(leerReloj('hola')).toBeNull()
  })
})
