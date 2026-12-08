import { beforeEach, describe, expect, it } from 'vitest'
import { almacen, iniciarAlmacen, persistenciaEnMemoria } from '../db/almacen'
import { borrarDatosAzar, cargarDatosAzar, golesDeNotas, partidosConAzar } from './datosAzar'
import { contadoresPartido } from './estadisticas'
import * as pa from './partidos'
import * as repo from './repo'

beforeEach(async () => {
  await iniciarAlmacen(persistenciaEnMemoria())
})

describe('goles en las notas', () => {
  it('lee goleadores, minutos, adicionados, penales y goles en contra', () => {
    const g = golesDeNotas('Goles: Santiago Milano 37, Diego Zabala 81, 45+2pen; Juan Pérez 90+3og', 3, 1)!
    expect(g.local.map((x) => [x.nombre, x.minuto, x.tiempo, x.penal])).toEqual([
      ['Santiago Milano', 37, '1T', false],
      ['Diego Zabala', 81, '2T', false],
      ['Diego Zabala', 47, '1T', true],
    ])
    expect(g.visitante[0]).toMatchObject({ nombre: 'Juan Pérez', minuto: 93, tiempo: '2T', en_contra: true })
    // Un solo lado: es del equipo que hizo goles
    expect(golesDeNotas('Goles: Douglas Arezo 89', 0, 1)!.visitante).toHaveLength(1)
    // Si no cierra con el resultado, no se usa
    expect(golesDeNotas('Goles: Douglas Arezo 89', 2, 0)).toBeNull()
  })
})

describe('datos de prueba', () => {
  it('respeta el resultado y los goleadores, es coherente y se puede borrar', async () => {
    const t = await repo.crearTemporada({ nombre: '2026', anio: 2026 })
    const nac = await repo.crearEquipo({ nombre: 'Nacional' })
    const pen = await repo.crearEquipo({ nombre: 'Peñarol' })
    for (const [eq, pref] of [[nac, 'N'], [pen, 'P']] as const) {
      for (let i = 1; i <= 22; i++) await repo.agregarAPlantilla(eq, t, { nombre: `${pref}${i}`, apellido: `Apellido${pref}${i} Segundo` }, { numero: i })
    }
    const c = await repo.crearCampeonato({ temporada_id: t, nombre: 'Clausura', tipo: 'liga', equipo_ids: [nac, pen] })
    const id = await pa.crearPartido({
      campeonato_id: c, fecha: '2026-09-01', equipo_local_id: nac, equipo_visitante_id: pen,
      goles_local: 2, goles_visitante: 1, notas: 'Goles: N9 ApellidoN9 Segundo 12, 70pen; P10 ApellidoP10 Segundo 45+1',
    })
    const sinTocar = await pa.crearPartido({ campeonato_id: c, fecha: '2026-09-08', equipo_local_id: pen, equipo_visitante_id: nac, goles_local: 0, goles_visitante: 0 })
    await pa.agregarEvento(sinTocar, { tipo: 'situacion_clara', equipo_id: pen, minuto: 5, tiempo: '1T', jugador_id: null, origen_ids: [] })

    expect(await cargarDatosAzar()).toBe(1)
    const p = (await pa.obtenerPartido(id))!
    expect(p.datos_azar).toBe(true)
    expect(pa.golesSegunEventos(p)).toEqual({ local: 2, visitante: 1 })
    expect(pa.avisoConsistencia(p)).toBeNull()
    const goles = p.eventos.filter((e) => e.tipo === 'remate' && e.resultado === 'gol')
    const nombre = (id: string | null) => almacen().fila<{ nombre: string }>('jugadores', id)?.nombre
    expect(goles.map((e) => [nombre(e.jugador_id), e.minuto, e.tiempo])).toEqual([
      ['N9', 12, '1T'],
      ['P10', 46, '1T'],
      ['N9', 70, '2T'],
    ])
    const penal = goles.find((e) => e.minuto === 70)!
    expect(penal.tipo === 'remate' && penal.origen_ids).toEqual(['penal'])
    // Alineaciones completas, con el goleador entre los titulares
    expect(p.alineaciones[nac].titulares.filter(Boolean)).toHaveLength(11)
    expect(p.alineaciones[nac].titulares).toContain(goles[0].jugador_id)
    expect(p.alineaciones[nac].titulares[0]).toBe(
      almacen().filas<{ id: string; nombre: string }>('jugadores').find((j) => j.nombre === 'N1')!.id,
    )
    // Cada remate afuera genera un saque de arco del rival
    const { favor, contra } = contadoresPartido(p, nac)
    expect(contra.saques_arco).toBeGreaterThanOrEqual(favor.afuera)
    expect(favor.laterales).toBeGreaterThanOrEqual(12)
    expect(favor.remates).toBeGreaterThan(favor.goles)
    // El partido con algo cargado a mano no se tocó
    expect((await pa.obtenerPartido(sinTocar))!.eventos).toHaveLength(1)

    expect(await borrarDatosAzar()).toBe(1)
    const vacio = (await pa.obtenerPartido(id))!
    expect(vacio.eventos).toEqual([])
    expect(vacio.datos_azar).toBe(false)
    expect(partidosConAzar()).toHaveLength(0)
    expect(vacio.goles_local).toBe(2)
  })
})
