import type { Pie, TipoCampeonato } from '../data/tipos'

export const POSICIONES = [
  { codigo: 'GOL', nombre: 'Golero' },
  { codigo: 'LD', nombre: 'Lateral derecho' },
  { codigo: 'DC', nombre: 'Defensa central' },
  { codigo: 'LI', nombre: 'Lateral izquierdo' },
  { codigo: 'VOL', nombre: 'Volante central' },
  { codigo: 'MC', nombre: 'Mediocampista' },
  { codigo: 'MD', nombre: 'Volante derecho' },
  { codigo: 'MI', nombre: 'Volante izquierdo' },
  { codigo: 'MP', nombre: 'Enganche' },
  { codigo: 'ED', nombre: 'Extremo derecho' },
  { codigo: 'EI', nombre: 'Extremo izquierdo' },
  { codigo: 'DEL', nombre: 'Delantero centro' },
] as const

export function nombrePosicion(codigo: string | null | undefined): string {
  if (!codigo) return ''
  return POSICIONES.find((p) => p.codigo === codigo)?.nombre ?? codigo
}

export const TIPOS_CAMPEONATO: { valor: TipoCampeonato; nombre: string }[] = [
  { valor: 'liga', nombre: 'Liga' },
  { valor: 'copa', nombre: 'Copa' },
  { valor: 'amistoso', nombre: 'Amistosos' },
  { valor: 'otro', nombre: 'Otro' },
]

export function nombreTipoCampeonato(t: TipoCampeonato): string {
  return TIPOS_CAMPEONATO.find((x) => x.valor === t)?.nombre ?? t
}

export const PIES: { valor: Pie; nombre: string }[] = [
  { valor: 'derecho', nombre: 'Derecho' },
  { valor: 'izquierdo', nombre: 'Izquierdo' },
  { valor: 'ambidiestro', nombre: 'Ambidiestro' },
]

export function formatoFecha(iso: string | null | undefined): string {
  if (!iso) return ''
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}
