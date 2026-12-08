import { beforeEach, describe, expect, it } from 'vitest'
import { iniciarAlmacen, persistenciaEnMemoria } from '../db/almacen'
import { FILTRO_VACIO, estadisticasEquipo } from './estadisticas'
import * as pa from './partidos'
import { bandaDe, porTramo, tramoDe } from './patrones'
import * as repo from './repo'

beforeEach(async () => {
  await iniciarAlmacen(persistenciaEnMemoria({ origenes: [{ id: 'centro', nombre: 'Centro', es_sistema: true, activo: true, orden: 1 }] }))
})

describe('tramos y bandas', () => {
  it('ubica cada evento en su tramo de 15 minutos', () => {
    expect(tramoDe({ tiempo: '1T', minuto: 3 })).toBe(0)
    expect(tramoDe({ tiempo: '1T', minuto: 47 })).toBe(2)
    expect(tramoDe({ tiempo: '2T', minuto: 50 })).toBe(3)
    expect(tramoDe({ tiempo: '2T', minuto: 20 })).toBe(4) // 2T 20' = 65'
    expect(tramoDe({ tiempo: '2T', minuto: 93 })).toBe(5)
    expect(tramoDe({ tiempo: '1T', minuto: null })).toBeNull()
  })
  it('banda según el ancho (arriba es la izquierda del que ataca)', () => {
    expect(bandaDe({ x: 80, y: 10 })).toBe('izquierda')
    expect(bandaDe({ x: 80, y: 50 })).toBe('centro')
    expect(bandaDe({ x: 80, y: 90 })).toBe('derecha')
  })
})

describe('lo que se repite', () => {
  it('detecta momento, zona, banda y origen de los goles en contra, y patrones repetidos', async () => {
    const t = await repo.crearTemporada({ nombre: '2026', anio: 2026 })
    const nac = await repo.crearEquipo({ nombre: 'Nacional' })
    const pen = await repo.crearEquipo({ nombre: 'Peñarol' })
    const c = await repo.crearCampeonato({ temporada_id: t, nombre: 'Clausura', tipo: 'liga', equipo_ids: [nac, pen] })
    for (let i = 0; i < 3; i++) {
      const id = await pa.crearPartido({ campeonato_id: c, fecha: `2026-09-0${i + 1}`, equipo_local_id: nac, equipo_visitante_id: pen, marcador_auto: true })
      // El rival hace un gol por partido: 2T 80', desde la zona 13, por su banda izquierda
      await pa.agregarEvento(id, {
        tipo: 'remate', equipo_id: pen, minuto: 80, tiempo: '2T', jugador_id: null, resultado: 'gol', ubicacion: { x: 75, y: 20 },
        jugada: [], pierna: null, habil: null, origen_ids: ['centro'], asistencia_id: null,
      })
      await pa.agregarEvento(id, {
        tipo: 'remate', equipo_id: pen, minuto: 30, tiempo: '1T', jugador_id: null, resultado: 'afuera', ubicacion: { x: 75, y: 25 },
        jugada: [], pierna: null, habil: null, origen_ids: [], asistencia_id: null,
      })
      const pt = await pa.agregarPatron(id, 'Pérdida en salida')
      await pa.agregarEvento(id, { tipo: 'patron', patron_id: pt, equipo_id: nac, minuto: 10, tiempo: '1T', jugador_id: null, ubicacion: null, nota: null })
    }
    const e = await estadisticasEquipo(nac, FILTRO_VACIO)
    const textos = e.avisos.map((a) => a.texto).join('\n')
    expect(textos).toMatch(/Lleva 3 partidos sin ganar/)
    expect(textos).toMatch(/100% de los goles en contra \(3 de 3\) llegaron entre el 75' y el 90'/)
    expect(textos).toMatch(/En 3 de 3 partidos le remataron desde la zona 13/)
    expect(textos).toMatch(/remates del rival nacen por su banda izquierda \(nuestro lado derecho\)/)
    expect(textos).toMatch(/goles en contra llegaron por centro/)
    expect(textos).toMatch(/«Pérdida en salida» apareció en 3 partidos \(3 veces\)/)
    expect(e.patrones[0]).toMatchObject({ nombre: 'Pérdida en salida', partidos: 3, favor: 3, contra: 0 })
    expect(e.metricas.map((m) => m.nombre)).toContain('Pérdida en salida')

    const ultimos = await estadisticasEquipo(nac, { ...FILTRO_VACIO, ultimos: 2 })
    expect(ultimos.partidos.map((p) => p.fecha)).toEqual(['2026-09-03', '2026-09-02'])
  })
})

describe('pelota parada por tipo (laterales y saques de arco)', () => {
  it('cuenta laterales y saques de arco, los separa por tipo y avisa si el rival saca peligro', async () => {
    const t = await repo.crearTemporada({ nombre: '2026', anio: 2026 })
    const nac = await repo.crearEquipo({ nombre: 'Nacional' })
    const pen = await repo.crearEquipo({ nombre: 'Peñarol' })
    const c = await repo.crearCampeonato({ temporada_id: t, nombre: 'Clausura', tipo: 'liga', equipo_ids: [nac, pen] })
    const id = await pa.crearPartido({ campeonato_id: c, fecha: '2026-09-01', equipo_local_id: nac, equipo_visitante_id: pen, marcador_auto: true })
    const pp = (equipo_id: string, subtipo: pa.SubtipoPelotaParada, resultado: pa.ResultadoPelotaParada, minuto: number) =>
      pa.agregarEvento(id, { tipo: 'pelota_parada', equipo_id, minuto, tiempo: '1T', jugador_id: null, subtipo, resultado, ubicacion: { x: 90, y: 2 } })
    // El rival: 4 laterales, 3 terminan en remate
    await pp(pen, 'lateral', 'remate', 5)
    await pp(pen, 'lateral', 'remate', 10)
    await pp(pen, 'lateral', 'remate', 20)
    await pp(pen, 'lateral', 'nada', 25)
    // Nacional: 2 saques de arco
    await pp(nac, 'saque_arco', 'nada', 30)
    await pp(nac, 'saque_arco', 'nada', 31)

    const est = await estadisticasEquipo(nac, FILTRO_VACIO)
    expect(est.contra.laterales).toBe(4)
    expect(est.favor.saques_arco).toBe(2)
    const lat = est.pelota_parada_tipos.find((x) => x.subtipo === 'lateral')!
    expect(lat).toMatchObject({ contra: 4, contra_remate: 3, favor: 0 })
    expect(est.pelota_parada_tipos.map((x) => x.subtipo)).toEqual(['lateral', 'saque_arco'])
    expect(est.avisos.map((a) => a.texto)).toContain('3 de 4 laterales del rival terminaron en remate o gol.')
    expect(est.metricas.map((m) => m.clave)).toEqual(expect.arrayContaining(['laterales', 'saques_arco']))
    expect(porTramo(est.base, nac, 'laterales').contra).toEqual([2, 2, 0, 0, 0, 0])
    expect(porTramo(est.base, nac, 'saques_arco').favor).toEqual([0, 0, 2, 0, 0, 0])
  })
})

describe('patrones habituales', () => {
  it('sugiere los patrones de otros partidos, con el mismo color, y los agrega de una vez', async () => {
    const t = await repo.crearTemporada({ nombre: '2026', anio: 2026 })
    const nac = await repo.crearEquipo({ nombre: 'Nacional' })
    const pen = await repo.crearEquipo({ nombre: 'Peñarol' })
    const c = await repo.crearCampeonato({ temporada_id: t, nombre: 'Clausura', tipo: 'liga', equipo_ids: [nac, pen] })
    const nuevo = (fecha: string) => pa.crearPartido({ campeonato_id: c, fecha, equipo_local_id: nac, equipo_visitante_id: pen })
    const p1 = await nuevo('2026-09-01')
    const p2 = await nuevo('2026-09-08')
    const p3 = await nuevo('2026-09-15')
    await pa.agregarPatron(p1, 'Presión alta')
    await pa.agregarPatron(p1, 'Pérdida en salida')
    await pa.agregarPatron(p2, 'Pérdida en salida')
    const colorPerdida = (await pa.obtenerPartido(p1))!.patrones.find((x) => x.nombre === 'Pérdida en salida')!.color

    const hab = pa.patronesHabituales(p3)
    expect(hab.map((h) => [h.nombre, h.partidos])).toEqual([
      ['Pérdida en salida', 2],
      ['Presión alta', 1],
    ])
    // En p2 ya está «Pérdida en salida»: solo sugiere el otro
    expect(pa.patronesHabituales(p2).map((h) => h.nombre)).toEqual(['Presión alta'])

    await pa.agregarPatrones(p3, hab.map((h) => h.nombre))
    const p = (await pa.obtenerPartido(p3))!
    expect(p.patrones.map((x) => x.nombre)).toEqual(['Pérdida en salida', 'Presión alta'])
    expect(p.patrones[0].color).toBe(colorPerdida)
    expect(pa.patronesHabituales(p3)).toEqual([])
  })
})
