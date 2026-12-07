/** Error con un mensaje pensado para mostrarse al usuario. */
export class ErrorUsuario extends Error {}

const MENSAJES_RESTRICCION: Record<string, string> = {
  temporada_nombre_unico: 'Ya existe una temporada con ese nombre.',
  equipo_nombre_unico: 'Ya existe un equipo con ese nombre.',
  campeonato_nombre_unico: 'Ya existe un campeonato con ese nombre en esa temporada.',
  plantilla_jugador_unico: 'El jugador ya está en la plantilla de este equipo en esta temporada.',
  plantilla_numero_unico: 'Ese número de camiseta ya lo usa otro jugador activo del equipo en esta temporada.',
  plantilla_fechas: 'La fecha de baja no puede ser anterior a la fecha de alta.',
  tecnico_equipo_unico: 'Ese técnico ya está asignado al equipo en esta temporada.',
  tecnico_equipo_fechas: 'La fecha de fin no puede ser anterior a la fecha de inicio.',
  origen_nombre_unico: 'Ya existe un origen con ese nombre.',
  partido_equipos_distintos: 'El equipo local y el visitante deben ser distintos.',
}

/** Convierte errores de PostgreSQL en mensajes comprensibles. */
export function traducirError(e: unknown): Error {
  if (e instanceof ErrorUsuario) return e
  const err = e as { code?: string; constraint?: string; message?: string }
  if (err?.constraint && MENSAJES_RESTRICCION[err.constraint]) {
    return new ErrorUsuario(MENSAJES_RESTRICCION[err.constraint])
  }
  if (err?.code === '23503' || err?.code === '23001') {
    return new ErrorUsuario(
      'No se puede eliminar porque tiene datos asociados. Podés archivarlo para ocultarlo sin perder información.',
    )
  }
  if (err?.code === '23505') return new ErrorUsuario('Ya existe un registro con esos datos.')
  if (err?.code === '23514') return new ErrorUsuario('Algún dato no es válido. Revisá los valores ingresados.')
  return e instanceof Error ? e : new Error(String(e))
}

export function requerido(valor: string | null | undefined, campo: string): string {
  const v = (valor ?? '').trim()
  if (!v) throw new ErrorUsuario(`${campo} es obligatorio.`)
  return v
}

export function opcional(valor: string | null | undefined): string | null {
  const v = (valor ?? '').trim()
  return v ? v : null
}
