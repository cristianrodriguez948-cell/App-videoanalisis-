/**
 * Cronómetro para etiquetar en vivo. Uno por partido; sigue corriendo aunque se cambie de pantalla
 * y se recuerda si se recarga la página (en este equipo).
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Tiempo } from '../data/partidos'
import type { Id } from '../data/tipos'

export interface EstadoCronometro {
  tiempo: Tiempo
  /** Segundos acumulados hasta la última pausa (el 2T arranca en 45:00). */
  segundos: number
  /** Momento (ms) en que se puso en marcha; null si está en pausa. */
  desde: number | null
  /** Velocidad del reloj (1 = normal; 2 = el doble de rápido, para seguir un video acelerado). */
  velocidad?: number
}

export const VELOCIDADES = [0.05, 0.5, 1, 2, 3]

export const INICIO_TIEMPO: Record<Tiempo, number> = { '1T': 0, '2T': 45 * 60 }

export const cronometroNuevo = (): EstadoCronometro => ({ tiempo: '1T', segundos: 0, desde: null, velocidad: 1 })

/** Segundos que marca el reloj en este momento. */
export function segundosActuales(c: EstadoCronometro, ahora = Date.now()): number {
  const corrido = c.desde === null ? 0 : ((ahora - c.desde) / 1000) * (c.velocidad ?? 1)
  return Math.max(0, Math.floor(c.segundos + corrido))
}

/** El minuto que se anota: el que marca el reloj (12:40 → 12'). */
export const minutoDe = (segundos: number) => Math.floor(segundos / 60)

export function formatoReloj(segundos: number): string {
  const m = Math.floor(segundos / 60)
  const s = segundos % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function marchar(c: EstadoCronometro, ahora = Date.now()): EstadoCronometro {
  return c.desde === null ? { ...c, desde: ahora } : c
}

export function pausar(c: EstadoCronometro, ahora = Date.now()): EstadoCronometro {
  return c.desde === null ? c : { ...c, segundos: exactos(c, ahora), desde: null }
}

/** Suma o resta segundos (para emparejar con el reloj de la tele o el video). */
export function ajustar(c: EstadoCronometro, delta: number, ahora = Date.now()): EstadoCronometro {
  const nuevo = Math.max(0, exactos(c, ahora) + delta)
  return { ...c, segundos: nuevo, desde: c.desde === null ? null : ahora }
}

/** Pone el reloj en una hora exacta. */
export function fijar(c: EstadoCronometro, segundos: number, ahora = Date.now()): EstadoCronometro {
  return { ...c, segundos: Math.max(0, segundos), desde: c.desde === null ? null : ahora }
}

/** Cambia la velocidad sin saltos: lo corrido hasta ahora queda a la velocidad anterior. */
export function cambiarVelocidad(c: EstadoCronometro, velocidad: number, ahora = Date.now()): EstadoCronometro {
  return { ...c, segundos: exactos(c, ahora), desde: c.desde === null ? null : ahora, velocidad }
}

/** Segundos con decimales (para no perder fracciones al cambiar la velocidad). */
function exactos(c: EstadoCronometro, ahora: number): number {
  return Math.max(0, c.segundos + (c.desde === null ? 0 : ((ahora - c.desde) / 1000) * (c.velocidad ?? 1)))
}

/** Cambia de tiempo: el reloj vuelve al inicio de ese tiempo, en pausa (se pone en marcha con el pitazo). Mantiene la velocidad. */
export function empezarTiempo(t: Tiempo, velocidad = 1): EstadoCronometro {
  return { tiempo: t, segundos: INICIO_TIEMPO[t], desde: null, velocidad }
}

export function textoVelocidad(v: number): string {
  return `x${String(v).replace('.', ',')}`
}

/** Entiende «12», «12:30» o «12.30». */
export function leerReloj(texto: string): number | null {
  const m = texto.trim().match(/^(\d{1,3})(?:[:.,](\d{1,2}))?$/)
  if (!m) return null
  const s = m[2] ? Number(m[2]) : 0
  if (s > 59) return null
  return Number(m[1]) * 60 + s
}

// ---------- Guardado y aviso a las pantallas ----------

const CLAVE = 'videoanalisis.cronometros'
const estados = new Map<Id, EstadoCronometro>()
const suscriptores = new Set<() => void>()

function leerGuardados() {
  try {
    const crudo = localStorage.getItem(CLAVE)
    if (crudo) for (const [id, c] of Object.entries(JSON.parse(crudo) as Record<Id, EstadoCronometro>)) estados.set(id, c)
  } catch {
    // Sin almacenamiento del navegador: queda solo en memoria.
  }
}
leerGuardados()

function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(Object.fromEntries(estados)))
  } catch {
    // Sin almacenamiento del navegador: queda solo en memoria.
  }
}

export function obtenerCronometro(partidoId: Id): EstadoCronometro | null {
  return estados.get(partidoId) ?? null
}

export function cambiarCronometro(partidoId: Id, c: EstadoCronometro | null) {
  if (c) estados.set(partidoId, c)
  else estados.delete(partidoId)
  guardar()
  suscriptores.forEach((f) => f())
}

function suscribir(f: () => void) {
  suscriptores.add(f)
  return () => suscriptores.delete(f)
}

/** Estado del cronómetro del partido y los segundos que marca, actualizados cada medio segundo mientras corre. */
export function useCronometro(partidoId: Id) {
  const c = useSyncExternalStore(suscribir, () => estados.get(partidoId) ?? null)
  const [ahora, setAhora] = useState(() => Date.now())
  const corriendo = !!c && c.desde !== null
  useEffect(() => {
    if (!corriendo) return
    const t = setInterval(() => setAhora(Date.now()), 200)
    return () => clearInterval(t)
  }, [corriendo])
  return { c, segundos: c ? segundosActuales(c, Math.max(ahora, c.desde ?? 0)) : 0, corriendo }
}
