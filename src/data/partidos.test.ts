import { beforeEach, describe, expect, it } from 'vitest'
import { iniciarAlmacen, persistenciaEnMemoria } from '../db/almacen'
import { FILTRO_VACIO, estadisticasCampeonato, estadisticasEquipo } from './estadisticas'
import * as pa from './partidos'
import * as repo from './repo'
import { zonaDe } from '../lib/zonas'

beforeEach(async () => {
  await iniciarAlmacen(persistenciaEnMemoria({ origenes: [{ id: 'o1', nombre: 'Contraataque', es_sistema: true, activo: true, orden: 1 }] }))
})

async function base() {
  const t = await repo.crearTemporada({ nombre: '2026', anio: 2026 })
  const nac = await repo.crearEquipo({ nombre: 'Nacional' })
  const pen = await repo.crearEquipo({ nombre: 'Peñarol' })
  const def = await repo.crearEquipo({ nombre: 'Defensor' })
  const c = await repo.crearCampeonato({ temporada_id: t, nombre: 'Clausura', tipo: 'liga', equipo_ids: [nac, pen, def] })
  const t1 = await repo.crearTecnico({ nombre: 'Uno', apellido: 'Primero' })
  const t2 = await repo.crearTecnico({ nombre: 'Dos', apellido: 'Segundo' })
  await repo.asignarTecnico({ tecnico_id: t1, equipo_id: nac, temporada_id: t, fecha_hasta: '2026-08-31' })
  await repo.asignarTecnico({ tecnico_id: t2, equipo_id: nac, temporada_id: t, fecha_desde: '2026-09-01' })
  await repo.agregarAPlantilla(nac, t, { nombre: 'Luis', apellido: 'Suárez' }, { numero: 9 })
  await repo.agregarAPlantilla(pen, t, { nombre: 'Juan', apellido: 'Pérez' }, { numero: 2 })
  const suarez = (await repo.listarPlantilla(nac, t))[0].jugador_id
  const perez = (await repo.listarPlantilla(pen, t))[0].jugador_id
  return { t, nac, pen, def, c, t1, t2, suarez, perez }
}

describe('partidos', () => {
  it('sugiere el técnico según la fecha', async () => {
    const b = await base()
    expect(pa.tecnicoSugerido(b.nac, b.c, '2026-08-10')).toBe(b.t1)
    expect(pa.tecnicoSugerido(b.nac, b.c, '2026-09-10')).toBe(b.t2)
    expect(pa.tecnicoSugerido(b.pen, b.c, '2026-09-10')).toBeNull()
  })

  it('valida los datos básicos', async () => {
    const b = await base()
    await expect(pa.crearPartido({ campeonato_id: b.c, equipo_local_id: b.nac, equipo_visitante_id: b.nac })).rejects.toThrow(/mismo/)
    await expect(
      pa.crearPartido({ campeonato_id: b.c, equipo_local_id: b.nac, equipo_visitante_id: b.pen, goles_local: 1 }),
    ).rejects.toThrow(/dos equipos/)
  })

  it('registra eventos, controla el resultado y permite deshacer', async () => {
    const b = await base()
    const id = await pa.crearPartido({ campeonato_id: b.c, equipo_local_id: b.nac, equipo_visitante_id: b.pen, goles_local: 2, goles_visitante: 0 })
    const gol = {
      tipo: 'remate' as const, equipo_id: b.nac, minuto: 10, tiempo: '1T' as const, jugador_id: b.suarez,
      resultado: 'gol' as const, ubicacion: null, origen_ids: ['o1'], asistencia_id: null, pierna: 'derecha' as const, habil: 'habil' as const,
      jugada: [
        { tipo: 'pase' as const, desde: { x: 50, y: 50 }, hasta: { x: 75, y: 40 }, jugador_id: null },
        { tipo: 'remate' as const, desde: { x: 80, y: 50 }, hasta: { x: 100, y: 50 }, jugador_id: b.suarez },
      ],
    }
    await pa.agregarEvento(id, gol)
    let p = (await pa.obtenerPartido(id))!
    expect(pa.avisoConsistencia(p)).toMatch(/2-0.*1-0/)
    // El lugar del remate sale de la línea roja: x=80 → zona 14 (central, afuera del área)
    const rem = p.eventos[0]
    expect(rem.tipo === 'remate' && zonaDe(rem.ubicacion)).toBe(14)
    // Varios orígenes en un mismo gol; un evento viejo con un solo origen también se lee
    await pa.actualizarEvento(id, rem.id, { ...gol, origen_ids: ['o1', 'o2'] })
    expect(pa.origenesDe((await pa.obtenerPartido(id))!.eventos[0])).toEqual(['o1', 'o2'])
    expect(pa.origenesDe({ ...rem, origen_ids: undefined, origen_id: 'o1' } as never)).toEqual(['o1'])
    // Gol en contra de Pérez: cuenta para Nacional
    await pa.agregarEvento(id, { tipo: 'gol_en_contra', equipo_id: b.nac, minuto: 5, tiempo: '2T', jugador_id: b.perez, origen_ids: [] })
    p = (await pa.obtenerPartido(id))!
    expect(pa.avisoConsistencia(p)).toBeNull()
    expect(p.eventos.map((e) => e.tipo)).toEqual(['remate', 'gol_en_contra'])
    await pa.deshacer(id)
    expect((await pa.obtenerPartido(id))!.eventos).toHaveLength(1)
    // Pérez participó: no se puede borrar el jugador si queda en un partido
    await expect(repo.eliminarJugador(b.suarez)).rejects.toThrow()
  })

  it('con marcador automático, solo suman los remates que fueron gol', async () => {
    const b = await base()
    const id = await pa.crearPartido({ campeonato_id: b.c, equipo_local_id: b.nac, equipo_visitante_id: b.pen, marcador_auto: true })
    expect((await pa.obtenerPartido(id))!.jugado).toBe(false)
    const remate = (resultado: 'gol' | 'atajada') => ({
      tipo: 'remate' as const, equipo_id: b.nac, minuto: 1, tiempo: '1T' as const, jugador_id: b.suarez, resultado,
      ubicacion: null, jugada: [], pierna: null, habil: null, origen_ids: [], asistencia_id: null,
    })
    await pa.agregarEvento(id, remate('atajada'))
    let p = (await pa.obtenerPartido(id))!
    expect([p.goles_local, p.goles_visitante]).toEqual([0, 0])
    const gol = await pa.agregarEvento(id, remate('gol'))
    await pa.agregarEvento(id, { tipo: 'gol_en_contra', equipo_id: b.pen, minuto: 9, tiempo: '2T', jugador_id: b.suarez, origen_ids: [] })
    p = (await pa.obtenerPartido(id))!
    expect([p.goles_local, p.goles_visitante]).toEqual([1, 1])
    expect(pa.avisoConsistencia(p)).toBeNull()
    await pa.eliminarEvento(id, gol)
    p = (await pa.obtenerPartido(id))!
    expect([p.goles_local, p.goles_visitante]).toEqual([0, 1])
    // Un partido con resultado a mano se puede pasar a automático
    const otro = await pa.crearPartido({ campeonato_id: b.c, equipo_local_id: b.nac, equipo_visitante_id: b.def, goles_local: 3, goles_visitante: 0 })
    await pa.agregarEvento(otro, remate('gol'))
    expect((await pa.obtenerPartido(otro))!.goles_local).toBe(3)
    await pa.cambiarMarcadorAutomatico(otro, true)
    expect((await pa.obtenerPartido(otro))!.goles_local).toBe(1)
  })

  it('patrones propios del partido', async () => {
    const b = await base()
    const id = await pa.crearPartido({ campeonato_id: b.c, equipo_local_id: b.nac, equipo_visitante_id: b.pen })
    const pt = await pa.agregarPatron(id, 'Pérdida en salida')
    await expect(pa.agregarPatron(id, 'pérdida en salida')).rejects.toThrow(/Ya hay/)
    await pa.agregarEvento(id, { tipo: 'patron', patron_id: pt, equipo_id: b.pen, minuto: 12, tiempo: '1T', jugador_id: null, ubicacion: { x: 20, y: 50 }, nota: '' })
    let p = (await pa.obtenerPartido(id))!
    expect(p.patrones[0]).toMatchObject({ nombre: 'Pérdida en salida' })
    expect(p.eventos[0]).toMatchObject({ tipo: 'patron', nota: null })
    expect(p.jugado).toBe(false)
    await pa.eliminarPatron(id, pt)
    p = (await pa.obtenerPartido(id))!
    expect([p.patrones.length, p.eventos.length]).toEqual([0, 0])
  })

  it('guarda alineaciones sin jugadores repetidos', async () => {
    const b = await base()
    const id = await pa.crearPartido({ campeonato_id: b.c, equipo_local_id: b.nac, equipo_visitante_id: b.pen })
    await expect(pa.guardarAlineacion(id, b.nac, { sistema: '4-4-2', titulares: [b.suarez, b.suarez], suplentes: [] })).rejects.toThrow(/repetido/)
    await pa.guardarAlineacion(id, b.nac, { sistema: '4-3-3', titulares: [b.suarez], suplentes: [b.suarez] })
    const al = (await pa.obtenerPartido(id))!.alineaciones[b.nac]
    expect(al.titulares).toHaveLength(11)
    expect(al.suplentes).toEqual([])
  })
})

describe('estadísticas', () => {
  it('arma la tabla de posiciones y filtra las del equipo', async () => {
    const b = await base()
    await pa.crearPartido({ campeonato_id: b.c, fecha: '2026-08-10', equipo_local_id: b.nac, equipo_visitante_id: b.pen, goles_local: 2, goles_visitante: 1, tecnico_local_id: b.t1 })
    await pa.crearPartido({ campeonato_id: b.c, fecha: '2026-09-10', equipo_local_id: b.def, equipo_visitante_id: b.nac, goles_local: 0, goles_visitante: 0, tecnico_visitante_id: b.t2 })
    await pa.crearPartido({ campeonato_id: b.c, equipo_local_id: b.pen, equipo_visitante_id: b.def })

    const c = await estadisticasCampeonato(b.c)
    expect(c.posiciones.map((f) => [f.nombre, f.pts])).toEqual([['Nacional', 4], ['Defensor', 1], ['Peñarol', 0]])
    expect(c.jugados).toBe(2)

    const todo = await estadisticasEquipo(b.nac, FILTRO_VACIO)
    expect(todo.totales).toMatchObject({ pj: 2, g: 1, e: 1, gf: 2, gc: 1, pts: 4, rendimiento: 67 })
    const visitante = await estadisticasEquipo(b.nac, { ...FILTRO_VACIO, condicion: 'visitante' })
    expect(visitante.totales).toMatchObject({ pj: 1, e: 1 })
    const conT1 = await estadisticasEquipo(b.nac, { ...FILTRO_VACIO, tecnico_id: b.t1 })
    expect(conT1.totales).toMatchObject({ pj: 1, g: 1 })
  })

  it('cuenta remates por zona y goles según la pierna', async () => {
    const b = await base()
    const id = await pa.crearPartido({ campeonato_id: b.c, equipo_local_id: b.nac, equipo_visitante_id: b.pen, goles_local: 1, goles_visitante: 0 })
    const remate = (resultado: 'gol' | 'afuera', x: number, y: number) => ({
      tipo: 'remate' as const, equipo_id: b.nac, minuto: 1, tiempo: '1T' as const, jugador_id: b.suarez, resultado,
      ubicacion: { x, y }, jugada: [], pierna: 'izquierda' as const, habil: 'inhabil' as const, origen_ids: [], asistencia_id: null,
    })
    await pa.agregarEvento(id, remate('gol', 95, 50))
    await pa.agregarEvento(id, remate('afuera', 80, 10))
    await pa.agregarEvento(id, { tipo: 'pelota_parada', equipo_id: b.pen, minuto: 3, tiempo: '1T', jugador_id: null, subtipo: 'corner', resultado: 'nada', ubicacion: { x: 99, y: 1 } })
    const e = await estadisticasEquipo(b.nac, FILTRO_VACIO)
    expect(e.favor).toMatchObject({ remates: 2, remates_al_arco: 1, afuera: 1, goles: 1 })
    expect(e.zonas.favor.remates[17]).toBe(1)
    expect(e.zonas.favor.goles[17]).toBe(1)
    expect(e.zonas.favor.remates[13]).toBe(1)
    expect(e.zonas.contra.pelota_parada[16]).toBe(1)
    expect(e.origenes).toEqual([{ origen: 'Sin indicar', favor: 1, contra: 0 }])
    expect(e.piernas).toMatchObject({ izquierda: 1, inhabil: 1 })
  })
})
