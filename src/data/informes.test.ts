import { beforeEach, describe, expect, it } from 'vitest'
import { almacen, iniciarAlmacen, persistenciaEnMemoria } from '../db/almacen'
import { limpiar, nombreArchivo } from '../lib/pdf'
import { cargarDatosAzar } from './datosAzar'
import { FILTRO_VACIO } from './estadisticas'
import { informeCampeonato, informeEquipo, informeJugador, informePartido } from './informes'
import * as pa from './partidos'
import * as repo from './repo'

beforeEach(async () => {
  await iniciarAlmacen(persistenciaEnMemoria())
})

const paginas = async (b: Blob) => ((await b.text()).match(/\/Type \/Page\b/g) ?? []).length

describe('informes en PDF', () => {
  it('arma los informes de partido, equipo, jugador y campeonato', async () => {
    const t = await repo.crearTemporada({ nombre: '2026', anio: 2026 })
    const nac = await repo.crearEquipo({ nombre: 'Nacional' })
    const pen = await repo.crearEquipo({ nombre: 'Peñarol' })
    for (const [eq, pref] of [[nac, 'N'], [pen, 'P']] as const) {
      for (let i = 1; i <= 18; i++) await repo.agregarAPlantilla(eq, t, { nombre: `${pref}${i}`, apellido: `Apellido${pref}${i}` }, { numero: i })
    }
    const c = await repo.crearCampeonato({ temporada_id: t, nombre: 'Clausura', tipo: 'liga', equipo_ids: [nac, pen] })
    const id = await pa.crearPartido({
      campeonato_id: c, fecha: '2026-09-01', equipo_local_id: nac, equipo_visitante_id: pen,
      goles_local: 2, goles_visitante: 1, notas: 'Goles: N9 ApellidoN9 12, 70; P10 ApellidoP10 45+1',
    })
    const vacio = await pa.crearPartido({ campeonato_id: c, fecha: '2026-09-08', equipo_local_id: pen, equipo_visitante_id: nac, goles_local: null, goles_visitante: null })
    await cargarDatosAzar()

    const p = await informePartido(id)
    expect(p.nombre).toBe('nacional-penarol-2026-09-01.pdf')
    const texto = await p.blob.text()
    expect(texto).toContain('Nacional 2 - 1 Pe')
    expect(texto).toContain('Alineaciones')
    expect(await paginas(p.blob)).toBeGreaterThanOrEqual(2)

    // Un partido sin eventos también sale, con un aviso
    expect(await (await informePartido(vacio)).blob.text()).toContain('Sin eventos registrados')

    const e = await informeEquipo(nac, { ...FILTRO_VACIO, tiempo: '1T' })
    const te = await e.blob.text()
    expect(te).toContain('Informe de Nacional')
    expect(te).toContain('Solo el 1er tiempo')
    expect(te).toContain('Pelota parada por tipo')

    const goleador = almacen().filas<{ id: string; nombre: string }>('jugadores').find((j) => j.nombre === 'N9')!
    const j = await informeJugador(goleador.id)
    expect(await j.blob.text()).toContain('Partido por partido')

    const ca = await informeCampeonato(c)
    expect(await ca.blob.text()).toContain('Tabla de posiciones')
  })

  it('cambia los signos que el PDF no puede escribir', () => {
    expect(limpiar('Ataca → ≥ 5″ – ñ')).toBe('Ataca -> >= 5" – ñ')
    expect(limpiar('emoji ⚽ fuera')).toBe('emoji  fuera')
    expect(nombreArchivo('Informe', 'Peñarol', 'Defensor Sp.')).toBe('informe-penarol-defensor-sp.pdf')
  })
})
