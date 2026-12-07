export type Id = string

export interface Temporada {
  id: Id
  nombre: string
  anio: number
  archivado: boolean
}

export type TipoCampeonato = 'liga' | 'copa' | 'amistoso' | 'otro'

export interface Campeonato {
  id: Id
  temporada_id: Id
  temporada_nombre: string
  nombre: string
  tipo: TipoCampeonato
  archivado: boolean
  cantidad_equipos: number
  equipos_nombres: string | null
}

export interface Equipo {
  id: Id
  nombre: string
  nombre_corto: string | null
  color: string | null
  archivado: boolean
}

export type Pie = 'derecho' | 'izquierdo' | 'ambidiestro'

export interface Jugador {
  id: Id
  nombre: string
  apellido: string
  fecha_nacimiento: string | null
  posicion: string | null
  pie: Pie | null
  archivado: boolean
}

/** Jugador en la lista general, con su último equipo conocido. */
export interface JugadorListado extends Jugador {
  equipo_actual: string | null
  numero_actual: number | null
}

export interface ItemPlantilla {
  id: Id
  jugador_id: Id
  nombre: string
  apellido: string
  numero: number | null
  posicion: string | null
  fecha_alta: string | null
  fecha_baja: string | null
}

export interface HistorialPlantilla {
  id: Id
  equipo_id: Id
  equipo_nombre: string
  temporada_nombre: string
  numero: number | null
  posicion: string | null
  fecha_baja: string | null
}

export interface Tecnico {
  id: Id
  nombre: string
  apellido: string
  archivado: boolean
}

export interface AsignacionTecnico {
  id: Id
  tecnico_id: Id
  equipo_id: Id
  temporada_id: Id
  tecnico_nombre: string
  equipo_nombre: string
  temporada_nombre: string
  fecha_desde: string | null
  fecha_hasta: string | null
}

export interface OrigenJugada {
  id: Id
  nombre: string
  es_sistema: boolean
  activo: boolean
  orden: number
}
