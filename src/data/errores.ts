/** Error con un mensaje pensado para mostrarse al usuario. */
export class ErrorUsuario extends Error {}

export function requerido(valor: string | null | undefined, campo: string): string {
  const v = (valor ?? '').trim()
  if (!v) throw new ErrorUsuario(`${campo} es obligatorio.`)
  return v
}

export function opcional(valor: string | null | undefined): string | null {
  const v = (valor ?? '').trim()
  return v ? v : null
}
