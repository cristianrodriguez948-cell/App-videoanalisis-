import type { FilaCargaPlantilla } from '../data/repo'
import type { Id } from '../data/tipos'
import { normalizar, POSICIONES } from './futbol'

export interface FilaLeida extends FilaCargaPlantilla {
  linea: number
  texto: string
  error?: string
}

const CODIGOS = new Map<string, string>(POSICIONES.flatMap((p) => [[normalizar(p.codigo), p.codigo], [normalizar(p.nombre), p.codigo]]))

/**
 * Interpreta una lista pegada, una línea por jugador:
 *   "9 Luis Suárez"            → nombre Luis, apellido Suárez
 *   "9 Suárez, Luis"           → apellido antes de la coma
 *   "9 Luis Suárez DEL"        → posición al final (código o nombre)
 *   "9<TAB>Suárez<TAB>Luis"    → columnas copiadas de una planilla: número, apellido, nombre, posición
 */
export function leerListaJugadores(texto: string, existentes: { id: Id; nombre: string; apellido: string }[]): FilaLeida[] {
  const porNombre = new Map(existentes.map((j) => [normalizar(`${j.nombre} ${j.apellido}`), j.id]))
  const filas: FilaLeida[] = []
  texto.split(/\r?\n/).forEach((cruda, i) => {
    const linea = cruda.trim()
    if (!linea) return
    let numero: number | null = null
    let nombre = ''
    let apellido = ''
    let posicion: string | null = null

    if (linea.includes('\t') || linea.includes(';')) {
      const c = linea.split(/\t|;/).map((x) => x.trim())
      if (/^\d{1,2}$/.test(c[0])) numero = Number(c.shift())
      apellido = c[0] ?? ''
      nombre = c[1] ?? ''
      posicion = c[2] ? (CODIGOS.get(normalizar(c[2])) ?? c[2]) : null
    } else {
      let resto = linea
      const m = resto.match(/^(\d{1,2})[\s.\-)]+(.*)$/)
      if (m) {
        numero = Number(m[1])
        resto = m[2]
      }
      const palabras = resto.split(/\s+/)
      const ultima = normalizar(palabras[palabras.length - 1] ?? '')
      if (palabras.length > 2 && CODIGOS.has(ultima)) {
        posicion = CODIGOS.get(ultima)!
        palabras.pop()
        resto = palabras.join(' ')
      }
      if (resto.includes(',')) {
        const [a, n] = resto.split(',')
        apellido = a.trim()
        nombre = (n ?? '').trim()
      } else {
        const p = resto.split(/\s+/).filter(Boolean)
        apellido = p.pop() ?? ''
        nombre = p.join(' ')
      }
    }

    const fila: FilaLeida = { linea: i + 1, texto: linea, numero, nombre, apellido, posicion }
    if (!apellido) fila.error = 'Falta el apellido'
    else if (!nombre) fila.error = 'Falta el nombre'
    fila.jugador_id = porNombre.get(normalizar(`${nombre} ${apellido}`)) ?? null
    filas.push(fila)
  })
  return filas
}
