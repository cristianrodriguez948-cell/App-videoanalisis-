import { Archive, ArchiveRestore, ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Boton, Camiseta, Cargando, Celda, Confirmar, Encabezado, Etiqueta, Tabla, Tarjeta, TituloSeccion, Vacio } from '../components/ui'
import * as repo from '../data/repo'
import type { Id } from '../data/tipos'
import { useAccion, useDatos } from '../lib/datos'
import { formatoFecha, nombrePosicion } from '../lib/futbol'
import { FormJugador } from './Jugadores'
import { EstadisticasJugador } from '../components/EstadisticasJugador'

function edad(nacimiento: string | null): number | null {
  if (!nacimiento) return null
  const n = new Date(nacimiento + 'T00:00:00')
  const hoy = new Date()
  let e = hoy.getFullYear() - n.getFullYear()
  if (hoy.getMonth() < n.getMonth() || (hoy.getMonth() === n.getMonth() && hoy.getDate() < n.getDate())) e--
  return e
}

export function JugadorDetalle() {
  const { id } = useParams() as { id: Id }
  const navigate = useNavigate()
  const { datos: j, cargando } = useDatos(() => repo.obtenerJugador(id), [id])
  const { datos: historial } = useDatos(() => repo.historialJugador(id), [id])
  const [editando, setEditando] = useState(false)
  const [borrando, setBorrando] = useState(false)
  const borrar = useAccion()
  const archivar = useAccion()

  if (cargando && !j) return <Cargando />
  if (!j) return <Vacio titulo="El jugador no existe" accion={<Link to="/jugadores">Volver a Jugadores</Link>} />

  const datos = [
    ['Posición habitual', nombrePosicion(j.posicion) || '—'],
    ['Fecha de nacimiento', j.fecha_nacimiento ? `${formatoFecha(j.fecha_nacimiento)} (${edad(j.fecha_nacimiento)} años)` : '—'],
    ['Pie hábil', j.pie ? j.pie[0].toUpperCase() + j.pie.slice(1) : '—'],
  ]

  return (
    <>
      <Link to="/jugadores" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={15} /> Jugadores
      </Link>
      <Encabezado
        titulo={
          <span className="flex items-center gap-3">
            {j.nombre} {j.apellido} {j.archivado && <Etiqueta>Archivado</Etiqueta>}
          </span>
        }
        acciones={
          <>
            <Boton onClick={() => setEditando(true)}>
              <Pencil size={15} /> Editar
            </Boton>
            <Boton onClick={() => archivar.ejecutar(() => repo.archivarJugador(j.id, !j.archivado))}>
              {j.archivado ? <ArchiveRestore size={15} /> : <Archive size={15} />}
              {j.archivado ? 'Desarchivar' : 'Archivar'}
            </Boton>
            <Boton variante="fantasma" onClick={() => setBorrando(true)}>
              <Trash2 size={15} /> Eliminar
            </Boton>
          </>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Tarjeta>
          <TituloSeccion>Datos</TituloSeccion>
          <dl className="divide-y divide-slate-100 text-sm">
            {datos.map(([k, v]) => (
              <div key={k} className="flex justify-between px-5 py-2.5">
                <dt className="text-slate-500">{k}</dt>
                <dd className="font-medium text-slate-800">{v}</dd>
              </div>
            ))}
          </dl>
        </Tarjeta>
        <Tarjeta className="lg:col-span-2">
          <TituloSeccion>Trayectoria</TituloSeccion>
          {!historial?.length ? (
            <p className="px-5 py-4 text-sm text-slate-400">No figura en ninguna plantilla.</p>
          ) : (
            <Tabla columnas={['Temporada', 'Equipo', { texto: 'N°', clase: 'w-14' }, 'Posición', '']}>
              {historial.map((h) => (
                <tr key={h.id}>
                  <Celda className="tabular-nums">{h.temporada_nombre}</Celda>
                  <Celda>
                    <Link to={`/equipos/${h.equipo_id}`} className="font-medium text-slate-900 hover:text-cancha-700">
                      {h.equipo_nombre}
                    </Link>
                  </Celda>
                  <Celda>
                    <Camiseta numero={h.numero} />
                  </Celda>
                  <Celda>{nombrePosicion(h.posicion)}</Celda>
                  <Celda>{h.fecha_baja && <Etiqueta tono="ambar">Baja {formatoFecha(h.fecha_baja)}</Etiqueta>}</Celda>
                </tr>
              ))}
            </Tabla>
          )}
        </Tarjeta>
      </div>
      <EstadisticasJugador jugadorId={j.id} />

      {editando && <FormJugador jugador={j} onCerrar={() => setEditando(false)} />}
      <Confirmar
        abierto={borrando}
        titulo="Eliminar jugador"
        texto={
          <>
            ¿Eliminar a <b>{j.nombre} {j.apellido}</b>? Se quita también de todas las plantillas. Si participó en partidos no se puede
            eliminar: archivalo.
          </>
        }
        onCerrar={() => {
          setBorrando(false)
          borrar.limpiarError()
        }}
        onConfirmar={async () => {
          if (await borrar.ejecutar(() => repo.eliminarJugador(j.id).then(() => true))) navigate('/jugadores')
        }}
        error={borrar.error}
        ocupado={borrar.ocupado}
      />
    </>
  )
}
