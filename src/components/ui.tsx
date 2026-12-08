import { X } from 'lucide-react'
import {
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type ComponentProps,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'

function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

// ---------- Botones ----------

type Variante = 'primario' | 'secundario' | 'peligro' | 'fantasma'

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-cancha-700 text-white hover:bg-cancha-800 shadow-sm',
  secundario: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 shadow-sm',
  peligro: 'bg-red-600 text-white hover:bg-red-700 shadow-sm',
  fantasma: 'text-slate-600 hover:bg-slate-100',
}

export function Boton({
  variante = 'secundario',
  chico,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; chico?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cancha-600',
        chico ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-sm',
        VARIANTES[variante],
        className,
      )}
    />
  )
}

export function BotonIcono({
  titulo,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { titulo: string }) {
  return (
    <button
      type="button"
      title={titulo}
      aria-label={titulo}
      {...props}
      className={cx(
        'inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800',
        'disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
    />
  )
}

// ---------- Formularios ----------

export function Campo({
  etiqueta,
  ayuda,
  children,
  className,
}: {
  etiqueta: string
  ayuda?: string
  children: (id: string) => ReactNode
  className?: string
}) {
  const id = useId()
  return (
    <div className={cx('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="text-xs font-medium text-slate-600">
        {etiqueta}
      </label>
      {children(id)}
      {ayuda && <p className="text-xs text-slate-400">{ayuda}</p>}
    </div>
  )
}

const CLASE_INPUT =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 ' +
  'focus:border-cancha-600 focus:outline-none focus:ring-2 focus:ring-cancha-600/20 disabled:bg-slate-100'

/** Ocupa todo el ancho salvo que se indique un ancho fijo (w-…). */
function anchoPorDefecto(className?: string) {
  return /(^|\s)w-/.test(className ?? '') ? '' : 'w-full'
}

export function Entrada({ className, ...props }: ComponentProps<'input'>) {
  return <input {...props} className={cx(CLASE_INPUT, anchoPorDefecto(className), className)} />
}

export function Selector({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(CLASE_INPUT, 'pr-8', anchoPorDefecto(className), className)} />
}

export function MensajeError({ children }: { children: ReactNode }) {
  if (!children) return null
  return <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{children}</div>
}

// ---------- Estructura ----------

export function Encabezado({
  titulo,
  subtitulo,
  acciones,
}: {
  titulo: ReactNode
  subtitulo?: ReactNode
  acciones?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-slate-500">{subtitulo}</p>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  )
}

export function Tarjeta({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-xl border border-slate-200 bg-white shadow-sm', className)}>{children}</div>
}

export function TituloSeccion({ children, acciones }: { children: ReactNode; acciones?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
      <h2 className="text-sm font-semibold text-slate-800">{children}</h2>
      {acciones && <div className="flex items-center gap-2">{acciones}</div>}
    </div>
  )
}

export function Vacio({ titulo, texto, accion }: { titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <p className="text-sm font-medium text-slate-700">{titulo}</p>
      {texto && <p className="mt-1 max-w-sm text-sm text-slate-500">{texto}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  )
}

export function Etiqueta({ children, tono = 'gris' }: { children: ReactNode; tono?: 'gris' | 'verde' | 'ambar' }) {
  const tonos = {
    gris: 'bg-slate-100 text-slate-600',
    verde: 'bg-cancha-50 text-cancha-700',
    ambar: 'bg-amber-50 text-amber-700',
  }
  return <span className={cx('inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium', tonos[tono])}>{children}</span>
}

export function Camiseta({ numero, color }: { numero: number | null; color?: string | null }) {
  return (
    <span
      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold tabular-nums text-white"
      style={{ backgroundColor: color || '#17633b' }}
    >
      {numero ?? '–'}
    </span>
  )
}

export function Escudo({ nombre, color, grande }: { nombre: string; color?: string | null; grande?: boolean }) {
  const iniciales = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white',
        grande ? 'h-12 w-12 text-base' : 'h-8 w-8 text-xs',
      )}
      style={{ backgroundColor: color || '#64748b' }}
    >
      {iniciales}
    </span>
  )
}

// ---------- Tablas ----------

export interface Columna {
  texto: string
  clase?: string
  /** Si se pasa, el encabezado se puede tocar para ordenar. */
  onOrdenar?: () => void
  orden?: 'asc' | 'desc' | null
}

export function Tabla({ columnas, children }: { columnas: (string | Columna)[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            {columnas.map((c, i) => {
              const col: Columna = typeof c === 'string' ? { texto: c } : c
              return (
                <th key={i} className={cx('px-5 py-2.5 font-medium', col.clase)} aria-sort={col.orden === 'asc' ? 'ascending' : col.orden === 'desc' ? 'descending' : undefined}>
                  {col.onOrdenar ? (
                    <button
                      type="button"
                      onClick={col.onOrdenar}
                      className={cx('inline-flex items-center gap-1 uppercase tracking-wide hover:text-slate-900', col.orden && 'text-slate-900')}
                      title="Ordenar"
                    >
                      {col.texto}
                      <span className={cx('text-[10px]', !col.orden && 'opacity-30')}>{col.orden === 'asc' ? '▲' : col.orden === 'desc' ? '▼' : '▲▼'}</span>
                    </button>
                  ) : (
                    col.texto
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  )
}

export function Celda({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cx('px-5 py-2.5', className)}>{children}</td>
}

// ---------- Ventanas ----------

export function Modal({
  titulo,
  abierto,
  onCerrar,
  children,
  pie,
  ancho = 'md',
}: {
  titulo: string
  abierto: boolean
  onCerrar: () => void
  children: ReactNode
  pie?: ReactNode
  ancho?: 'md' | 'lg'
}) {
  useEffect(() => {
    if (!abierto) return
    const f = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [abierto, onCerrar])

  if (!abierto) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 pt-[8vh] backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={cx('w-full rounded-xl bg-white shadow-xl', ancho === 'lg' ? 'max-w-2xl' : 'max-w-md')}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
          <BotonIcono titulo="Cerrar" onClick={onCerrar}>
            <X size={18} />
          </BotonIcono>
        </div>
        <div className="space-y-4 px-5 py-4">{children}</div>
        {pie && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{pie}</div>}
      </div>
    </div>
  )
}

/** Formulario dentro de un modal: Enter guarda. */
export function ModalFormulario({
  titulo,
  abierto,
  onCerrar,
  onGuardar,
  ocupado,
  error,
  textoGuardar = 'Guardar',
  children,
  ancho,
}: {
  titulo: string
  abierto: boolean
  onCerrar: () => void
  onGuardar: () => void
  ocupado?: boolean
  error?: string | null
  textoGuardar?: string
  children: ReactNode
  ancho?: 'md' | 'lg'
}) {
  return (
    <Modal
      titulo={titulo}
      abierto={abierto}
      onCerrar={onCerrar}
      ancho={ancho}
      pie={
        <>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primario" type="submit" form="form-modal" disabled={ocupado}>
            {textoGuardar}
          </Boton>
        </>
      }
    >
      <form
        id="form-modal"
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          onGuardar()
        }}
        onKeyDown={(e) => {
          // Enter guarda aunque el foco haya quedado en un botón de opción (ej.: «Atajada»).
          const t = e.target as HTMLElement
          if (e.key === 'Enter' && t.tagName === 'BUTTON' && (t as HTMLButtonElement).type === 'button') {
            e.preventDefault()
            onGuardar()
          }
        }}
      >
        {children}
        <MensajeError>{error}</MensajeError>
      </form>
    </Modal>
  )
}

export function Confirmar({
  abierto,
  titulo,
  texto,
  textoConfirmar = 'Eliminar',
  onConfirmar,
  onCerrar,
  error,
  ocupado,
}: {
  abierto: boolean
  titulo: string
  texto: ReactNode
  textoConfirmar?: string
  onConfirmar: () => void
  onCerrar: () => void
  error?: string | null
  ocupado?: boolean
}) {
  return (
    <Modal
      titulo={titulo}
      abierto={abierto}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="peligro" onClick={onConfirmar} disabled={ocupado}>
            {textoConfirmar}
          </Boton>
        </>
      }
    >
      <div className="text-sm text-slate-600">{texto}</div>
      <MensajeError>{error}</MensajeError>
    </Modal>
  )
}

export function Cargando() {
  return <div className="px-5 py-10 text-center text-sm text-slate-400">Cargando…</div>
}

export function Buscador({ valor, onCambio, placeholder }: { valor: string; onCambio: (v: string) => void; placeholder: string }) {
  return (
    <Entrada
      type="search"
      value={valor}
      onChange={(e) => onCambio(e.target.value)}
      placeholder={placeholder}
      className="max-w-xs"
    />
  )
}

// ---------- Pestañas y opciones ----------

export function Pestanas<T extends string>({
  valor,
  onCambio,
  opciones,
}: {
  valor: T
  onCambio: (v: T) => void
  opciones: { valor: T; texto: ReactNode }[]
}) {
  return (
    <div className="mb-5 flex gap-1 border-b border-slate-200">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          onClick={() => onCambio(o.valor)}
          className={cx(
            '-mb-px border-b-2 px-3.5 py-2 text-sm font-medium transition-colors',
            valor === o.valor ? 'border-cancha-600 text-cancha-700' : 'border-transparent text-slate-500 hover:text-slate-800',
          )}
        >
          {o.texto}
        </button>
      ))}
    </div>
  )
}

/** Grupo de botones para elegir una opción (más cómodo que una lista en la tablet). */
export function Opciones<T extends string>({
  valor,
  onCambio,
  opciones,
  chico,
}: {
  valor: T
  onCambio: (v: T) => void
  opciones: { valor: T; texto: ReactNode }[]
  chico?: boolean
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          onClick={() => onCambio(o.valor)}
          className={cx(
            'rounded-md font-medium transition-colors',
            chico ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
            valor === o.valor ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800',
          )}
        >
          {o.texto}
        </button>
      ))}
    </div>
  )
}
