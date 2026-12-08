/**
 * Informes en PDF: partido, equipo (con los filtros elegidos), jugador y campeonato.
 * Cada función arma el PDF con los mismos números que se ven en la app.
 */
import { almacen } from '../db/almacen'
import { COLOR_CONTRA, COLOR_FAVOR, Informe, nombreArchivo, type LineaPdf, type MarcaPdf } from '../lib/pdf'
import { formatoFecha, nombrePosicion } from '../lib/futbol'
import { colorSobreCesped } from '../lib/colores'
import { puestosSistema } from '../lib/sistemas'
import { conteoZonas, zonaDe } from '../lib/zonas'
import {
  contadoresPartido,
  estadisticasCampeonato,
  estadisticasEquipo,
  pelotaParadaPorTipo,
  type Contadores,
  type FiltroEquipo,
  type PelotaParadaTipo,
  type Totales,
} from './estadisticas'
import { cada90, partidosDeJugador, sumarStats, type StatsJugador } from './jugadoresStats'
import {
  NOMBRE_PELOTA_PARADA,
  NOMBRE_PIERNA,
  NOMBRE_RESULTADO_PP,
  NOMBRE_RESULTADO_REMATE,
  jugadoresParaPartido,
  nombreJugadorCorto,
  obtenerPartido,
  ordenarEventos,
  origenesDe,
  type Evento,
  type ResultadoRemate,
} from './partidos'
import { TRAMOS, porTramo } from './patrones'
import type { Id } from './tipos'

export interface ArchivoPdf {
  nombre: string
  blob: Blob
}

const a = () => almacen()
const nombre = (t: 'equipos' | 'temporadas' | 'campeonatos' | 'tecnicos' | 'origenes', id: Id | null | undefined) =>
  a().fila<{ nombre: string; apellido?: string; color?: string | null }>(t, id)

export const COLOR_RESULTADO: Record<ResultadoRemate, string> = {
  gol: '#16a34a',
  atajada: '#f59e0b',
  desviada: '#94a3b8',
  afuera: '#e2e8f0',
}
const COLOR_EQUIPO = '#17633b'

/** Las filas de números que se muestran en las estadísticas (mismo orden que en la app). */
export const FILAS_NUMEROS: { clave: keyof Contadores; texto: string }[] = [
  { clave: 'goles', texto: 'Goles' },
  { clave: 'goles_1t', texto: 'Goles en el 1er tiempo' },
  { clave: 'goles_2t', texto: 'Goles en el 2do tiempo' },
  { clave: 'remates', texto: 'Remates' },
  { clave: 'remates_al_arco', texto: 'Remates al arco' },
  { clave: 'atajadas', texto: 'Remates atajados' },
  { clave: 'desviados', texto: 'Remates desviados' },
  { clave: 'afuera', texto: 'Remates afuera' },
  { clave: 'situaciones', texto: 'Situaciones claras' },
  { clave: 'pelota_parada', texto: 'Pelotas paradas' },
  { clave: 'corners', texto: 'Corners' },
  { clave: 'laterales', texto: 'Laterales' },
  { clave: 'saques_arco', texto: 'Saques de arco' },
  { clave: 'pp_remate', texto: 'Pelota parada que terminó en remate' },
  { clave: 'pp_gol', texto: 'Pelota parada que terminó en gol' },
  { clave: 'amarillas', texto: 'Tarjetas amarillas' },
  { clave: 'rojas', texto: 'Tarjetas rojas' },
]

const porc = (parte: number, total: number) => (total ? `${Math.round((parte / total) * 100)}%` : '–')
const prom = (v: number, n: number) => (n ? (v / n).toFixed(1).replace('.', ',') : '–')
const minuto = (e: Pick<Evento, 'minuto' | 'tiempo'>) => (e.minuto !== null ? `${e.minuto}'` : e.tiempo)

function filasNumeros(favor: Contadores, contra: Contadores, partidos: number | null) {
  const filas = FILAS_NUMEROS.map((f) =>
    partidos === null
      ? [f.texto, favor[f.clave], contra[f.clave]]
      : [f.texto, favor[f.clave], prom(favor[f.clave], partidos), contra[f.clave], prom(contra[f.clave], partidos)],
  )
  const ef = ['Efectividad (goles / remates)', porc(favor.goles, favor.remates), porc(contra.goles, contra.remates)]
  const pr = ['Puntería (al arco / remates)', porc(favor.remates_al_arco, favor.remates), porc(contra.remates_al_arco, contra.remates)]
  if (partidos === null) return [...filas, ef, pr]
  return [...filas, [ef[0], ef[1], '', ef[2], ''], [pr[0], pr[1], '', pr[2], '']]
}

function tablaPelotaParada(inf: Informe, tipos: PelotaParadaTipo[], favor: string, contra: string) {
  if (!tipos.length) return
  inf.seccion('Pelota parada por tipo', 'Cuántas hubo y cuántas terminaron en remate o en gol.')
  inf.tabla(
    [
      'Tipo',
      { texto: `${favor}`, derecha: true },
      { texto: 'Remate', derecha: true },
      { texto: 'Gol', derecha: true },
      { texto: `${contra}`, derecha: true },
      { texto: 'Remate', derecha: true },
      { texto: 'Gol', derecha: true },
    ],
    tipos.map((t) => [t.nombre, t.favor, t.favor_remate, t.favor_gol, t.contra, t.contra_remate, t.contra_gol]),
  )
}

function textoEvento(e: Evento, patrones: { id: Id; nombre: string }[]): string {
  const j = (id: Id | null) => (id ? nombreJugadorCorto(id) : '')
  const origen = (e: Evento) =>
    origenesDe(e)
      .map((id) => nombre('origenes', id)?.nombre)
      .filter(Boolean)
      .join(' + ')
  const con = (...partes: (string | null | undefined | false)[]) => partes.filter(Boolean).join(' · ')
  switch (e.tipo) {
    case 'remate':
      return con(
        `${e.resultado === 'gol' ? 'GOL' : `Remate ${NOMBRE_RESULTADO_REMATE[e.resultado].toLowerCase()}`} ${j(e.jugador_id)}`.trim() +
          (e.asistencia_id ? ` (asist. ${j(e.asistencia_id)})` : ''),
        zonaDe(e.ubicacion) ? `Zona ${zonaDe(e.ubicacion)}` : null,
        e.pierna && NOMBRE_PIERNA[e.pierna],
        origen(e),
      )
    case 'gol_en_contra':
      return con(`GOL en contra de ${j(e.jugador_id) || 'un rival'}`, origen(e))
    case 'situacion_clara':
      return con(`Situación clara ${j(e.jugador_id)}`.trim(), origen(e))
    case 'pelota_parada':
      return con(
        `${NOMBRE_PELOTA_PARADA[e.subtipo]}${e.jugador_id ? ` (${j(e.jugador_id)})` : ''}`,
        zonaDe(e.ubicacion) ? `Zona ${zonaDe(e.ubicacion)}` : null,
        NOMBRE_RESULTADO_PP[e.resultado],
      )
    case 'tarjeta':
      return `Tarjeta ${e.color} ${j(e.jugador_id)}`.trim()
    case 'cambio':
      return `Cambio: sale ${j(e.jugador_id) || '?'}, entra ${j(e.entra_id) || '?'}`
    case 'patron':
      return con(patrones.find((p) => p.id === e.patron_id)?.nombre ?? 'Patrón', e.nota)
  }
}

// ======================= Partido =======================

export async function informePartido(partidoId: Id): Promise<ArchivoPdf> {
  const p = await obtenerPartido(partidoId)
  if (!p) throw new Error('No se encontró el partido.')
  const resultado = p.jugado ? `${p.goles_local} - ${p.goles_visitante}` : 'vs'
  const inf = new Informe(
    `${p.local_nombre} ${resultado} ${p.visitante_nombre}`,
    [`${p.campeonato_nombre} ${p.temporada_nombre}`, p.jornada !== null && `Fecha ${p.jornada}`, p.fecha && formatoFecha(p.fecha)]
      .filter(Boolean)
      .join(' · '),
    [
      (p.tecnico_local_nombre || p.tecnico_visitante_nombre) &&
        `Técnicos: ${p.tecnico_local_nombre ?? '—'} (${p.local_nombre}) y ${p.tecnico_visitante_nombre ?? '—'} (${p.visitante_nombre}).`,
      p.datos_azar && 'Atención: este partido tiene datos de prueba inventados.',
    ]
      .filter(Boolean)
      .join(' ') || undefined,
  )
  const equipoDe = (id: Id) => (id === p.equipo_local_id ? p.local_nombre : p.visitante_nombre)
  const colorDe = (id: Id) => (id === p.equipo_local_id ? p.local_color : p.visitante_color) ?? COLOR_EQUIPO
  const eventos = ordenarEventos([...p.eventos])

  // Goles
  const goles = eventos.filter((e) => (e.tipo === 'remate' && e.resultado === 'gol') || e.tipo === 'gol_en_contra')
  if (goles.length) {
    inf.seccion('Goles')
    inf.tabla(
      [{ texto: 'Min.', ancho: 16 }, { texto: 'Equipo', ancho: 45 }, 'Detalle'],
      goles.map((e) => [`${minuto(e)} ${e.tiempo}`, equipoDe(e.equipo_id), textoEvento(e, p.patrones)]),
      { puntos: goles.map((e) => colorDe(e.equipo_id)) },
    )
  }

  if (!p.eventos.length) {
    inf.seccion('Sin eventos registrados')
    inf.parrafo('Este partido todavía no tiene eventos cargados. El informe se completa con lo que registres en la pestaña «Eventos».', {
      color: '#64748b',
    })
  } else {
    const { favor, contra } = contadoresPartido(p, p.equipo_local_id)
    inf.seccion('Números del partido')
    inf.tabla(['', { texto: p.local_nombre, derecha: true, ancho: 40 }, { texto: p.visitante_nombre, derecha: true, ancho: 40 }], filasNumeros(favor, contra, null))

    const tramosGoles = porTramo([p], p.equipo_local_id, 'goles')
    const tramosRemates = porTramo([p], p.equipo_local_id, 'remates')
    inf.seccion('¿Cuándo pasó?', 'Por tramo de 15 minutos.', 52)
    inf.lado(
      52,
      (x, w) =>
        inf.barras(x, w, TRAMOS, [
          { nombre: p.local_nombre, color: COLOR_FAVOR, valores: tramosRemates.favor },
          { nombre: p.visitante_nombre, color: COLOR_CONTRA, valores: tramosRemates.contra },
        ], 'Remates'),
      (x, w) =>
        inf.barras(x, w, TRAMOS, [
          { nombre: p.local_nombre, color: COLOR_FAVOR, valores: tramosGoles.favor },
          { nombre: p.visitante_nombre, color: COLOR_CONTRA, valores: tramosGoles.contra },
        ], 'Goles'),
    )

    tablaPelotaParada(inf, pelotaParadaPorTipo([p], p.equipo_local_id), p.local_nombre, p.visitante_nombre)

    // Remates en la cancha
    const [jl, jv] = await Promise.all([jugadoresParaPartido(p.id, p.equipo_local_id), jugadoresParaPartido(p.id, p.equipo_visitante_id)])
    const numero = (id: Id | null) => [...jl, ...jv].find((j) => j.jugador_id === id)?.numero ?? null
    const dibujo = (eq: Id) => {
      const marcas: MarcaPdf[] = []
      const lineas: LineaPdf[] = []
      for (const e of p.eventos) {
        if (e.tipo !== 'remate' || e.equipo_id !== eq) continue
        for (const t of e.jugada ?? []) {
          lineas.push({ desde: t.desde, hasta: t.hasta, color: t.tipo === 'remate' ? '#ef4444' : '#ffffff', punteada: t.tipo === 'pase' })
          marcas.push({ punto: t.desde, color: colorSobreCesped(colorDe(eq)), texto: t.jugador_id ? String(numero(t.jugador_id) ?? '') : '', radio: 2 })
        }
        if (e.ubicacion) marcas.push({ punto: e.ubicacion, color: COLOR_RESULTADO[e.resultado] })
      }
      return { marcas, lineas }
    }
    inf.seccion('Remates en la cancha', 'Cada equipo ataca hacia la derecha. Las jugadas dibujadas: punteada = pase, llena = conducción, roja = remate.', 62)
    inf.lado(
      62,
      (x, w) => inf.cancha(x, w, { titulo: p.local_nombre, numeros: true, ...dibujo(p.equipo_local_id) }),
      (x, w) => inf.cancha(x, w, { titulo: p.visitante_nombre, numeros: true, ...dibujo(p.equipo_visitante_id) }),
    )
    inf.leyenda((Object.keys(COLOR_RESULTADO) as ResultadoRemate[]).map((r) => ({ color: COLOR_RESULTADO[r], texto: NOMBRE_RESULTADO_REMATE[r] })))

    // Patrones
    if (p.patrones.length) {
      inf.seccion('Patrones de este partido')
      inf.tabla(
        ['Patrón', { texto: p.local_nombre, derecha: true, ancho: 32 }, { texto: p.visitante_nombre, derecha: true, ancho: 32 }, 'Minutos'],
        p.patrones.map((pt) => {
          const ev = p.eventos.filter((e) => e.tipo === 'patron' && e.patron_id === pt.id)
          const n = (eq: Id) => ev.filter((e) => e.equipo_id === eq).length
          return [pt.nombre, n(p.equipo_local_id), n(p.equipo_visitante_id), ev.map((e) => `${minuto(e)} ${e.tiempo}`).join(', ') || '—']
        }),
        { puntos: p.patrones.map((pt) => pt.color) },
      )
    }
  }

  // Alineaciones
  const conAlineacion = [p.equipo_local_id, p.equipo_visitante_id].filter((eq) => p.alineaciones[eq]?.titulares.some(Boolean))
  if (conAlineacion.length) {
    inf.seccion('Alineaciones', undefined, 60)
    const jugadores = { [p.equipo_local_id]: await jugadoresParaPartido(p.id, p.equipo_local_id), [p.equipo_visitante_id]: await jugadoresParaPartido(p.id, p.equipo_visitante_id) }
    const num = (eq: Id, id: Id | null) => jugadores[eq].find((j) => j.jugador_id === id)?.numero ?? null
    inf.lado(
      60,
      ...conAlineacion.map((eq) => (x: number, w: number) => {
        const al = p.alineaciones[eq]
        const puestos = puestosSistema(al.sistema)
        return inf.cancha(x, w, {
          titulo: `${equipoDe(eq)} (${al.sistema})`,
          marcas: al.titulares
            .map((j, i): MarcaPdf | null => (j && puestos[i] ? { punto: puestos[i], color: colorSobreCesped(colorDe(eq)), texto: String(num(eq, j) ?? ''), radio: 2.6 } : null))
            .filter((m): m is MarcaPdf => !!m),
        })
      }),
    )
    const y0 = inf.y
    let fin = y0
    conAlineacion.forEach((eq, i) => {
      const al = p.alineaciones[eq]
      const w = conAlineacion.length > 1 ? (inf.ancho - 6) / 2 : inf.ancho
      inf.y = y0
      const filas = [
        ...al.titulares.filter(Boolean).map((j) => [num(eq, j) ?? '', nombreJugadorCorto(j)]),
        ...(al.suplentes.length ? [[{ content: 'Suplentes', colSpan: 2, styles: { fontStyle: 'bold' as const, textColor: [100, 116, 139] as [number, number, number] } }]] : []),
        ...al.suplentes.map((j) => [num(eq, j) ?? '', nombreJugadorCorto(j)]),
      ]
      inf.tabla([{ texto: 'N°', ancho: 10 }, `Titulares de ${equipoDe(eq)}`], filas, { x: inf.margen + i * (w + 6), ancho: w, chica: true })
      fin = Math.max(fin, inf.y)
    })
    inf.y = fin
  }

  // Todo lo que pasó
  if (eventos.length) {
    inf.seccion('Todo lo que pasó', 'Todos los eventos registrados, en orden.')
    inf.tabla(
      [{ texto: 'Min.', ancho: 16 }, { texto: 'Equipo', ancho: 42 }, 'Evento'],
      eventos.map((e) => [`${minuto(e)} ${e.tiempo}`, equipoDe(e.equipo_id), textoEvento(e, p.patrones)]),
      { puntos: eventos.map((e) => colorDe(e.equipo_id)), chica: true },
    )
  }

  if (p.notas?.trim()) {
    inf.seccion('Notas')
    inf.parrafo(p.notas)
  }

  return { nombre: nombreArchivo(p.local_nombre, p.visitante_nombre, p.fecha), blob: inf.terminar() }
}

// ======================= Equipo =======================

export function textoFiltro(f: FiltroEquipo): string {
  const partes: string[] = []
  if (f.condicion !== 'todos') partes.push(f.condicion === 'local' ? 'De local' : 'De visitante')
  if (f.campeonato_id) {
    const c = a().fila<{ nombre: string; temporada_id: Id }>('campeonatos', f.campeonato_id)
    partes.push(`${c?.nombre ?? ''} ${nombre('temporadas', c?.temporada_id)?.nombre ?? ''}`.trim())
  } else if (f.temporada_id) partes.push(`Temporada ${nombre('temporadas', f.temporada_id)?.nombre ?? ''}`)
  if (f.tecnico_id) {
    const t = nombre('tecnicos', f.tecnico_id)
    partes.push(`Con ${`${t?.nombre ?? ''} ${t?.apellido ?? ''}`.trim()} de técnico`)
  }
  if (f.ultimos) partes.push(`Últimos ${f.ultimos} partidos`)
  if (f.tiempo) partes.push(f.tiempo === '1T' ? 'Solo el 1er tiempo' : 'Solo el 2do tiempo')
  return partes.length ? partes.join(' · ') : 'Todos los partidos registrados'
}

const filaTotales = (texto: string, t: Totales) => [texto, t.pj, t.g, t.e, t.p, t.gf, t.gc, t.dg > 0 ? `+${t.dg}` : t.dg, t.pts, `${t.rendimiento}%`]

export async function informeEquipo(equipoId: Id, f: FiltroEquipo): Promise<ArchivoPdf> {
  const eq = nombre('equipos', equipoId)
  const nom = eq?.nombre ?? 'Equipo'
  const est = await estadisticasEquipo(equipoId, f)
  const inf = new Informe(
    `Informe de ${nom}`,
    textoFiltro(f),
    f.tiempo ? 'Los resultados son de los partidos completos; los números de juego son solo del tiempo elegido.' : undefined,
  )
  const t = est.totales
  const n = est.partidos_con_eventos

  inf.seccion('Resultados')
  inf.numeros([
    { texto: 'Partidos', valor: t.pj },
    { texto: 'Ganados', valor: t.g },
    { texto: 'Empatados', valor: t.e },
    { texto: 'Perdidos', valor: t.p },
    { texto: 'Goles', valor: `${t.gf} - ${t.gc}`, detalle: 'a favor - en contra' },
    { texto: 'Rendimiento', valor: `${t.rendimiento}%`, detalle: `${t.pts} puntos` },
  ])
  inf.tabla(
    ['', ...['PJ', 'G', 'E', 'P', 'GF', 'GC', 'DG', 'Pts', 'Rend.'].map((c) => ({ texto: c, derecha: true }))],
    [filaTotales('Total', t), filaTotales('De local', est.local), filaTotales('De visitante', est.visitante)],
    { negrita: [0] },
  )

  if (est.avisos.length) {
    inf.seccion('Lo que se repite', 'Frases automáticas: solo aparecen cuando el dato es claro.')
    inf.avisos(est.avisos)
  }

  const jugados = est.partidos.filter((p) => p.resultado)
  if (jugados.length) {
    inf.seccion('Partidos')
    inf.tabla(
      [{ texto: 'Fecha', ancho: 22 }, 'Rival', { texto: 'Cond.', ancho: 18 }, { texto: 'Res.', ancho: 18, derecha: true }, 'Campeonato'],
      jugados.map((p) => [
        p.fecha ? formatoFecha(p.fecha) : '—',
        p.rival_nombre,
        p.condicion === 'local' ? 'Local' : 'Visitante',
        `${p.resultado} ${p.gf}-${p.gc}`,
        `${p.campeonato_nombre} ${p.temporada_nombre}`,
      ]),
      { puntos: jugados.map((p) => (p.resultado === 'G' ? '#16a34a' : p.resultado === 'E' ? '#94a3b8' : '#dc2626')), chica: true },
    )
  }

  if (!n) {
    inf.seccion('Estadísticas de juego')
    inf.parrafo('Ninguno de estos partidos tiene eventos registrados todavía.', { color: '#64748b' })
    return { nombre: nombreArchivo('informe', nom), blob: inf.terminar() }
  }

  inf.seccion('Números', `Basado en ${n} ${n === 1 ? 'partido' : 'partidos'} con eventos registrados.`)
  inf.tabla(
    [
      '',
      { texto: `${nom}`, derecha: true, ancho: 24 },
      { texto: 'Por partido', derecha: true, ancho: 22 },
      { texto: 'Rivales', derecha: true, ancho: 22 },
      { texto: 'Por partido', derecha: true, ancho: 22 },
    ],
    filasNumeros(est.favor, est.contra, n),
  )

  // Cuándo
  const tg = porTramo(est.base, equipoId, 'goles')
  const tr = porTramo(est.base, equipoId, 'remates')
  inf.seccion('¿Cuándo pasa?', 'Por tramo de 15 minutos.', 52)
  inf.lado(
    52,
    (x, w) => inf.barras(x, w, TRAMOS, [
      { nombre: nom, color: COLOR_FAVOR, valores: tg.favor },
      { nombre: 'Rivales', color: COLOR_CONTRA, valores: tg.contra },
    ], 'Goles'),
    (x, w) => inf.barras(x, w, TRAMOS, [
      { nombre: nom, color: COLOR_FAVOR, valores: tr.favor },
      { nombre: 'Rivales', color: COLOR_CONTRA, valores: tr.contra },
    ], 'Remates'),
  )

  // Dónde
  inf.seccion('¿Desde dónde remata y le rematan?', 'Cantidad de remates por zona. Cada equipo ataca hacia la derecha.', 62)
  inf.lado(
    62,
    (x, w) => inf.cancha(x, w, { titulo: `Remates de ${nom}`, valores: est.zonas.favor.remates }),
    (x, w) => inf.cancha(x, w, { titulo: 'Remates de los rivales', valores: est.zonas.contra.remates }),
  )
  const hayGoles = est.zonas.favor.goles.some(Boolean) || est.zonas.contra.goles.some(Boolean)
  if (hayGoles) {
    inf.lado(
      62,
      (x, w) => inf.cancha(x, w, { titulo: `Goles de ${nom}`, valores: est.zonas.favor.goles }),
      (x, w) => inf.cancha(x, w, { titulo: 'Goles de los rivales', valores: est.zonas.contra.goles }),
    )
  }

  if (est.origenes.length) {
    inf.seccion('¿Cómo llegan los goles?', 'Un gol con varios orígenes suma en cada uno.')
    inf.tabla(
      ['Origen', { texto: 'A favor', derecha: true, ancho: 28 }, { texto: 'En contra', derecha: true, ancho: 28 }],
      est.origenes.map((o) => [o.origen, o.favor, o.contra]),
    )
  }
  const pi = est.piernas
  if (pi.derecha + pi.izquierda + pi.cabeza + pi.otra + pi.sin_indicar > 0) {
    inf.parrafo(
      `Goles propios según con qué le pegó: ${pi.derecha} de derecha, ${pi.izquierda} de izquierda, ${pi.cabeza} de cabeza` +
        (pi.otra ? `, ${pi.otra} de otra forma` : '') +
        (pi.sin_indicar ? ` y ${pi.sin_indicar} sin indicar` : '') +
        (pi.habil + pi.inhabil ? `. Con la hábil: ${pi.habil}; con la inhábil: ${pi.inhabil}.` : '.'),
      { color: '#334155', tamano: 8.5 },
    )
  }

  tablaPelotaParada(inf, est.pelota_parada_tipos, nom, 'Rivales')

  if (est.patrones.length) {
    inf.seccion('Patrones', 'Lo que marcaste con el «+» en cada partido, juntado por nombre.')
    inf.tabla(
      ['Patrón', { texto: 'Partidos', derecha: true, ancho: 22 }, { texto: nom, derecha: true, ancho: 30 }, { texto: 'Rivales', derecha: true, ancho: 22 }],
      est.patrones.map((pt) => [pt.nombre, pt.partidos, pt.favor, pt.contra]),
      { puntos: est.patrones.map((pt) => pt.color) },
    )
  }

  tablaJugadores(inf, est.jugadores)

  return { nombre: nombreArchivo('informe', nom), blob: inf.terminar() }
}

function tablaJugadores(inf: Informe, jugadores: StatsJugador[]) {
  const lista = jugadores.filter((j) => j.pj > 0).sort((x, y) => y.minutos - x.minutos || y.goles - x.goles || x.nombre.localeCompare(y.nombre))
  if (!lista.length) return
  inf.seccion('Jugadores', 'Minutos según las alineaciones y los cambios. G+A/90 = goles más asistencias cada 90 minutos (con al menos 90 jugados).')
  inf.tabla(
    [
      'Jugador',
      ...['PJ', 'Tit.', 'Min.', 'G', 'A', 'G+A/90', 'Rem.', 'Al arco', 'Sit.', 'TA', 'TR'].map((c) => ({ texto: c, derecha: true })),
    ],
    lista.map((j) => {
      const ga = cada90(j.goles + j.asistencias, j.minutos)
      return [
        j.nombre,
        j.pj,
        j.titular,
        j.pj_con_minutos ? j.minutos : '–',
        j.goles,
        j.asistencias,
        ga === null ? '–' : ga.toFixed(2).replace('.', ','),
        j.remates,
        j.al_arco,
        j.situaciones,
        j.amarillas,
        j.rojas,
      ]
    }),
    { chica: true },
  )
}

// ======================= Jugador =======================

export async function informeJugador(jugadorId: Id, filtro: { temporada_id?: Id; equipo_id?: Id } = {}): Promise<ArchivoPdf> {
  const j = a().fila<{ nombre: string; apellido: string; posicion: string | null; pie: string | null; fecha_nacimiento: string | null }>(
    'jugadores',
    jugadorId,
  )
  const nom = j ? `${j.nombre} ${j.apellido}` : 'Jugador'
  const lista = (await partidosDeJugador(jugadorId)).filter(
    (p) => (!filtro.temporada_id || p.temporada_id === filtro.temporada_id) && (!filtro.equipo_id || p.equipo_id === filtro.equipo_id),
  )
  const t = sumarStats(jugadorId, lista.map((p) => p.stats))
  const equipos = [...new Set(lista.map((p) => nombre('equipos', p.equipo_id)?.nombre).filter(Boolean))]
  const inf = new Informe(
    nom,
    [j?.posicion && nombrePosicion(j.posicion), j?.pie && `Pie ${j.pie}`, equipos.join(', ')].filter(Boolean).join(' · '),
    [filtro.temporada_id && `Temporada ${nombre('temporadas', filtro.temporada_id)?.nombre ?? ''}`, filtro.equipo_id && `Solo con ${nombre('equipos', filtro.equipo_id)?.nombre ?? ''}`]
      .filter(Boolean)
      .join(' · ') || undefined,
  )
  if (!lista.length) {
    inf.parrafo('Todavía no figura en ninguna alineación ni evento de los partidos registrados.', { color: '#64748b' })
    return { nombre: nombreArchivo(nom), blob: inf.terminar() }
  }
  const ga90 = cada90(t.goles + t.asistencias, t.minutos)
  inf.seccion('Números')
  inf.numeros([
    { texto: 'Partidos', valor: t.pj, detalle: `${t.titular} de titular` },
    { texto: 'Minutos', valor: t.pj_con_minutos ? t.minutos : '–', detalle: t.pj_con_minutos ? `${Math.round(t.minutos / t.pj_con_minutos)}' por partido` : 'sin alineaciones' },
    { texto: 'Goles', valor: t.goles, detalle: [t.goles_penal && `${t.goles_penal} penal`, t.goles_cabeza && `${t.goles_cabeza} cabeza`].filter(Boolean).join(' · ') },
    { texto: 'Asistencias', valor: t.asistencias },
    { texto: "G+A cada 90'", valor: ga90 === null ? '–' : ga90.toFixed(2).replace('.', ',') },
    { texto: 'Remates', valor: t.remates, detalle: t.remates ? `${porc(t.al_arco, t.remates)} al arco` : '' },
    { texto: 'Situaciones claras', valor: t.situaciones },
    { texto: 'En jugadas', valor: t.participaciones, detalle: 'dibujadas' },
    { texto: 'Pelotas paradas', valor: t.pelota_parada },
    { texto: 'Tarjetas', valor: t.amarillas + t.rojas, detalle: `${t.amarillas} amarillas · ${t.rojas} rojas` },
    { texto: 'Goles en contra', valor: t.goles_en_contra },
    { texto: 'Patrones', valor: t.patrones },
  ])

  if (t.remates) {
    const zonas = conteoZonas()
    for (const l of t.lugares) {
      const z = zonaDe(l.punto)
      if (z) zonas[z]++
    }
    const porTramoJ = TRAMOS.map((_, i) => t.tramos.filter((x) => x.tramo === i).length)
    const golesTramo = TRAMOS.map((_, i) => t.tramos.filter((x) => x.tramo === i && x.gol).length)
    inf.seccion('Remates', 'Ataca hacia la derecha.', 62)
    inf.lado(
      62,
      (x, w) => inf.cancha(x, w, { titulo: 'Desde dónde remata', marcas: t.lugares.map((l) => ({ punto: l.punto, color: COLOR_RESULTADO[l.resultado] })) }),
      (x, w) => inf.cancha(x, w, { titulo: 'Remates por zona', valores: zonas }),
    )
    inf.leyenda((Object.keys(COLOR_RESULTADO) as ResultadoRemate[]).map((r) => ({ color: COLOR_RESULTADO[r], texto: NOMBRE_RESULTADO_REMATE[r] })))
    inf.lado(52, (x, w) =>
      inf.barras(x, w, TRAMOS, [
        { nombre: 'Remates', color: COLOR_FAVOR, valores: porTramoJ },
        { nombre: 'Goles', color: '#16a34a', valores: golesTramo },
      ], '¿Cuándo remata?'),
    )
  }

  inf.seccion('Partido por partido')
  inf.tabla(
    [
      { texto: 'Fecha', ancho: 20 },
      'Partido',
      ...['Res.', 'Min.', 'G', 'A', 'Rem.', 'TA', 'TR'].map((c) => ({ texto: c, derecha: true })),
    ],
    lista.map((p) => {
      const pres = p.presencia
      const min = pres ? `${pres.minutos}'${pres.titular ? '' : ' (entró)'}` : '–'
      return [
        p.fecha ? formatoFecha(p.fecha) : '—',
        `${nombre('equipos', p.equipo_id)?.nombre ?? '?'} ${p.local ? 'vs' : 'en'} ${nombre('equipos', p.rival_id)?.nombre ?? '?'}`,
        `${p.gf}-${p.gc}`,
        min,
        p.stats.goles,
        p.stats.asistencias,
        p.stats.remates,
        p.stats.amarillas,
        p.stats.rojas,
      ]
    }),
    { chica: true },
  )
  return { nombre: nombreArchivo(nom), blob: inf.terminar() }
}

// ======================= Campeonato =======================

export async function informeCampeonato(campeonatoId: Id): Promise<ArchivoPdf> {
  const c = a().fila<{ nombre: string; temporada_id: Id }>('campeonatos', campeonatoId)
  const titulo = `${c?.nombre ?? 'Campeonato'} ${nombre('temporadas', c?.temporada_id)?.nombre ?? ''}`.trim()
  const est = await estadisticasCampeonato(campeonatoId)
  const inf = new Informe(titulo, `${est.jugados} partidos jugados · ${est.goles} goles${est.jugados ? ` (${prom(est.goles, est.jugados)} por partido)` : ''}`)

  inf.seccion('Tabla de posiciones')
  inf.tabla(
    [{ texto: '#', ancho: 8 }, 'Equipo', ...['PJ', 'G', 'E', 'P', 'GF', 'GC', 'DG', 'Pts', 'Rend.'].map((x) => ({ texto: x, derecha: true }))],
    est.posiciones.map((f, i) => [i + 1, ...filaTotales(f.nombre, f)]),
    { puntos: est.posiciones.map((f) => f.color) },
  )

  if (est.goleadores.length) {
    inf.seccion('Goleadores', 'Según los goles registrados en los eventos.')
    inf.tabla(
      ['Jugador', 'Equipo', { texto: 'Goles', derecha: true, ancho: 18 }, { texto: 'Asist.', derecha: true, ancho: 18 }],
      est.goleadores.slice(0, 20).map((g) => [g.nombre, g.equipo_nombre ?? '', g.goles, g.asistencias]),
    )
  }

  if (est.eventos.length) {
    inf.seccion('Números por equipo', `Promedio por partido, de los ${est.partidos_con_eventos} partidos con eventos registrados.`)
    inf.tabla(
      ['Equipo', ...['PJ', 'Remates', 'Al arco', 'Sit. cl.', 'Corners', 'Rem. recib.', 'TA', 'TR'].map((x) => ({ texto: x, derecha: true }))],
      est.eventos.map((f) => [
        f.nombre,
        f.partidos,
        prom(f.favor.remates, f.partidos),
        prom(f.favor.remates_al_arco, f.partidos),
        prom(f.favor.situaciones, f.partidos),
        prom(f.favor.corners, f.partidos),
        prom(f.contra.remates, f.partidos),
        f.favor.amarillas,
        f.favor.rojas,
      ]),
      { puntos: est.eventos.map((f) => f.color), chica: true },
    )
  }

  const jugados = est.partidos.filter((p) => p.jugado)
  if (jugados.length) {
    inf.seccion('Resultados')
    inf.tabla(
      [{ texto: 'Fecha', ancho: 22 }, { texto: 'Jorn.', ancho: 14 }, 'Local', { texto: 'Res.', ancho: 16 }, 'Visitante'],
      jugados.map((p) => [p.fecha ? formatoFecha(p.fecha) : '—', p.jornada ?? '', p.local_nombre, `${p.goles_local}-${p.goles_visitante}`, p.visitante_nombre]),
      { chica: true },
    )
  }
  return { nombre: nombreArchivo(titulo), blob: inf.terminar() }
}

