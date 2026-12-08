/** El análisis previo en PDF: portada, calendario, once probable, alineaciones, fases del juego y pelota parada. */
import { COLOR_CONTRA, COLOR_FAVOR, Informe, limpiar, nombreArchivo, oscuro, rgb } from '../lib/pdf'
import { formatoFecha } from '../lib/futbol'
import { colorSobreCesped } from '../lib/colores'
import type { ArchivoPdf } from './informes'
import { nombreJugadorCorto } from './partidos'
import { TRAMOS, porTramo } from './patrones'
import { SECCIONES_NOTA, calcularPrevia, peligroPelotaParada, obtenerPrevia, type CalculoPrevia, type Previa } from './previa'

const COLOR_RES = { G: '#16a34a', E: '#d97706', P: '#dc2626' }
const TEXTO_RES = { G: 'Victoria', E: 'Empate', P: 'Derrota' }
const prom = (v: number, n: number) => (n ? (v / n).toFixed(1).replace('.', ',') : '–')
const porc = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '–')
const apellido = (id: string | null) => nombreJugadorCorto(id).split(' ').slice(1).join(' ').toUpperCase()
const iniciales = (n: string) =>
  n
    .split(/\s+/)
    .filter((p) => p.length > 2 || /^[A-Z]/.test(p))
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

function fechaLarga(f: string | null) {
  if (!f) return ''
  return new Date(`${f}T12:00`).toLocaleDateString('es-UY', { weekday: 'long', day: 'numeric', month: 'long' })
}

function escudo(inf: Informe, x: number, y: number, r: number, nombre: string, color: string | null) {
  const d = inf.doc
  const c = rgb(color ?? '#475569')
  d.setFillColor(...c)
  d.setDrawColor(255, 255, 255)
  d.setLineWidth(1)
  d.circle(x, y, r, 'FD')
  d.setFont('helvetica', 'bold')
  d.setFontSize(r * 1.6)
  d.setTextColor(...(oscuro(c) ? ([255, 255, 255] as [number, number, number]) : rgb('#0f172a')))
  d.text(limpiar(iniciales(nombre)), x, y + r * 0.2, { align: 'center', baseline: 'middle' })
}

function portada(inf: Informe, previa: Previa, c: CalculoPrevia) {
  const d = inf.doc
  const W = inf.ancho + inf.margen * 2
  const acento = rgb(inf.acento)
  d.setFillColor(...acento)
  d.rect(0, 0, W, 78, 'F')
  d.setTextColor(255, 255, 255)
  d.setFont('helvetica', 'bold')
  d.setFontSize(10)
  d.text('ANÁLISIS DE RIVAL', inf.margen, 16)
  d.setFontSize(30)
  d.text(limpiar(c.rival.nombre), inf.margen, 30, { maxWidth: inf.ancho - 50 })
  d.setFont('helvetica', 'normal')
  d.setFontSize(12)
  const lineas = [
    c.propio && `Contra ${c.propio.nombre}`,
    c.competencia,
    [fechaLarga(previa.fecha), previa.hora && `${previa.hora} hs`].filter(Boolean).join(' · '),
    previa.lugar,
  ].filter(Boolean) as string[]
  lineas.forEach((l, i) => d.text(limpiar(l), inf.margen, 42 + i * 7))
  escudo(inf, W - inf.margen - 20, 36, 18, c.rival.nombre, c.rival.color)
  if (c.propio) escudo(inf, W - inf.margen - 44, 58, 9, c.propio.nombre, c.propio.color)
  inf.y = 90

  // Partidos analizados
  inf.seccion('Partidos analizados', `Este análisis toma en cuenta ${c.analizados.length} ${c.analizados.length === 1 ? 'partido elegido' : 'partidos elegidos'} del rival.`, 20)
  for (const p of c.analizados) {
    inf.espacio(13)
    const y = inf.y
    d.setFillColor(248, 250, 252)
    d.roundedRect(inf.margen, y, inf.ancho, 11, 1.5, 1.5, 'F')
    d.setFont('helvetica', 'normal')
    d.setFontSize(9)
    d.setTextColor(...rgb('#64748b'))
    d.text(limpiar(p.fecha ? formatoFecha(p.fecha) : '—'), inf.margen + 4, y + 7)
    d.setFont('helvetica', 'bold')
    d.setFontSize(10.5)
    d.setTextColor(...rgb('#0f172a'))
    d.text(limpiar(`${p.local ? 'vs' : 'en cancha de'} ${p.contrario}`), inf.margen + 30, y + 7)
    d.setFont('helvetica', 'normal')
    d.setFontSize(8)
    d.setTextColor(...rgb('#64748b'))
    d.text(limpiar(p.campeonato), inf.margen + 112, y + 7)
    d.setFillColor(...rgb(COLOR_RES[p.resultado]))
    d.roundedRect(inf.margen + inf.ancho - 22, y + 2, 18, 7, 1, 1, 'F')
    d.setFont('helvetica', 'bold')
    d.setFontSize(10)
    d.setTextColor(255, 255, 255)
    d.text(`${p.gf} - ${p.gc}`, inf.margen + inf.ancho - 13, y + 7, { align: 'center' })
    inf.y += 13
  }
  inf.y += 2
  const f = c.forma
  inf.tarjetas([
    { valor: `${f.g}G · ${f.e}E · ${f.p}P`, texto: 'en los partidos analizados' },
    { valor: `${f.gf} - ${f.gc}`, texto: 'goles a favor y en contra' },
    { valor: prom(f.gf, c.analizados.length), texto: 'goles a favor por partido' },
    { valor: prom(f.gc, c.analizados.length), texto: 'goles en contra por partido' },
  ])
}

function calendario(inf: Informe, c: CalculoPrevia) {
  if (!c.calendario.length) return
  const d = inf.doc
  inf.seccion('Calendario y carga de partidos', 'Últimos partidos del rival, el partido a jugar y los que siguen.', 40)
  for (const dia of c.calendario) {
    if (dia.dias !== null) {
      inf.espacio(18)
      d.setFont('helvetica', 'bold')
      d.setFontSize(7.5)
      d.setTextColor(...rgb('#94a3b8'))
      d.text(`+${dia.dias} días`, inf.margen + 26, inf.y + 3.2)
      inf.y += 5
    }
    inf.espacio(12)
    const y = inf.y
    const col = dia.objetivo ? '#2563eb' : dia.resultado ? COLOR_RES[dia.resultado] : '#3b82f6'
    d.setFillColor(...(dia.objetivo ? rgb('#eff6ff') : ([248, 250, 252] as [number, number, number])))
    d.roundedRect(inf.margen, y, inf.ancho, 11, 1.2, 1.2, 'F')
    d.setFillColor(...rgb(col))
    d.rect(inf.margen, y, 1.5, 11, 'F')
    const fecha = dia.fecha ? new Date(`${dia.fecha}T12:00`).toLocaleDateString('es-UY', { day: '2-digit', month: 'short' }).toUpperCase() : '—'
    d.setFont('helvetica', 'bold')
    d.setFontSize(10)
    d.setTextColor(...rgb('#0f172a'))
    d.text(limpiar(fecha), inf.margen + 4, y + 7)
    d.setFontSize(10)
    d.text(limpiar(dia.texto), inf.margen + 26, y + 7, { maxWidth: 92 })
    d.setFont('helvetica', 'normal')
    d.setFontSize(8)
    d.setTextColor(...rgb('#64748b'))
    d.text(limpiar(dia.campeonato), inf.margen + 122, y + 7, { maxWidth: 32 })
    d.setFont('helvetica', 'bold')
    d.setFontSize(8.5)
    d.setTextColor(...rgb(col))
    const estado = dia.objetivo ? 'PARTIDO A JUGAR' : dia.resultado ? TEXTO_RES[dia.resultado] + (dia.analizado ? ' · analizado' : '') : 'PRÓXIMO'
    d.text(limpiar(estado), inf.margen + inf.ancho - 3, y + 7, { align: 'right' })
    inf.y += 11
  }
  const dias = c.calendario.map((x) => x.dias).filter((x): x is number => x !== null)
  inf.y += 3
  if (dias.length) inf.parrafo(`Días entre partidos: ${dias.join(' · ')}`, { negrita: true, color: '#334155' })
}

function once(inf: Informe, previa: Previa, c: CalculoPrevia) {
  const color = colorSobreCesped(c.rival.color)
  inf.nuevaHoja()
  if (c.once) {
    const o = c.once
    inf.seccion(`Once probable · ${o.sistema}`, o.elegido ? 'Elegido por el cuerpo técnico.' : `Usó ${o.sistema} en ${o.veces_sistema} de ${o.partidos} partidos con alineación. En cada puesto, el que más veces jugó ahí.`, 70)
    const dudas = o.puestos.filter((p) => p.alternativas.length)
    inf.lado(
      70,
      (x, w) =>
        inf.cancha(x, w * 1.25, {
          marcas: o.puestos
            .filter((p) => p.jugador_id)
            .map((p) => ({ punto: p.punto, color, texto: String(p.numero ?? ''), radio: 3, etiqueta: apellido(p.jugador_id) })),
        }),
      (x, w) => {
        const y0 = inf.y
        const x2 = x + w * 0.25 + 2
        const w2 = w * 0.75 - 2
        inf.subtitulo('DUDAS', x2)
        if (o.elegido) inf.parrafo('—', { x: x2, ancho: w2, tamano: 8.5 })
        else if (!dudas.length) inf.parrafo('Repitió los mismos once en los partidos analizados.', { x: x2, ancho: w2, tamano: 8.5 })
        else
          for (const p of dudas)
            inf.parrafo(
              `${p.numero ?? ''} ${nombreJugadorCorto(p.jugador_id)} (${p.veces}) / ${p.alternativas.map((a) => `${a.numero ?? ''} ${nombreJugadorCorto(a.jugador_id)} (${a.veces})`).join(' / ')}`,
              { x: x2, ancho: w2, tamano: 8.5 },
            )
        if (c.amarillas.length) {
          inf.y += 2
          inf.subtitulo('TARJETAS ACUMULADAS', x2)
          for (const t of c.amarillas)
            inf.parrafo(`${t.numero ?? ''} ${t.nombre}: ${t.amarillas} amarillas${t.rojas ? `, ${t.rojas} roja` : ''}`, {
              x: x2,
              ancho: w2,
              tamano: 8.5,
              negrita: t.amarillas >= 4,
            })
        }
        return inf.y - y0
      },
    )
    const perfiles = o.puestos.filter((p) => p.jugador_id && previa.perfiles[p.jugador_id]?.trim())
    if (perfiles.length) {
      inf.seccion('Perfiles individuales')
      inf.tabla(
        [{ texto: 'N°', ancho: 10 }, { texto: 'Jugador', ancho: 38 }, 'Perfil'],
        perfiles.map((p) => [p.numero ?? '', nombreJugadorCorto(p.jugador_id), previa.perfiles[p.jugador_id!]]),
      )
    }
  } else {
    inf.seccion('Once probable')
    inf.parrafo('Sin alineaciones del rival en los partidos elegidos.', { color: '#64748b' })
  }
  inf.nota(SECCIONES_NOTA.criterio, previa.notas.criterio)
  inf.nota(SECCIONES_NOTA.inhabilitados, previa.notas.inhabilitados)

  if (c.alineaciones.length) {
    inf.seccion('Alineaciones en los partidos analizados', undefined, 66)
    for (const al of c.alineaciones) {
      inf.espacio(66)
      inf.subtitulo(`${al.partido.local ? 'Vs' : 'En cancha de'} ${al.partido.contrario} · ${al.partido.gf}-${al.partido.gc} · ${al.sistema}${al.partido.fecha ? ` · ${formatoFecha(al.partido.fecha)}` : ''}`)
      inf.lado(
        58,
        (x, w) =>
          inf.cancha(x, w * 1.15, {
            marcas: al.titulares.map((t) => ({ punto: t.punto, color, texto: String(t.numero ?? ''), radio: 3, etiqueta: apellido(t.jugador_id) })),
          }),
        (x, w) => {
          const y0 = inf.y
          const x2 = x + w * 0.15 + 2
          const w2 = w * 0.85 - 2
          if (al.cambios.length)
            inf.tabla(['Min.', 'Sale', 'Entra'], al.cambios.map((k) => [k.minuto, k.sale, k.entra]), { x: x2, ancho: w2, chica: true })
          else inf.parrafo('Sin cambios registrados.', { x: x2, ancho: w2, tamano: 8.5, color: '#64748b' })
          return inf.y - y0
        },
      )
    }
  }
}

function juego(inf: Informe, previa: Previa, c: CalculoPrevia) {
  const { est } = c
  const n = c.con_eventos
  inf.nuevaHoja()
  if (!n) {
    inf.seccion('Ataque, defensa y pelota parada')
    inf.parrafo('Los partidos elegidos no tienen eventos registrados: estos números salen de los eventos de cada partido.', { color: '#64748b' })
  } else {
    const fav = est.favor
    const con = est.contra
    const pf = peligroPelotaParada(est, 'favor')
    const pc = peligroPelotaParada(est, 'contra')
    inf.seccion('Fase ofensiva', `Promedios de ${n} ${n === 1 ? 'partido' : 'partidos'} con eventos registrados.`, 30)
    inf.tarjetas([
      { valor: prom(fav.goles, n), texto: 'goles por partido' },
      { valor: prom(fav.remates, n), texto: 'remates por partido' },
      { valor: porc(fav.remates_al_arco, fav.remates), texto: 'de sus remates van al arco' },
      { valor: prom(fav.situaciones, n), texto: 'situaciones claras por partido' },
    ])
    const of = est.origenes.filter((o) => o.favor && o.origen !== 'Sin indicar').sort((x, y) => y.favor - x.favor).slice(0, 4)
    if (of.length) inf.tarjetas(of.map((o) => ({ valor: `${o.favor} de ${fav.goles}`, texto: `goles: ${o.origen.toLowerCase()}` })))
    const tg = porTramo(est.base, c.rival.id, 'goles')
    inf.lado(
      62,
      (x, w) => inf.cancha(x, w, { titulo: 'Desde dónde remata (remates por zona)', valores: est.zonas.favor.remates }),
      (x, w) =>
        inf.barras(x, w, TRAMOS, [
          { nombre: `Goles de ${c.rival.nombre}`, color: COLOR_FAVOR, valores: tg.favor },
          { nombre: 'Goles que le hicieron', color: COLOR_CONTRA, valores: tg.contra },
        ], 'Cuándo llegan los goles'),
    )
    inf.nota(SECCIONES_NOTA.salida, previa.notas.salida)
    inf.nota('Observaciones', previa.notas.ofensiva)
    inf.nota(SECCIONES_NOTA.goles_favor, previa.notas.goles_favor)

    inf.seccion('Fase defensiva', undefined, 30)
    inf.tarjetas([
      { valor: prom(con.goles, n), texto: 'goles recibidos por partido' },
      { valor: prom(con.remates, n), texto: 'remates recibidos por partido' },
      { valor: prom(con.remates_al_arco, n), texto: 'remates al arco recibidos por partido' },
      { valor: prom(con.situaciones, n), texto: 'situaciones claras concedidas por partido' },
    ])
    const oc = est.origenes.filter((o) => o.contra && o.origen !== 'Sin indicar').sort((x, y) => y.contra - x.contra).slice(0, 4)
    if (oc.length) inf.tarjetas(oc.map((o) => ({ valor: `${o.contra} de ${con.goles}`, texto: `goles recibidos: ${o.origen.toLowerCase()}` })))
    inf.lado(
      62,
      (x, w) => inf.cancha(x, w, { titulo: 'Desde dónde le rematan', valores: est.zonas.contra.remates }),
      (x, w) => inf.cancha(x, w, { titulo: 'Desde dónde le hicieron los goles', valores: est.zonas.contra.goles }),
    )
    inf.nota(SECCIONES_NOTA.presion, previa.notas.presion)
    inf.nota('Observaciones', previa.notas.defensiva)
    inf.nota(SECCIONES_NOTA.goles_contra, previa.notas.goles_contra)

    if (est.patrones.length) {
      inf.seccion('Patrones marcados en esos partidos')
      inf.tabla(
        ['Patrón', { texto: c.rival.nombre, derecha: true, ancho: 30 }, { texto: 'Rivales', derecha: true, ancho: 22 }, { texto: 'Partidos', derecha: true, ancho: 22 }],
        est.patrones.map((p) => [p.nombre, p.favor, p.contra, p.partidos]),
        { puntos: est.patrones.map((p) => p.color) },
      )
    }

    // Pelota parada
    inf.seccion('Pelota parada a favor', 'Corners y faltas: los laterales y saques de arco se cuentan aparte.', 30)
    inf.tarjetas([
      { valor: prom(fav.corners, n), texto: 'corners a favor por partido' },
      { valor: `${fav.pp_gol} de ${fav.goles}`, texto: 'goles de pelota parada' },
      { valor: porc(pf.peligro, pf.total), texto: 'de sus corners y faltas terminan en remate o gol' },
      { valor: prom(fav.laterales, n), texto: 'laterales por partido' },
    ])
    inf.nota('Observaciones', previa.notas.pp_favor)
    inf.seccion('Pelota parada en contra', undefined, 30)
    inf.tarjetas([
      { valor: prom(con.corners, n), texto: 'corners en contra por partido' },
      { valor: `${con.pp_gol} de ${con.goles}`, texto: 'goles recibidos de pelota parada' },
      { valor: porc(pc.peligro, pc.total), texto: 'de los corners y faltas en contra terminan en remate o gol' },
      { valor: prom(con.amarillas, n), texto: 'amarillas de los rivales por partido' },
    ])
    inf.nota('Observaciones', previa.notas.pp_contra)
    if (est.pelota_parada_tipos.length) {
      inf.seccion('Por tipo', 'Cuántas hubo y cuántas terminaron en remate o en gol.')
      inf.tabla(
        ['Tipo', ...['A favor', 'Remate', 'Gol', 'En contra', 'Remate', 'Gol'].map((t) => ({ texto: t, derecha: true }))],
        est.pelota_parada_tipos.map((t) => [t.nombre, t.favor, t.favor_remate, t.favor_gol, t.contra, t.contra_remate, t.contra_gol]),
      )
    }
    inf.lado(
      62,
      (x, w) => inf.cancha(x, w, { titulo: 'Dónde ejecuta a favor', valores: est.zonas.favor.pelota_parada }),
      (x, w) => inf.cancha(x, w, { titulo: 'Dónde le ejecutan en contra', valores: est.zonas.contra.pelota_parada }),
    )
  }
  if (previa.notas.propuestas?.trim()) {
    inf.seccion(SECCIONES_NOTA.propuestas)
    inf.parrafo(previa.notas.propuestas.trim(), { tamano: 10 })
  }
}

export async function informePrevia(id: string): Promise<ArchivoPdf> {
  const previa = await obtenerPrevia(id)
  if (!previa) throw new Error('No se encontró el análisis.')
  const c = calcularPrevia(previa)
  const inf = new Informe(`Análisis de ${c.rival.nombre}`, undefined, undefined, {
    color: c.propio?.color ?? '#1e3a8a',
    sinEncabezado: true,
  })
  portada(inf, previa, c)
  calendario(inf, c)
  once(inf, previa, c)
  juego(inf, previa, c)
  return { nombre: nombreArchivo('analisis', c.rival.nombre, previa.fecha), blob: inf.terminar() }
}
