import { describe, expect, it } from 'vitest'
import { ajustar, cambiarVelocidad, textoVelocidad, cronometroNuevo, empezarTiempo, fijar, formatoReloj, leerReloj, marchar, minutoDe, pausar, segundosActuales } from './cronometro'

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
    expect(c).toEqual({ tiempo: '2T', segundos: 2700, desde: null, velocidad: 1 })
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
  it('corre más rápido o más lento sin saltos al cambiar la velocidad', () => {
    let c = marchar(cronometroNuevo(), 0)
    c = cambiarVelocidad(c, 2, 10_000) // 10 s a x1
    expect(segundosActuales(c, 20_000)).toBe(30) // + 10 s a x2
    c = cambiarVelocidad(c, 0.5, 20_000)
    expect(segundosActuales(c, 40_000)).toBe(40) // + 20 s a x0,5
    c = cambiarVelocidad(c, 0.05, 40_000)
    expect(segundosActuales(c, 140_000)).toBe(45) // + 100 s a x0,05
    c = pausar(c, 140_000)
    expect(segundosActuales(c, 999_000)).toBe(45)
    expect(c.velocidad).toBe(0.05)
    expect(textoVelocidad(0.05)).toBe('x0,05')
    expect(empezarTiempo('2T', 3).velocidad).toBe(3)
  })
})
