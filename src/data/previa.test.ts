import { beforeEach, describe, expect, it } from 'vitest'
import { iniciarAlmacen, persistenciaEnMemoria } from '../db/almacen'
import { cargarDatosAzar } from './datosAzar'
import { informePrevia } from './informePrevia'
import * as pa from './partidos'
import { actualizarPrevia, calcularPrevia, crearPrevia, obtenerPrevia, partidosElegibles } from './previa'
import * as repo from './repo'

beforeEach(async () => {
  await iniciarAlmacen(persistenciaEnMemoria())
})

async function liga() {
  const t = await repo.crearTemporada({ nombre: '2026', anio: 2026 })
  const eq: string[] = []
  for (const n of ['Boston River', 'Liverpool', 'Nacional', 'Albion', 'Danubio']) eq.push(await repo.crearEquipo({ nombre: n }))
  for (const [i, id] of eq.entries())
    for (let k = 1; k <= 18; k++) await repo.agregarAPlantilla(id, t, { nombre: `J${i}-${k}`, apellido: `Ap${i}x${k}` }, { numero: k })
  const c = await repo.crearCampeonato({ temporada_id: t, nombre: 'Clausura', tipo: 'liga', equipo_ids: eq })
  const [bos, liv, nac, alb, dan] = eq
  const jugado = (fecha: string, l: string, v: string, gl: number, gv: number) =>
    pa.crearPartido({ campeonato_id: c, fecha, equipo_local_id: l, equipo_visitante_id: v, goles_local: gl, goles_visitante: gv })
  const p1 = await jugado('2026-08-09', nac, bos, 1, 2)
  const p2 = await jugado('2026-08-14', bos, dan, 0, 0)
  const p3 = await jugado('2026-08-21', alb, bos, 2, 3)
  const p4 = await jugado('2026-08-29', bos, liv, 1, 1)
  const objetivo = await pa.crearPartido({ campeonato_id: c, fecha: '2026-09-06', equipo_local_id: liv, equipo_visitante_id: bos, goles_local: null, goles_visitante: null })
  return { bos, liv, nac, c, p: [p1, p2, p3, p4], objetivo }
}

describe('análisis previo', () => {
  it('elige partidos, arma el once probable, el calendario y el PDF', async () => {
    const { bos, liv, p, objetivo } = await liga()
    await cargarDatosAzar()
    // Solo los partidos jugados antes de la fecha, del más reciente al más viejo
    expect(partidosElegibles(bos, '2026-09-06').map((x) => x.id)).toEqual([p[3], p[2], p[1], p[0]])

    const id = await crearPrevia({ rival_id: bos, partido_id: objetivo })
    let previa = (await obtenerPrevia(id))!
    expect(previa.propio_id).toBe(liv)
    expect(previa.fecha).toBe('2026-09-06')
    expect(previa.partido_ids).toEqual([p[3], p[2], p[1]])

    // Elijo solo dos partidos: todo se calcula con esos
    await actualizarPrevia(id, { partido_ids: [p[0], p[2]] })
    previa = (await obtenerPrevia(id))!
    const c = calcularPrevia(previa)
    expect(c.analizados.map((x) => x.contrario)).toEqual(['Albion', 'Nacional'])
    expect(c.forma).toEqual({ g: 2, e: 0, p: 0, gf: 5, gc: 3 })
    expect(c.est.totales.pj).toBe(2)
    expect(c.alineaciones).toHaveLength(2)
    expect(c.once?.puestos.filter((x) => x.jugador_id)).toHaveLength(11)
    // Un jugador no se repite en dos puestos
    const ids = c.once!.puestos.map((x) => x.jugador_id)
    expect(new Set(ids).size).toBe(11)
    // Calendario: los 4 jugados, el partido a jugar, con los días entre partidos
    expect(c.calendario.map((d) => d.dias)).toEqual([null, 5, 7, 8, 8])
    expect(c.calendario.at(-1)!.objetivo).toBe(true)
    expect(c.calendario.filter((d) => d.analizado)).toHaveLength(2)

    // Once a mano y notas
    await actualizarPrevia(id, { once: { sistema: '4-3-3', titulares: ids }, notas: { ofensiva: 'Juego directo al 9' }, perfiles: { [ids[0]!]: 'Sale jugando' } })
    previa = (await obtenerPrevia(id))!
    expect(calcularPrevia(previa).once).toMatchObject({ sistema: '4-3-3', elegido: true })

    const pdf = await informePrevia(id)
    expect(pdf.nombre).toBe('analisis-boston-river-2026-09-06.pdf')
    const texto = await pdf.blob.text()
    for (const t of ['Boston River', 'Partidos analizados', 'Calendario', 'Once probable', 'Juego directo al 9', 'Sale jugando', 'Pelota parada a favor'])
      expect(texto).toContain(t)
  })

  it('sin partidos elegidos no falla', async () => {
    const { bos } = await liga()
    const id = await crearPrevia({ rival_id: bos })
    await actualizarPrevia(id, { partido_ids: [] })
    const c = calcularPrevia((await obtenerPrevia(id))!)
    expect(c.once).toBeNull()
    expect(c.con_eventos).toBe(0)
    expect((await informePrevia(id)).blob.size).toBeGreaterThan(1000)
  })
})
