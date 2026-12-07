import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  Boton,
  Buscador,
  Camiseta,
  Campo,
  Cargando,
  Celda,
  Encabezado,
  Entrada,
  Etiqueta,
  ModalFormulario,
  Selector,
  Tabla,
  Tarjeta,
  Vacio,
} from '../components/ui'
import * as repo from '../data/repo'
import type { Jugador, Pie } from '../data/tipos'
import { useAccion, useDatos } from '../lib/datos'
import { nombrePosicion, normalizar, PIES, POSICIONES } from '../lib/futbol'

export function Jugadores() {
  const { datos, cargando } = useDatos(repo.listarJugadores, [])
  const [filtro, setFiltro] = useState('')
  const [equipo, setEquipo] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const [verArchivados, setVerArchivados] = useState(false)
  const navigate = useNavigate()

  const equipos = useMemo(
    () => [...new Set((datos ?? []).map((j) => j.equipo_actual).filter((e): e is string => !!e))].sort(),
    [datos],
  )
  const visibles = (datos ?? []).filter(
    (j) =>
      (verArchivados || !j.archivado) &&
      (!equipo || j.equipo_actual === equipo || (equipo === '__sin' && !j.equipo_actual)) &&
      normalizar(`${j.nombre} ${j.apellido}`).includes(normalizar(filtro)),
  )

  return (
    <>
      <Encabezado
        titulo="Jugadores"
        subtitulo="Todos los jugadores cargados. Cada jugador existe una sola vez y conserva su historial de equipos."
        acciones={
          <Boton variante="primario" onClick={() => setNuevo(true)}>
            <Plus size={16} /> Nuevo jugador
          </Boton>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Buscador valor={filtro} onCambio={setFiltro} placeholder="Buscar por nombre o apellido…" />
        <Selector value={equipo} onChange={(e) => setEquipo(e.target.value)} className="w-52">
          <option value="">Todos los equipos</option>
          {equipos.map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
          <option value="__sin">Sin equipo</option>
        </Selector>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={verArchivados} onChange={(e) => setVerArchivados(e.target.checked)} className="accent-cancha-700" />
          Mostrar archivados
        </label>
        <span className="ml-auto text-sm text-slate-500">{visibles.length} jugadores</span>
      </div>
      <Tarjeta>
        {cargando && !datos ? (
          <Cargando />
        ) : !visibles.length ? (
          <Vacio
            titulo={datos?.length ? 'Ningún jugador coincide' : 'Todavía no hay jugadores'}
            texto={datos?.length ? undefined : 'Lo más rápido es cargarlos desde la plantilla de cada equipo.'}
            accion={
              !datos?.length && (
                <Link to="/equipos">
                  <Boton variante="primario">Ir a Equipos</Boton>
                </Link>
              )
            }
          />
        ) : (
          <Tabla columnas={[{ texto: 'N°', clase: 'w-14' }, 'Jugador', 'Posición', 'Equipo actual', 'Pie']}>
            {visibles.map((j) => (
              <tr
                key={j.id}
                onClick={() => navigate(`/jugadores/${j.id}`)}
                className={`cursor-pointer hover:bg-slate-50 ${j.archivado ? 'opacity-55' : ''}`}
              >
                <Celda>
                  <Camiseta numero={j.numero_actual} color={j.equipo_actual ? undefined : '#94a3b8'} />
                </Celda>
                <Celda className="font-medium text-slate-900">
                  {j.apellido}, {j.nombre} {j.archivado && <Etiqueta>Archivado</Etiqueta>}
                </Celda>
                <Celda>{nombrePosicion(j.posicion)}</Celda>
                <Celda>{j.equipo_actual ?? <span className="text-slate-400">—</span>}</Celda>
                <Celda className="capitalize">{j.pie ?? ''}</Celda>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
      {nuevo && <FormJugador jugador={null} onCerrar={() => setNuevo(false)} />}
    </>
  )
}

export function FormJugador({ jugador, onCerrar }: { jugador: Jugador | null; onCerrar: () => void }) {
  const [nombre, setNombre] = useState(jugador?.nombre ?? '')
  const [apellido, setApellido] = useState(jugador?.apellido ?? '')
  const [nacimiento, setNacimiento] = useState(jugador?.fecha_nacimiento ?? '')
  const [posicion, setPosicion] = useState(jugador?.posicion ?? '')
  const [pie, setPie] = useState<Pie | ''>(jugador?.pie ?? '')
  const { ejecutar, ocupado, error } = useAccion()

  async function guardar() {
    const d = { nombre, apellido, fecha_nacimiento: nacimiento, posicion, pie: pie || null }
    const ok = await ejecutar(async () => {
      if (jugador) await repo.actualizarJugador(jugador.id, d)
      else await repo.crearJugador(d)
      return true
    })
    if (ok) onCerrar()
  }

  return (
    <ModalFormulario titulo={jugador ? 'Editar jugador' : 'Nuevo jugador'} abierto onCerrar={onCerrar} onGuardar={guardar} ocupado={ocupado} error={error}>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Nombre">{(id) => <Entrada id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus />}</Campo>
        <Campo etiqueta="Apellido">{(id) => <Entrada id={id} value={apellido} onChange={(e) => setApellido(e.target.value)} />}</Campo>
        <Campo etiqueta="Posición habitual (opcional)" className="col-span-2">
          {(id) => (
            <Selector id={id} value={posicion} onChange={(e) => setPosicion(e.target.value)}>
              <option value="">Sin posición</option>
              {POSICIONES.map((p) => (
                <option key={p.codigo} value={p.codigo}>
                  {p.nombre}
                </option>
              ))}
            </Selector>
          )}
        </Campo>
        <Campo etiqueta="Fecha de nacimiento (opcional)">
          {(id) => <Entrada id={id} type="date" value={nacimiento} onChange={(e) => setNacimiento(e.target.value)} />}
        </Campo>
        <Campo etiqueta="Pie hábil (opcional)">
          {(id) => (
            <Selector id={id} value={pie} onChange={(e) => setPie(e.target.value as Pie | '')}>
              <option value="">—</option>
              {PIES.map((p) => (
                <option key={p.valor} value={p.valor}>
                  {p.nombre}
                </option>
              ))}
            </Selector>
          )}
        </Campo>
      </div>
      {!jugador && <p className="text-xs text-slate-500">Para sumarlo a un equipo, agregalo desde la plantilla del equipo.</p>}
    </ModalFormulario>
  )
}
