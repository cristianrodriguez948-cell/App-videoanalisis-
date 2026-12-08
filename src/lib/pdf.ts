/**
 * Piezas para armar los informes en PDF: encabezado, secciones, tablas, cancha y gráficos.
 * Todo se dibuja directamente en el PDF (sin capturas de pantalla), así sale igual en la computadora y en la tablet.
 */
import { jsPDF } from 'jspdf'
import autoTable, { type CellInput, type RowInput } from 'jspdf-autotable'
import type { Punto } from '../data/partidos'
import { rectZona } from './zonas'

export const COLOR_FAVOR = '#257de0'
export const COLOR_CONTRA = '#f47230'
const VERDE = '#17633b'
const CESPED = '#1f7a49'
const TINTA = '#0f172a'
const GRIS = '#64748b'
const GRIS_CLARO = '#e2e8f0'

/** Las letras comunes del PDF no tienen flechas ni algunos signos: se cambian por equivalentes. */
const REEMPLAZOS: Record<string, string> = {
  '→': '->',
  '←': '<-',
  '″': '"',
  '′': "'",
  '≥': '>=',
  '≤': '<=',
  '×': 'x',
  '✓': 'Si',
  '−': '-',
}
const PERMITIDOS = new Set('–—‘’“”•…€'.split(''))
export function limpiar(t: unknown): string {
  return String(t ?? '')
    .split('')
    .map((c) => REEMPLAZOS[c] ?? (c.charCodeAt(0) <= 0xff || PERMITIDOS.has(c) ? c : ''))
    .join('')
}

export function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h.slice(0, 6), 16)
  return Number.isNaN(n) ? [100, 116, 139] : [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function mezclar(a: string, b: string, t: number): [number, number, number] {
  const x = rgb(a)
  const y = rgb(b)
  return [0, 1, 2].map((i) => Math.round(x[i] + (y[i] - x[i]) * t)) as [number, number, number]
}
/** true si conviene escribir en blanco sobre ese color. */
export function oscuro(c: [number, number, number]) {
  return c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114 < 150
}

export interface MarcaPdf {
  punto: Punto
  color: string
  texto?: string
  radio?: number
  /** Texto chico debajo (por ejemplo, el apellido). */
  etiqueta?: string
}
export interface LineaPdf {
  desde: Punto
  hasta: Punto
  color: string
  punteada?: boolean
}
export interface OpcionesCancha {
  marcas?: MarcaPdf[]
  lineas?: LineaPdf[]
  /** Valor por zona (índice 1–18): pinta más fuerte las zonas con más. */
  valores?: number[]
  /** Mostrar el número de cada zona (cuando no hay valores). */
  numeros?: boolean
  titulo?: string
  pie?: string
}

export type Columna = string | { texto: string; derecha?: boolean; ancho?: number }

export interface OpcionesTabla {
  /** Color de un puntito al principio de cada fila (o null). */
  puntos?: (string | null)[]
  /** Filas en negrita (índices). */
  negrita?: number[]
  chica?: boolean
  /** Ancho total (por defecto, todo el ancho de la hoja). */
  ancho?: number
  x?: number
}

const L = 105
const A = 68

export class Informe {
  readonly doc: jsPDF
  readonly margen = 14
  readonly ancho: number
  y = 0
  private readonly alto: number
  private readonly titulo: string
  /** Color de la franja de arriba, los títulos y los recuadros. */
  readonly acento: string
  private readonly rotulo: string

  constructor(titulo: string, subtitulo?: string, detalle?: string, o: { color?: string | null; rotulo?: string; sinEncabezado?: boolean } = {}) {
    this.titulo = titulo
    this.acento = o.color && /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : VERDE
    this.rotulo = o.rotulo ?? 'VIDEOANÁLISIS · INFORME'
    this.doc = new jsPDF({ unit: 'mm', format: 'a4' })
    this.ancho = this.doc.internal.pageSize.getWidth() - this.margen * 2
    this.alto = this.doc.internal.pageSize.getHeight()
    this.doc.setProperties({ title: limpiar(titulo), creator: 'Videoanálisis' })
    if (o.sinEncabezado) this.y = 16
    else this.encabezado(subtitulo, detalle)
  }

  private encabezado(subtitulo?: string, detalle?: string) {
    const d = this.doc
    const W = this.ancho + this.margen * 2
    d.setFillColor(...rgb(this.acento))
    d.rect(0, 0, W, 30, 'F')
    d.setTextColor(255, 255, 255)
    d.setFont('helvetica', 'normal')
    d.setFontSize(8)
    d.text(limpiar(this.rotulo), this.margen, 9)
    d.text(limpiar(new Date().toLocaleDateString('es-UY', { day: 'numeric', month: 'long', year: 'numeric' })), W - this.margen, 9, {
      align: 'right',
    })
    d.setFont('helvetica', 'bold')
    d.setFontSize(18)
    d.text(limpiar(this.titulo), this.margen, 19, { maxWidth: this.ancho })
    if (subtitulo) {
      d.setFont('helvetica', 'normal')
      d.setFontSize(9.5)
      d.text(limpiar(subtitulo), this.margen, 25.5, { maxWidth: this.ancho })
    }
    this.y = 37
    if (detalle) {
      this.parrafo(detalle, { color: GRIS, tamano: 8.5 })
    }
  }

  /** Pasa a una hoja nueva si no entran `alto` milímetros más. */
  espacio(alto: number) {
    if (this.y + alto > this.alto - 16) this.nuevaHoja()
  }

  nuevaHoja() {
    this.doc.addPage()
    this.y = 16
  }

  /** Título de una parte del informe. `reserva`: lo que ocupa lo que viene después, para no dejar el título solo al pie de la hoja. */
  seccion(titulo: string, nota?: string, reserva = 30) {
    this.espacio((nota ? 16 : 11) + reserva)
    const d = this.doc
    if (this.y > 40) this.y += 4
    d.setFont('helvetica', 'bold')
    d.setFontSize(12)
    d.setTextColor(...rgb(TINTA))
    d.text(limpiar(titulo), this.margen, this.y)
    d.setDrawColor(...rgb(this.acento))
    d.setLineWidth(0.6)
    d.line(this.margen, this.y + 1.8, this.margen + 12, this.y + 1.8)
    this.y += 6
    if (nota) this.parrafo(nota, { color: GRIS, tamano: 8 })
  }

  subtitulo(texto: string, x = this.margen) {
    const d = this.doc
    d.setFont('helvetica', 'bold')
    d.setFontSize(9)
    d.setTextColor(...rgb(TINTA))
    d.text(limpiar(texto), x, this.y + 3)
    this.y += 5.5
  }

  parrafo(texto: string, o: { color?: string; tamano?: number; negrita?: boolean; x?: number; ancho?: number } = {}) {
    const d = this.doc
    const tam = o.tamano ?? 9.5
    d.setFont('helvetica', o.negrita ? 'bold' : 'normal')
    d.setFontSize(tam)
    d.setTextColor(...rgb(o.color ?? TINTA))
    const lineas: string[] = d.splitTextToSize(limpiar(texto), o.ancho ?? this.ancho)
    const alto = tam * 0.42
    for (const l of lineas) {
      this.espacio(alto + 1)
      d.text(l, o.x ?? this.margen, this.y + alto * 0.8)
      this.y += alto
    }
    this.y += 2
  }

  /** Fila de recuadros con un número grande y un texto chico. */
  numeros(items: { texto: string; valor: string | number; detalle?: string }[]) {
    if (!items.length) return
    const porFila = Math.min(items.length, 6)
    const sep = 3
    const w = (this.ancho - sep * (porFila - 1)) / porFila
    const h = items.some((i) => i.detalle) ? 19 : 15
    const d = this.doc
    for (let i = 0; i < items.length; i += porFila) {
      this.espacio(h + 3)
      items.slice(i, i + porFila).forEach((it, k) => {
        const x = this.margen + k * (w + sep)
        d.setFillColor(248, 250, 252)
        d.setDrawColor(...rgb(GRIS_CLARO))
        d.setLineWidth(0.2)
        d.roundedRect(x, this.y, w, h, 1.5, 1.5, 'FD')
        d.setFont('helvetica', 'normal')
        d.setFontSize(7.5)
        d.setTextColor(...rgb(GRIS))
        d.text(limpiar(it.texto), x + 3, this.y + 4.8, { maxWidth: w - 6 })
        d.setFont('helvetica', 'bold')
        d.setFontSize(14)
        d.setTextColor(...rgb(TINTA))
        d.text(limpiar(it.valor), x + 3, this.y + 11.5)
        if (it.detalle) {
          d.setFont('helvetica', 'normal')
          d.setFontSize(7)
          d.setTextColor(...rgb(GRIS))
          d.text(limpiar(it.detalle), x + 3, this.y + 16, { maxWidth: w - 6 })
        }
      })
      this.y += h + 3
    }
    this.y += 1
  }

  tabla(columnas: Columna[], filas: CellInput[][], o: OpcionesTabla = {}) {
    if (!filas.length) return
    const derecha = columnas.map((c) => typeof c !== 'string' && !!c.derecha)
    const anchos: Record<number, { cellWidth: number; halign?: 'right' }> = {}
    columnas.forEach((c, i) => {
      if (typeof c !== 'string' && c.ancho) anchos[i] = { cellWidth: c.ancho + (i === 0 && o.puntos?.some(Boolean) ? 4 : 0) }
      if (derecha[i]) anchos[i] = { ...anchos[i], halign: 'right' } as { cellWidth: number; halign: 'right' }
    })
    const tam = o.chica ? 7.5 : 8.5
    const conPunto = !!o.puntos?.some(Boolean)
    this.espacio(16)
    autoTable(this.doc, {
      startY: this.y,
      margin: { left: o.x ?? this.margen, right: this.margen, top: 16, bottom: 16 },
      tableWidth: o.ancho ?? 'auto',
      head: [columnas.map((c) => ({ content: limpiar(typeof c === 'string' ? c : c.texto), styles: { halign: derecha[columnas.indexOf(c)] ? 'right' : 'left' } }))],
      body: filas.map((f) => f.map((v) => (typeof v === 'object' && v !== null ? v : limpiar(v)))) as RowInput[],
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: tam, cellPadding: { top: 1.4, bottom: 1.4, left: 2, right: 2 }, textColor: rgb(TINTA), lineColor: rgb(GRIS_CLARO) },
      headStyles: { fontStyle: 'bold', textColor: rgb(GRIS), fontSize: tam - 0.5, fillColor: [248, 250, 252] },
      columnStyles: { ...anchos, ...(conPunto ? { 0: { ...anchos[0], cellPadding: { top: 1.4, bottom: 1.4, left: 6, right: 2 } } } : {}) },
      bodyStyles: { lineWidth: { bottom: 0.15 } },
      didParseCell: (h) => {
        if (h.section === 'body' && o.negrita?.includes(h.row.index)) h.cell.styles.fontStyle = 'bold'
      },
      didDrawCell: (h) => {
        const c = o.puntos?.[h.row.index]
        if (h.section === 'body' && h.column.index === 0 && c) {
          this.doc.setFillColor(...rgb(c))
          this.doc.circle(h.cell.x + 3, h.cell.y + h.cell.height / 2, 1.1, 'F')
        }
      },
    })
    this.y = (this.doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5
  }

  /** Dos cosas una al lado de la otra. Cada función dibuja desde (x, y) con el ancho dado y devuelve el alto que usó. */
  lado(alto: number, ...partes: ((x: number, ancho: number) => number)[]) {
    this.espacio(alto)
    const sep = 6
    const w = (this.ancho - sep * (partes.length - 1)) / partes.length
    const y0 = this.y
    let max = 0
    partes.forEach((f, i) => {
      this.y = y0
      max = Math.max(max, f(this.margen + i * (w + sep), w))
    })
    this.y = y0 + max + 4
  }

  /** Cancha vista de arriba (el equipo ataca hacia la derecha). Devuelve el alto usado. */
  cancha(x: number, ancho: number, o: OpcionesCancha = {}): number {
    const d = this.doc
    let y = this.y
    if (o.titulo) {
      d.setFont('helvetica', 'bold')
      d.setFontSize(9)
      d.setTextColor(...rgb(TINTA))
      d.text(limpiar(o.titulo), x, y + 3, { maxWidth: ancho })
      y += 5.5
    }
    const k = ancho / L
    const alto = A * k
    const px = (p: Punto) => ({ x: x + (p.x / 100) * ancho, y: y + (p.y / 100) * alto })
    d.setFillColor(...rgb(CESPED))
    d.rect(x, y, ancho, alto, 'F')

    // Zonas
    const max = Math.max(0, ...(o.valores ?? []).slice(1))
    for (let z = 1; z <= 18; z++) {
      const r = rectZona(z)
      const zx = x + (r.x / 100) * ancho
      const zy = y + (r.y / 100) * alto
      const zw = (r.ancho / 100) * ancho
      const zh = (r.alto / 100) * alto
      const v = o.valores?.[z] ?? 0
      if (o.valores && v > 0) {
        const c = mezclar(CESPED, '#facc15', 0.25 + 0.75 * (v / max))
        d.setFillColor(...c)
        d.rect(zx, zy, zw, zh, 'F')
      }
      d.setDrawColor(...mezclar(CESPED, '#ffffff', 0.25))
      d.setLineWidth(0.15)
      d.setLineDashPattern([0.8, 0.8], 0)
      d.rect(zx, zy, zw, zh)
      d.setLineDashPattern([], 0)
      if (o.valores ? v > 0 : o.numeros) {
        d.setFont('helvetica', o.valores ? 'bold' : 'normal')
        d.setFontSize(o.valores ? 10 : 6.5)
        const fondo = o.valores ? mezclar(CESPED, '#facc15', 0.25 + 0.75 * (v / max)) : rgb(CESPED)
        d.setTextColor(...(oscuro(fondo) ? ([255, 255, 255] as [number, number, number]) : rgb(TINTA)))
        d.text(String(o.valores ? v : z), zx + zw / 2, zy + zh / 2 + 1.3, { align: 'center' })
      }
    }

    // Líneas de la cancha
    d.setDrawColor(255, 255, 255)
    d.setLineWidth(0.35)
    d.rect(x, y, ancho, alto)
    d.line(x + ancho / 2, y, x + ancho / 2, y + alto)
    d.circle(x + ancho / 2, y + alto / 2, 9.15 * k)
    for (const lado of [0, 1]) {
      const bx = (m: number) => (lado ? x + ancho - m * k : x + m * k)
      const area = (prof: number, anch: number) => {
        const y1 = y + ((A - anch) / 2) * k
        d.rect(Math.min(bx(0), bx(prof)), y1, prof * k, anch * k)
      }
      area(16.5, 40.32)
      area(5.5, 18.32)
      d.setFillColor(255, 255, 255)
      d.circle(bx(11), y + alto / 2, 0.35, 'F')
      const ay = y + ((A - 7.32) / 2) * k
      d.rect(lado ? x + ancho : x - 1.5 * k, ay, 1.5 * k, 7.32 * k)
    }

    // Jugadas
    for (const l of o.lineas ?? []) {
      const a = px(l.desde)
      const b = px(l.hasta)
      d.setDrawColor(...rgb(l.color))
      d.setLineWidth(0.45)
      if (l.punteada) d.setLineDashPattern([1.2, 0.9], 0)
      d.line(a.x, a.y, b.x, b.y)
      d.setLineDashPattern([], 0)
    }
    for (const m of o.marcas ?? []) {
      const c = px(m.punto)
      const r = (m.radio ?? 1.6) * k
      d.setFillColor(...rgb(m.color))
      d.setDrawColor(255, 255, 255)
      d.setLineWidth(0.25)
      d.circle(c.x, c.y, r, 'FD')
      if (m.texto) {
        d.setFont('helvetica', 'bold')
        d.setFontSize(5.5)
        d.setTextColor(...(oscuro(rgb(m.color)) ? ([255, 255, 255] as [number, number, number]) : rgb(TINTA)))
        d.text(limpiar(m.texto), c.x, c.y + 0.7, { align: 'center' })
      }
      if (m.etiqueta) {
        d.setFont('helvetica', 'bold')
        d.setFontSize(5.2)
        d.setTextColor(255, 255, 255)
        d.text(limpiar(m.etiqueta), c.x, c.y + r + 2.2, { align: 'center' })
      }
    }
    let usado = y - this.y + alto
    if (o.pie) {
      d.setFont('helvetica', 'normal')
      d.setFontSize(7)
      d.setTextColor(...rgb(GRIS))
      const lineas: string[] = d.splitTextToSize(limpiar(o.pie), ancho)
      d.text(lineas, x, y + alto + 4)
      usado += 2 + lineas.length * 3
    }
    return usado
  }

  /** Pelotitas de color con su texto, en una línea. */
  leyenda(items: { color: string; texto: string }[], x = this.margen) {
    const d = this.doc
    this.espacio(6)
    let cx = x
    d.setFont('helvetica', 'normal')
    d.setFontSize(7.5)
    for (const it of items) {
      const t = limpiar(it.texto)
      d.setFillColor(...rgb(it.color))
      d.setDrawColor(...rgb('#cbd5e1'))
      d.setLineWidth(0.2)
      d.circle(cx + 1.2, this.y + 1.5, 1.2, 'FD')
      d.setTextColor(...rgb(GRIS))
      d.text(t, cx + 3.5, this.y + 2.6)
      cx += 3.5 + d.getTextWidth(t) + 5
    }
    this.y += 6
  }

  /** Barras de a dos (equipo y rival) por grupo, por ejemplo por tramo de 15 minutos. Devuelve el alto usado. */
  barras(
    x: number,
    ancho: number,
    grupos: string[],
    series: { nombre: string; color: string; valores: number[] }[],
    titulo?: string,
  ): number {
    const d = this.doc
    let y = this.y
    if (titulo) {
      d.setFont('helvetica', 'bold')
      d.setFontSize(9)
      d.setTextColor(...rgb(TINTA))
      d.text(limpiar(titulo), x, y + 3)
      y += 5
    }
    // Leyenda
    let lx = x
    d.setFont('helvetica', 'normal')
    d.setFontSize(7.5)
    for (const s of series) {
      d.setFillColor(...rgb(s.color))
      d.rect(lx, y + 0.4, 2.6, 2.6, 'F')
      d.setTextColor(...rgb(GRIS))
      const t = limpiar(s.nombre)
      d.text(t, lx + 3.6, y + 2.7)
      lx += 3.6 + d.getTextWidth(t) + 5
    }
    y += 6
    const altoGraf = 30
    const max = Math.max(1, ...series.flatMap((s) => s.valores))
    const gw = ancho / grupos.length
    const bw = Math.min(7, (gw - 4) / series.length - 0.6)
    const base = y + altoGraf
    d.setDrawColor(...rgb('#cbd5e1'))
    d.setLineWidth(0.25)
    d.line(x, base, x + ancho, base)
    grupos.forEach((g, i) => {
      const cx = x + gw * i + gw / 2
      const total = series.length * bw + (series.length - 1) * 0.6
      series.forEach((s, k) => {
        const v = s.valores[i] ?? 0
        const h = (v / max) * (altoGraf - 5)
        const bx = cx - total / 2 + k * (bw + 0.6)
        if (h > 0) {
          d.setFillColor(...rgb(s.color))
          d.roundedRect(bx, base - h, bw, h, 0.6, 0.6, 'F')
          d.rect(bx, base - Math.min(h, 0.6), bw, Math.min(h, 0.6), 'F')
        }
        d.setFont('helvetica', 'bold')
        d.setFontSize(7)
        d.setTextColor(...rgb(v ? TINTA : '#94a3b8'))
        d.text(String(v), bx + bw / 2, base - h - 1, { align: 'center' })
      })
      d.setFont('helvetica', 'normal')
      d.setFontSize(7)
      d.setTextColor(...rgb(GRIS))
      d.text(limpiar(g), cx, base + 3.6, { align: 'center' })
    })
    return base + 5 - this.y
  }

  /** Recuadros con un número grande en color y una barrita a la izquierda (3 o 4 por fila). */
  tarjetas(items: { valor: string | number; texto: string }[], porFila = Math.min(4, Math.max(3, items.length))) {
    if (!items.length) return
    const d = this.doc
    const sep = 4
    const w = (this.ancho - sep * (porFila - 1)) / porFila
    const h = 19
    for (let i = 0; i < items.length; i += porFila) {
      this.espacio(h + 4)
      items.slice(i, i + porFila).forEach((it, k) => {
        const x = this.margen + k * (w + sep)
        d.setFillColor(...mezclar(this.acento, '#ffffff', 0.92))
        d.roundedRect(x, this.y, w, h, 1.5, 1.5, 'F')
        d.setFillColor(...rgb(this.acento))
        d.rect(x, this.y, 1.4, h, 'F')
        d.setFont('helvetica', 'bold')
        d.setFontSize(15)
        d.setTextColor(...rgb(this.acento))
        d.text(limpiar(it.valor), x + 4.5, this.y + 8)
        d.setFont('helvetica', 'normal')
        d.setFontSize(7.5)
        d.setTextColor(...rgb('#334155'))
        const lineas: string[] = d.splitTextToSize(limpiar(it.texto), w - 7)
        d.text(lineas.slice(0, 2), x + 4.5, this.y + 12.5)
      })
      this.y += h + 4
    }
  }

  /** Un texto escrito por el entrenador, con su título chico. No dibuja nada si está vacío. */
  nota(titulo: string, texto: string | null | undefined) {
    if (!texto?.trim()) return
    this.espacio(14)
    this.subtitulo(titulo.toUpperCase())
    this.parrafo(texto.trim(), { tamano: 9.5, color: '#1e293b' })
  }

  /** Lista de frases con un puntito de color adelante. */
  avisos(items: { tono: 'alerta' | 'bueno' | 'info'; texto: string; detalle?: string }[]) {
    const color = { alerta: '#dc2626', bueno: '#16a34a', info: COLOR_FAVOR }
    const d = this.doc
    for (const a of items) {
      const lineas: string[] = d.splitTextToSize(limpiar(a.texto + (a.detalle ? ` ${a.detalle}` : '')), this.ancho - 6)
      this.espacio(lineas.length * 4.2 + 2)
      d.setFillColor(...rgb(color[a.tono]))
      d.circle(this.margen + 1.3, this.y + 1.9, 1.1, 'F')
      d.setFont('helvetica', 'normal')
      d.setFontSize(9)
      d.setTextColor(...rgb(TINTA))
      d.text(lineas, this.margen + 5, this.y + 3)
      this.y += lineas.length * 4.2 + 1.5
    }
    this.y += 2
  }

  /** Numera las hojas y devuelve el archivo listo. */
  terminar(): Blob {
    const d = this.doc
    const n = d.getNumberOfPages()
    for (let i = 1; i <= n; i++) {
      d.setPage(i)
      d.setFont('helvetica', 'normal')
      d.setFontSize(7.5)
      d.setTextColor(...rgb('#94a3b8'))
      d.text(limpiar(this.titulo), this.margen, this.alto - 8, { maxWidth: this.ancho - 30 })
      d.text(`Hoja ${i} de ${n}`, this.margen + this.ancho, this.alto - 8, { align: 'right' })
    }
    return d.output('blob')
  }
}

/** Nombre de archivo sin caracteres raros. */
export function nombreArchivo(...partes: (string | null | undefined)[]): string {
  const base = partes
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase()
  return `${base || 'informe'}.pdf`
}
