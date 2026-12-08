import { beforeEach, describe, expect, it } from 'vitest'
import { almacen, iniciarAlmacen, persistenciaEnMemoria, type Fila } from '../db/almacen'
import { ErrorUsuario } from './errores'
import * as repo from './repo'
import { exportarRespaldo, importarRespaldo } from './respaldo'

const origenes = repo.ORIGENES_PREDEFINIDOS.map((nombre, i) => ({ id: `o${i}`, nombre, es_sistema: true, activo: true, orden: i + 1 }))
let guardado: ReturnType<typeof persistenciaEnMemoria>

async function nuevaBase() {
  guardado = persistenciaEnMemoria({ origenes })
  await iniciarAlmacen(guardado)
}

beforeEach(nuevaBase)

async function base() {
  const t2025 = await repo.crearTemporada({ nombre: '', anio: 2025 })
  const t2026 = await repo.crearTemporada({ nombre: '2026', anio: 2026 })
  const nacional = await repo.crearEquipo({ nombre: 'Nacional', nombre_corto: 'NAC' })
  const penarol = await repo.crearEquipo({ nombre: 'Peñarol' })
  return { t2025, t2026, nacional, penarol }
}

describe('persistencia', () => {
  it('guarda los cambios y los recupera al volver a abrir', async () => {
    const { t2026, nacional } = await base()
    await repo.agregarAPlantilla(nacional, t2026, { nombre: 'Luis', apellido: 'Suárez' }, { numero: 9 })
    await iniciarAlmacen(guardado)
    expect((await repo.listarPlantilla(nacional, t2026))[0]).toMatchObject({ apellido: 'Suárez', numero: 9 })
  })

  it('no deja nada guardado si una operación no es válida', async () => {
    const { t2026, nacional } = await base()
    await repo.agregarAPlantilla(nacional, t2026, { nombre: 'Luis', apellido: 'Suárez' }, { numero: 9 })
    await expect(
      repo.agregarVariosAPlantilla(nacional, t2026, [
        { numero: 1, nombre: 'A', apellido: 'Uno' },
        { numero: 9, nombre: 'B', apellido: 'Nueve' },
      ]),
    ).rejects.toThrow('(9)')
    await iniciarAlmacen(guardado)
    expect((await repo.listarJugadores()).length).toBe(1)
  })
})

describe('orígenes predefinidos', () => {
  it('trae los orígenes de jugada predefinidos', async () => {
    const o = await repo.listarOrigenes()
    expect(o.map((x) => x.nombre)).toEqual(repo.ORIGENES_PREDEFINIDOS)
  })
})

describe('temporadas y campeonatos', () => {
  it('usa el año como nombre si no se indica', async () => {
    await base()
    const t = await repo.listarTemporadas()
    expect(t.map((x) => x.nombre)).toEqual(['2026', '2025'])
  })

  it('no permite temporadas duplicadas', async () => {
    await base()
    await expect(repo.crearTemporada({ nombre: '2026', anio: 2026 })).rejects.toThrow('Ya existe una temporada')
  })

  it('guarda y actualiza los equipos participantes', async () => {
    const { t2026, nacional, penarol } = await base()
    const id = await repo.crearCampeonato({ temporada_id: t2026, nombre: 'Apertura', tipo: 'liga', equipo_ids: [nacional, penarol] })
    let c = await repo.obtenerCampeonato(id)
    expect(c?.cantidad_equipos).toBe(2)
    await repo.actualizarCampeonato(id, { temporada_id: t2026, nombre: 'Apertura', tipo: 'liga', equipo_ids: [nacional] })
    c = await repo.obtenerCampeonato(id)
    expect(c?.equipo_ids).toEqual([nacional])
    expect((await repo.campeonatosDeEquipo(nacional)).map((x) => x.nombre)).toEqual(['Apertura'])
  })

  it('no deja quitar un equipo que ya jugó en el campeonato', async () => {
    const { t2026, nacional, penarol } = await base()
    const id = await repo.crearCampeonato({ temporada_id: t2026, nombre: 'Apertura', tipo: 'liga', equipo_ids: [nacional, penarol] })
    await almacen().aplicar([
      { tabla: 'partidos', fila: { id: 'p1', campeonato_id: id, equipo_local_id: nacional, equipo_visitante_id: penarol } },
    ])
    await expect(
      repo.actualizarCampeonato(id, { temporada_id: t2026, nombre: 'Apertura', tipo: 'liga', equipo_ids: [nacional] }),
    ).rejects.toThrow('Peñarol')
  })

  it('no elimina una temporada con campeonatos', async () => {
    const { t2026 } = await base()
    await repo.crearCampeonato({ temporada_id: t2026, nombre: 'Apertura', tipo: 'liga', equipo_ids: [] })
    await expect(repo.eliminarTemporada(t2026)).rejects.toBeInstanceOf(ErrorUsuario)
  })
})

describe('plantillas', () => {
  it('crea jugadores nuevos desde la plantilla y valida números repetidos', async () => {
    const { t2026, nacional } = await base()
    await repo.agregarAPlantilla(nacional, t2026, { nombre: 'Luis', apellido: 'Suárez' }, { numero: 9 })
    await expect(
      repo.agregarAPlantilla(nacional, t2026, { nombre: 'Otro', apellido: 'Nueve' }, { numero: 9 }),
    ).rejects.toThrow('número de camiseta')
    // La transacción falló: el jugador "Otro" no debe haber quedado creado.
    expect((await repo.listarJugadores()).length).toBe(1)
  })

  it('permite reutilizar el número de un jugador dado de baja', async () => {
    const { t2026, nacional } = await base()
    const item = await repo.agregarAPlantilla(nacional, t2026, { nombre: 'A', apellido: 'A' }, { numero: 10 })
    await repo.actualizarItemPlantilla(item, { numero: 10, fecha_baja: '2026-06-30' })
    await repo.agregarAPlantilla(nacional, t2026, { nombre: 'B', apellido: 'B' }, { numero: 10 })
    const p = await repo.listarPlantilla(nacional, t2026)
    expect(p.map((x) => [x.apellido, x.fecha_baja])).toEqual([
      ['B', null],
      ['A', '2026-06-30'],
    ])
  })

  it('copia la plantilla activa a otra temporada y muestra el historial del jugador', async () => {
    const { t2025, t2026, nacional, penarol } = await base()
    const item = await repo.agregarAPlantilla(nacional, t2025, { nombre: 'Luis', apellido: 'Suárez' }, { numero: 9 })
    await repo.agregarAPlantilla(nacional, t2025, { nombre: 'Dado', apellido: 'DeBaja' }, { numero: 5 })
    const baja = (await repo.listarPlantilla(nacional, t2025)).find((x) => x.apellido === 'DeBaja')!
    await repo.actualizarItemPlantilla(baja.id, { numero: 5, fecha_baja: '2025-12-31' })

    expect(await repo.copiarPlantilla(nacional, t2025, t2026)).toBe(1)
    expect(await repo.copiarPlantilla(nacional, t2025, t2026)).toBe(0)

    const jugadorId = (await repo.listarPlantilla(nacional, t2025)).find((x) => x.id === item)!.jugador_id
    await repo.agregarAPlantilla(penarol, t2026, { id: jugadorId }, { numero: 11 })
    const h = await repo.historialJugador(jugadorId)
    expect(h.map((x) => x.equipo_nombre).sort()).toEqual(['Nacional', 'Nacional', 'Peñarol'])
  })

  it('valida el rango del número de camiseta', async () => {
    const { t2026, nacional } = await base()
    await expect(repo.agregarAPlantilla(nacional, t2026, { nombre: 'A', apellido: 'B' }, { numero: 120 })).rejects.toThrow(
      'entre 0 y 99',
    )
  })
})

describe('técnicos', () => {
  it('asigna técnicos por equipo y temporada', async () => {
    const { t2026, nacional } = await base()
    const tc = await repo.crearTecnico({ nombre: 'Martín', apellido: 'Lasarte' })
    await repo.asignarTecnico({ tecnico_id: tc, equipo_id: nacional, temporada_id: t2026, fecha_desde: '2026-01-01' })
    await expect(repo.asignarTecnico({ tecnico_id: tc, equipo_id: nacional, temporada_id: t2026 })).rejects.toThrow(
      'ya está asignado',
    )
    const a = await repo.tecnicosDeEquipo(nacional, t2026)
    expect(a[0].tecnico_nombre).toBe('Lasarte, Martín')
    expect((await repo.listarTecnicos())[0].equipo_actual).toBe('Nacional')
  })
})

describe('orígenes', () => {
  it('agrega, reordena y protege los predefinidos', async () => {
    const id = await repo.crearOrigen('Error rival')
    await repo.moverOrigen(id, -1)
    const o = await repo.listarOrigenes()
    expect(o.map((x) => x.nombre).slice(-2)).toEqual(['Error rival', 'Pelota dividida'])
    await expect(repo.eliminarOrigen(o[0].id)).rejects.toThrow('predefinidos')
    await repo.eliminarOrigen(id)
    expect((await repo.listarOrigenes()).length).toBe(repo.ORIGENES_PREDEFINIDOS.length)
  })
})

describe('respaldo', () => {
  it('exporta e importa todos los datos', async () => {
    const { t2026, nacional } = await base()
    await repo.agregarAPlantilla(nacional, t2026, { nombre: 'Luis', apellido: 'Suárez', fecha_nacimiento: '1987-01-24' }, { numero: 9 })
    const r = JSON.parse(JSON.stringify(exportarRespaldo()))

    await iniciarAlmacen(persistenciaEnMemoria({ equipos: [{ id: 'viejo', nombre: 'Borrar' } as Fila] }))
    await importarRespaldo(r)
    expect((await repo.listarEquipos()).map((e) => e.nombre)).toEqual(['Nacional', 'Peñarol'])

    const j = await repo.listarJugadores()
    expect(j[0]).toMatchObject({ apellido: 'Suárez', fecha_nacimiento: '1987-01-24', equipo_actual: 'Nacional', numero_actual: 9 })
    expect((await repo.listarOrigenes()).length).toBe(repo.ORIGENES_PREDEFINIDOS.length)
  })
})
