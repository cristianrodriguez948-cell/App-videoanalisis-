import { beforeEach, describe, expect, it } from 'vitest'
import { iniciarAlmacen, persistenciaEnMemoria } from '../db/almacen'
import { FILTRO_VACIO, estadisticasEquipo } from './estadisticas'
import { cada90, minutoAbsoluto, partidosDeJugador } from './jugadoresStats'
import * as pa from './partidos'
import * as repo from './repo'

beforeEach(async () => {
  await iniciarAlmacen(persistenciaEnMemoria())
})

describe('estadísticas por jugador', () => {
  it('minuto absoluto', () => {
    expect(minutoAbsoluto({ tiempo: '1T', minuto: 47 })).toBe(45)
    expect(minutoAbsoluto({ tiempo: '2T', minuto: 15 })).toBe(60)
    expect(minutoAbsoluto({ tiempo: '2T', minuto: 70 })).toBe(70)
    expect(minutoAbsoluto({ tiempo: '2T', minuto: 94 })).toBe(90)
  })

  it('minutos, goles, asistencias, jugadas y tarjetas', async () => {
    const t = await repo.crearTemporada({ nombre: '2026', anio: 2026 })
    const nac = await repo.crearEquipo({ nombre: 'Nacional' })
    const pen = await repo.crearEquipo({ nombre: 'Peñarol' })
    const ids: string[] = []
    for (let i = 1; i <= 14; i++) {
      await repo.agregarAPlantilla(nac, t, { nombre: `J${i}`, apellido: 'Nac' }, { numero: i })
    }
    const pl = await repo.listarPlantilla(nac, t)
    for (const it of pl) ids.push(it.jugador_id)
    const rival = await repo.agregarAPlantilla(pen, t, { nombre: 'R1', apellido: 'Pen' }, { numero: 4 })
    const c = await repo.crearCampeonato({ temporada_id: t, nombre: 'Clausura', tipo: 'liga', equipo_ids: [nac, pen] })
    const p = await pa.crearPartido({ campeonato_id: c, fecha: '2026-09-01', equipo_local_id: nac, equipo_visitante_id: pen, marcador_auto: true })
    await pa.guardarAlineacion(p, nac, { sistema: '4-4-2', titulares: ids.slice(0, 11), suplentes: ids.slice(11) })
    const [golero, , , , , , , , , nueve, diez, sup1] = ids
    const base = { minuto: 0, tiempo: '1T' as const }
    // Gol de nueve, asistencia de diez, con jugada dibujada
    await pa.agregarEvento(p, {
      ...base, minuto: 20, tipo: 'remate', equipo_id: nac, jugador_id: nueve, resultado: 'gol', ubicacion: null, pierna: 'cabeza', habil: null,
      origen_ids: [], asistencia_id: diez,
      jugada: [
        { tipo: 'pase', desde: { x: 70, y: 10 }, hasta: { x: 90, y: 50 }, jugador_id: diez },
        { tipo: 'remate', desde: { x: 90, y: 50 }, hasta: { x: 100, y: 50 }, jugador_id: nueve },
      ],
    })
    // Sale diez a los 60' (2T 15'), entra sup1; nueve se va expulsado a los 80'
    await pa.agregarEvento(p, { minuto: 15, tiempo: '2T', tipo: 'cambio', equipo_id: nac, jugador_id: diez, entra_id: sup1 })
    await pa.agregarEvento(p, { minuto: 80, tiempo: '2T', tipo: 'tarjeta', equipo_id: nac, jugador_id: nueve, color: 'roja' })
    await pa.agregarEvento(p, { minuto: 85, tiempo: '2T', tipo: 'gol_en_contra', equipo_id: nac, jugador_id: rival, origen_ids: [] })

    const est = await estadisticasEquipo(nac, FILTRO_VACIO)
    const de = (id: string) => est.jugadores.find((j) => j.jugador_id === id)!
    expect(de(nueve)).toMatchObject({ pj: 1, titular: 1, minutos: 80, goles: 1, goles_cabeza: 1, remates: 1, al_arco: 1, rojas: 1, participaciones: 1 })
    expect(de(diez)).toMatchObject({ minutos: 60, asistencias: 1, participaciones: 1 })
    expect(de(sup1)).toMatchObject({ pj: 1, titular: 0, entro: 1, minutos: 30 })
    expect(de(golero).minutos).toBe(90)
    // Los suplentes que no entraron no aparecen
    expect(est.jugadores.find((j) => j.jugador_id === ids[12])).toBeUndefined()
    expect(est.jugadores).toHaveLength(12)

    // Ficha del jugador
    const filas = await partidosDeJugador(nueve)
    expect(filas).toHaveLength(1)
    expect(filas[0]).toMatchObject({ gf: 2, gc: 0, local: true })
    expect(filas[0].presencia).toMatchObject({ titular: true, minutos: 80 })
    const r = await partidosDeJugador(rival)
    expect(r[0].stats.goles_en_contra).toBe(1)

    // Solo el segundo tiempo: diez jugó 15' (45-60), sup1 30', nueve 35' (45-80); el gol fue en el 1T
    const t2 = await estadisticasEquipo(nac, { ...FILTRO_VACIO, tiempo: '2T' })
    const de2 = (id: string) => t2.jugadores.find((j) => j.jugador_id === id)!
    expect(de2(diez).minutos).toBe(15)
    expect(de2(sup1).minutos).toBe(30)
    expect(de2(nueve)).toMatchObject({ minutos: 35, goles: 0, rojas: 1 })
    expect(t2.favor.goles).toBe(1) // solo el gol en contra del 2T
    expect(t2.totales.gf).toBe(2) // el resultado no cambia
    const t1 = await estadisticasEquipo(nac, { ...FILTRO_VACIO, tiempo: '1T' })
    expect(t1.favor).toMatchObject({ goles: 1, remates: 1, rojas: 0 })
    expect(t1.jugadores.find((j) => j.jugador_id === sup1)).toBeUndefined()
    expect(t1.jugadores.find((j) => j.jugador_id === nueve)!.minutos).toBe(45)

    expect(cada90(1, 45)).toBeNull()
    expect(cada90(2, 180)).toBe(1)
  })
})
