import { ArrowDown, ArrowUp, Download, Plus, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Boton, BotonIcono, Confirmar, Encabezado, Entrada, Etiqueta, MensajeError, Tarjeta, TituloSeccion } from '../components/ui'
import * as repo from '../data/repo'
import { exportarRespaldo, importarRespaldo, type Respaldo } from '../data/respaldo'
import type { OrigenJugada } from '../data/tipos'
import { useAccion, useDatos } from '../lib/datos'

export function Configuracion() {
  return (
    <>
      <Encabezado titulo="Configuración" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Origenes />
        <RespaldoDatos />
      </div>
    </>
  )
}

function Origenes() {
  const { datos } = useDatos(repo.listarOrigenes, [])
  const [nuevo, setNuevo] = useState('')
  const accion = useAccion()

  async function agregar() {
    if (await accion.ejecutar(() => repo.crearOrigen(nuevo))) setNuevo('')
  }

  return (
    <Tarjeta>
      <TituloSeccion>Origen de la jugada</TituloSeccion>
      <p className="px-5 pt-3 text-sm text-slate-500">
        Lista usada en remates, situaciones claras y goles (siempre opcional). Las predefinidas no se borran, pero se pueden desactivar.
      </p>
      <ul className="mt-2 divide-y divide-slate-100">
        {datos?.map((o, i) => (
          <FilaOrigen key={o.id} origen={o} primero={i === 0} ultimo={i === datos.length - 1} onAccion={accion.ejecutar} />
        ))}
      </ul>
      <form
        className="flex gap-2 border-t border-slate-100 px-5 py-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (nuevo.trim()) agregar()
        }}
      >
        <Entrada value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder="Nuevo origen, ej.: Error del rival" />
        <Boton type="submit" disabled={!nuevo.trim()}>
          <Plus size={16} /> Agregar
        </Boton>
      </form>
      {accion.error && (
        <div className="px-5 pb-3">
          <MensajeError>{accion.error}</MensajeError>
        </div>
      )}
    </Tarjeta>
  )
}

function FilaOrigen({
  origen,
  primero,
  ultimo,
  onAccion,
}: {
  origen: OrigenJugada
  primero: boolean
  ultimo: boolean
  onAccion: <T>(f: () => Promise<T>) => Promise<T | undefined>
}) {
  const [nombre, setNombre] = useState(origen.nombre)
  return (
    <li className="flex items-center gap-2 px-5 py-2">
      <input
        type="checkbox"
        checked={origen.activo}
        title={origen.activo ? 'Activo' : 'Inactivo'}
        onChange={(e) => onAccion(() => repo.actualizarOrigen(origen.id, { nombre: origen.nombre, activo: e.target.checked }))}
        className="accent-cancha-700"
      />
      <input
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        onBlur={() => nombre !== origen.nombre && onAccion(() => repo.actualizarOrigen(origen.id, { nombre, activo: origen.activo }))}
        className={`min-w-0 flex-1 rounded-md border border-transparent px-2 py-1 text-sm hover:border-slate-200 focus:border-cancha-600 focus:outline-none ${
          origen.activo ? 'text-slate-800' : 'text-slate-400 line-through'
        }`}
      />
      {origen.es_sistema && <Etiqueta>Predefinido</Etiqueta>}
      <BotonIcono titulo="Subir" disabled={primero} onClick={() => onAccion(() => repo.moverOrigen(origen.id, -1))}>
        <ArrowUp size={14} />
      </BotonIcono>
      <BotonIcono titulo="Bajar" disabled={ultimo} onClick={() => onAccion(() => repo.moverOrigen(origen.id, 1))}>
        <ArrowDown size={14} />
      </BotonIcono>
      <BotonIcono titulo="Eliminar" disabled={origen.es_sistema} onClick={() => onAccion(() => repo.eliminarOrigen(origen.id))}>
        <Trash2 size={14} />
      </BotonIcono>
    </li>
  )
}

function RespaldoDatos() {
  const archivo = useRef<HTMLInputElement>(null)
  const [pendiente, setPendiente] = useState<Respaldo | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)
  const accion = useAccion()

  async function descargar() {
    const r = await accion.ejecutar(exportarRespaldo)
    if (!r) return
    const blob = new Blob([JSON.stringify(r)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `videoanalisis-respaldo-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    setMensaje('Respaldo descargado.')
  }

  async function leerArchivo(f: File) {
    setMensaje(null)
    try {
      setPendiente(JSON.parse(await f.text()))
    } catch {
      setMensaje('El archivo no se pudo leer.')
    }
  }

  return (
    <Tarjeta>
      <TituloSeccion>Copia de seguridad</TituloSeccion>
      <div className="space-y-4 px-5 py-4 text-sm text-slate-600">
        <p>
          Por ahora los datos se guardan <b>en este navegador, en esta computadora</b>. Descargá una copia de seguridad cada tanto
          (y antes de borrar el historial del navegador). Con ese archivo podés recuperar todo o pasar los datos a otra computadora.
        </p>
        <div className="flex flex-wrap gap-2">
          <Boton variante="primario" onClick={descargar} disabled={accion.ocupado}>
            <Download size={16} /> Descargar copia
          </Boton>
          <Boton onClick={() => archivo.current?.click()}>
            <Upload size={16} /> Restaurar desde archivo
          </Boton>
          <input
            ref={archivo}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) leerArchivo(f)
              e.target.value = ''
            }}
          />
        </div>
        {mensaje && <p className="text-cancha-700">{mensaje}</p>}
        <MensajeError>{!pendiente && accion.error}</MensajeError>
      </div>
      <Confirmar
        abierto={!!pendiente}
        titulo="Restaurar copia de seguridad"
        texto={
          <>
            Se van a <b>reemplazar todos los datos actuales</b> por los de la copia
            {pendiente?.creado_en ? ` del ${new Date(pendiente.creado_en).toLocaleString('es')}` : ''}. Esta acción no se puede deshacer.
          </>
        }
        textoConfirmar="Reemplazar todo"
        onCerrar={() => {
          setPendiente(null)
          accion.limpiarError()
        }}
        onConfirmar={async () => {
          const ok = await accion.ejecutar(() => importarRespaldo(pendiente!).then(() => true))
          if (ok) {
            setPendiente(null)
            setMensaje('Datos restaurados.')
          }
        }}
        error={accion.error}
        ocupado={accion.ocupado}
      />
    </Tarjeta>
  )
}
