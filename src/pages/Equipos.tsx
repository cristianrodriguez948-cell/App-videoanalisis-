import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import {
  Boton,
  Buscador,
  Campo,
  Cargando,
  Encabezado,
  Entrada,
  Escudo,
  Etiqueta,
  ModalFormulario,
  Tarjeta,
  Vacio,
} from '../components/ui'
import * as repo from '../data/repo'
import type { Equipo } from '../data/tipos'
import { useAccion, useDatos } from '../lib/datos'
import { normalizar } from '../lib/futbol'

export function Equipos() {
  const { datos, cargando } = useDatos(repo.listarEquipos, [])
  const [nuevo, setNuevo] = useState(false)
  const [filtro, setFiltro] = useState('')
  const [verArchivados, setVerArchivados] = useState(false)

  const visibles = (datos ?? []).filter(
    (e) => (verArchivados || !e.archivado) && normalizar(e.nombre).includes(normalizar(filtro)),
  )
  const archivados = (datos ?? []).filter((e) => e.archivado).length

  return (
    <>
      <Encabezado
        titulo="Equipos"
        subtitulo="Entrá a un equipo para cargar su plantilla y sus técnicos por temporada."
        acciones={
          <Boton variante="primario" onClick={() => setNuevo(true)}>
            <Plus size={16} /> Nuevo equipo
          </Boton>
        }
      />
      <div className="mb-4 flex items-center gap-4">
        <Buscador valor={filtro} onCambio={setFiltro} placeholder="Buscar equipo…" />
        {archivados > 0 && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={verArchivados} onChange={(e) => setVerArchivados(e.target.checked)} className="accent-cancha-700" />
            Mostrar archivados ({archivados})
          </label>
        )}
      </div>
      {cargando && !datos ? (
        <Tarjeta>
          <Cargando />
        </Tarjeta>
      ) : !visibles.length ? (
        <Tarjeta>
          <Vacio
            titulo={datos?.length ? 'Ningún equipo coincide' : 'Todavía no hay equipos'}
            texto={datos?.length ? undefined : 'Creá los equipos que vas a analizar y sus rivales.'}
          />
        </Tarjeta>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibles.map((e) => (
            <Link
              key={e.id}
              to={`/equipos/${e.id}`}
              className={`group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-cancha-200 ${
                e.archivado ? 'opacity-55' : ''
              }`}
            >
              <Escudo nombre={e.nombre} color={e.color} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-slate-900">{e.nombre}</div>
                <div className="text-xs text-slate-500">
                  {e.nombre_corto} {e.archivado && <Etiqueta>Archivado</Etiqueta>}
                </div>
              </div>
              <ChevronRight size={16} className="text-slate-300 group-hover:text-cancha-600" />
            </Link>
          ))}
        </div>
      )}
      {nuevo && <FormEquipo equipo={null} onCerrar={() => setNuevo(false)} />}
    </>
  )
}

const COLORES = ['#17633b', '#1d4ed8', '#b91c1c', '#0f172a', '#7c3aed', '#ca8a04', '#0891b2', '#c2410c', '#be185d', '#64748b']

export function FormEquipo({ equipo, onCerrar }: { equipo: Equipo | null; onCerrar: () => void }) {
  const [nombre, setNombre] = useState(equipo?.nombre ?? '')
  const [corto, setCorto] = useState(equipo?.nombre_corto ?? '')
  const [color, setColor] = useState(equipo?.color ?? COLORES[0])
  const { ejecutar, ocupado, error } = useAccion()

  async function guardar() {
    const d = { nombre, nombre_corto: corto, color }
    const ok = await ejecutar(async () => {
      if (equipo) await repo.actualizarEquipo(equipo.id, d)
      else await repo.crearEquipo(d)
      return true
    })
    if (ok) onCerrar()
  }

  return (
    <ModalFormulario titulo={equipo ? 'Editar equipo' : 'Nuevo equipo'} abierto onCerrar={onCerrar} onGuardar={guardar} ocupado={ocupado} error={error}>
      <Campo etiqueta="Nombre">
        {(id) => <Entrada id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus />}
      </Campo>
      <Campo etiqueta="Abreviatura (opcional)" ayuda="Se usa en tablas y gráficos. Ej.: NAC, PEÑ.">
        {(id) => <Entrada id={id} value={corto} maxLength={5} onChange={(e) => setCorto(e.target.value.toUpperCase())} />}
      </Campo>
      <div>
        <span className="text-xs font-medium text-slate-600">Color</span>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {COLORES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={`Color ${c}`}
              className={`h-7 w-7 rounded-full ring-offset-2 ${color === c ? 'ring-2 ring-slate-800' : ''}`}
              style={{ backgroundColor: c }}
            />
          ))}
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-7 w-9 cursor-pointer rounded" title="Otro color" />
        </div>
      </div>
    </ModalFormulario>
  )
}
