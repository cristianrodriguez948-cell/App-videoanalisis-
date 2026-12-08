import { beforeEach, describe, expect, it } from 'vitest'
import { iniciarAlmacen, persistenciaEnMemoria } from '../db/almacen'
import * as et from './etiquetado'

beforeEach(async () => {
  await iniciarAlmacen(persistenciaEnMemoria())
})

describe('etiquetado', () => {
  it('cada toque guarda un clip desde x segundos antes hasta y después', () => {
    const b = { nombre: 'Presión alta', color: '#f00', antes: 10, despues: 5 }
    expect(et.clipDeToque(b, 750, '1T')).toMatchObject({ t: 750, inicio: 740, fin: 755, tiempo: '1T' })
    expect(et.clipDeToque(b, 4, null)).toMatchObject({ inicio: 0, fin: 9 }) // nunca antes del 0
  })

  it('valida las botoneras', async () => {
    await expect(et.crearBotonera('', [{ nombre: 'A' }])).rejects.toThrow('nombre')
    await expect(et.crearBotonera('X', [{ nombre: '' }])).rejects.toThrow('al menos un botón')
    await expect(et.crearBotonera('X', [{ nombre: 'A', tecla: 'a' }, { nombre: 'B', tecla: 'A' }])).rejects.toThrow('tecla')
    await expect(et.crearBotonera('X', [{ nombre: 'A' }, { nombre: 'a' }])).rejects.toThrow('repetido')
    await expect(et.crearBotonera('X', [{ nombre: 'A', antes: 999 }])).rejects.toThrow('segundos')
    const id = await et.crearBotonera('Presión', [{ nombre: 'Presión alta', tecla: 'Q' }, { nombre: 'Salida', antes: '4', despues: '' }])
    const b = et.obtenerBotonera(id)!
    expect(b.botones[0]).toMatchObject({ antes: 10, despues: 5, tecla: 'q' })
    expect(b.botones[1]).toMatchObject({ antes: 4, despues: 5, tecla: null })
  })

  it('agrupa las etiquetas iguales, une las que se pisan y se corrigen después', async () => {
    const bid = await et.crearBotonera('Fases', [{ nombre: 'Ataque', antes: 10, despues: 5 }, { nombre: 'Defensa' }])
    const id = await et.crearAnalisis({ nombre: 'Prueba', partido_id: null, botonera_ids: [bid] })
    const [ataque, defensa] = et.obtenerBotonera(bid)!.botones
    for (const t of [100, 108, 300]) await et.agregarClip(id, et.clipDeToque(ataque, t, '1T'))
    await et.agregarClip(id, et.clipDeToque(defensa, 200, '1T'))
    await et.agregarClip(id, et.clipDeToque({ ...defensa, nombre: 'defensa ' }, 400, '2T'))

    let g = et.agrupar(et.obtenerAnalisis(id)!.clips, ['Ataque', 'Defensa'])
    expect(g.map((x) => [x.nombre, x.clips.length, x.superpuestos])).toEqual([
      ['Ataque', 3, 1], // 90-105 y 98-113 se pisan
      ['Defensa', 2, 0], // «defensa » se junta con «Defensa»
    ])

    expect(await et.unirSuperpuestos(id, 'Ataque')).toBe(1)
    g = et.agrupar(et.obtenerAnalisis(id)!.clips)
    expect(g.find((x) => x.nombre === 'Ataque')!.clips.map((c) => [c.inicio, c.fin])).toEqual([
      [90, 113],
      [290, 305],
    ])

    // Post producción: mover el inicio, cambiar etiqueta, nota
    const clip = et.obtenerAnalisis(id)!.clips.find((c) => c.t === 300)!
    await et.actualizarClip(id, clip.id, { inicio: 285, nota: 'buena presión' })
    await expect(et.actualizarClip(id, clip.id, { fin: 200 })).rejects.toThrow('después del inicio')
    await et.actualizarClip(id, clip.id, { nombre: 'Defensa' })
    g = et.agrupar(et.obtenerAnalisis(id)!.clips)
    expect(g.find((x) => x.nombre === 'Defensa')!.clips).toHaveLength(3)

    // Renombrar toda una etiqueta: si ya existe otra con ese nombre, se juntan
    await et.renombrarEtiqueta(id, 'Ataque', 'defensa')
    expect(et.agrupar(et.obtenerAnalisis(id)!.clips).map((x) => [x.nombre, x.clips.length])).toEqual([['Defensa', 4]])

    const csv = et.clipsComoTexto(et.obtenerAnalisis(id)!)
    expect(csv.split('\n')[0]).toBe('Etiqueta;Inicio;Fin;Duración (s);Tiempo;Nota')
    expect(csv).toContain('Defensa;04:45;05:05;20;1T;buena presión')
  })
})
