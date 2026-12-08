/** Acceso a las funciones que da Claude a la app (base de datos, descargas). */
interface ClaudeRuntime {
  use(nombre: string): Promise<unknown>
}

function runtime(): ClaudeRuntime | null {
  const c = (globalThis as { claude?: ClaudeRuntime }).claude
  return c && typeof c.use === 'function' ? c : null
}

/** true si la app se está abriendo dentro de Claude. */
export function dentroDeClaude(): boolean {
  return runtime() !== null
}

/** Espera a que Claude prepare la app (puede tardar un instante). Fuera de Claude devuelve false. */
export async function esperarClaude(ms = 8000): Promise<boolean> {
  let enMarco = false
  try {
    enMarco = window.self !== window.top
  } catch {
    enMarco = true
  }
  const fin = Date.now() + (enMarco ? ms : 300)
  while (!dentroDeClaude() && Date.now() < fin) await new Promise((r) => setTimeout(r, 50))
  return dentroDeClaude()
}

export async function usarCapacidad<T>(nombre: string): Promise<T | null> {
  const r = runtime()
  if (!r) return null
  try {
    return ((await r.use(nombre)) as T) ?? null
  } catch {
    return null
  }
}

interface Descargas {
  save(o: { filename: string; data: string | Blob }): Promise<unknown>
}

/** Ofrece un archivo para descargar. Devuelve false si no se pudo. */
export async function descargarArchivo(nombre: string, contenido: string | Blob): Promise<boolean> {
  const blob = typeof contenido === 'string' ? new Blob([contenido], { type: 'application/json' }) : contenido
  const d = await usarCapacidad<Descargas>('downloads')
  if (d) {
    try {
      await d.save({ filename: nombre, data: blob })
      return true
    } catch {
      return false
    }
  }
  if (dentroDeClaude()) return false
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nombre
  a.click()
  URL.revokeObjectURL(a.href)
  return true
}
