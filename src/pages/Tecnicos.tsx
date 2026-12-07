import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import {
  Boton,
  BotonIcono,
  Campo,
  Cargando,
  Celda,
  Confirmar,
  Encabezado,
  Entrada,
  Etiqueta,
  Modal,
  ModalFormulario,
  Tabla,
  Tarjeta,
  Vacio,
} from '../components/ui'
import * as repo from '../data/repo'
import type { Tecnico } from '../data/tipos'
import { useAccion, useDatos } from '../lib/datos'
import { formatoFecha } from '../lib/futbol'

export function Tecnicos() {
  const { datos, cargando } = useDatos(repo.listarTecnicos, [])
  const [editando, setEditando] = useState<Tecnico | 'nuevo' | null>(null)
  const [viendo, setViendo] = useState<Tecnico | null>(null)
  const [borrando, setBorrando] = useState<Tecnico | null>(null)
  const borrar = useAccion()
  const archivar = useAccion()

  return (
    <>
      <Encabezado
        titulo="Técnicos"
        subtitulo="Los técnicos se asignan a cada equipo por temporada, desde la página del equipo."
        acciones={
          <Boton variante="primario" onClick={() => setEditando('nuevo')}>
            <Plus size={16} /> Nuevo técnico
          </Boton>
        }
      />
      <Tarjeta>
        {cargando && !datos ? (
          <Cargando />
        ) : !datos?.length ? (
          <Vacio titulo="Todavía no hay técnicos" />
        ) : (
          <Tabla columnas={['Técnico', 'Último equipo', { texto: '', clase: 'w-32' }]}>
            {datos.map((t) => (
              <tr key={t.id} className={t.archivado ? 'opacity-55' : ''}>
                <Celda>
                  <button className="font-medium text-slate-900 hover:text-cancha-700" onClick={() => setViendo(t)}>
                    {t.apellido}, {t.nombre}
                  </button>{' '}
                  {t.archivado && <Etiqueta>Archivado</Etiqueta>}
                </Celda>
                <Celda>{t.equipo_actual ?? <span className="text-slate-400">—</span>}</Celda>
                <Celda className="text-right whitespace-nowrap">
                  <BotonIcono titulo="Editar" onClick={() => setEditando(t)}>
                    <Pencil size={15} />
                  </BotonIcono>
                  <BotonIcono
                    titulo={t.archivado ? 'Desarchivar' : 'Archivar'}
                    onClick={() => archivar.ejecutar(() => repo.archivarTecnico(t.id, !t.archivado))}
                  >
                    {t.archivado ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                  </BotonIcono>
                  <BotonIcono titulo="Eliminar" onClick={() => setBorrando(t)}>
                    <Trash2 size={15} />
                  </BotonIcono>
                </Celda>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>

      {editando && <FormTecnico tecnico={editando === 'nuevo' ? null : editando} onCerrar={() => setEditando(null)} />}
      {viendo && <Trayectoria tecnico={viendo} onCerrar={() => setViendo(null)} />}
      <Confirmar
        abierto={!!borrando}
        titulo="Eliminar técnico"
        texto={
          <>
            ¿Eliminar a <b>{borrando?.nombre} {borrando?.apellido}</b>? Se quitan sus asignaciones a equipos. Si dirigió partidos
            registrados no se puede eliminar.
          </>
        }
        onCerrar={() => {
          setBorrando(null)
          borrar.limpiarError()
        }}
        onConfirmar={async () => {
          if (await borrar.ejecutar(() => repo.eliminarTecnico(borrando!.id).then(() => true))) setBorrando(null)
        }}
        error={borrar.error}
        ocupado={borrar.ocupado}
      />
    </>
  )
}

function FormTecnico({ tecnico, onCerrar }: { tecnico: Tecnico | null; onCerrar: () => void }) {
  const [nombre, setNombre] = useState(tecnico?.nombre ?? '')
  const [apellido, setApellido] = useState(tecnico?.apellido ?? '')
  const { ejecutar, ocupado, error } = useAccion()

  async function guardar() {
    const ok = await ejecutar(async () => {
      if (tecnico) await repo.actualizarTecnico(tecnico.id, { nombre, apellido })
      else await repo.crearTecnico({ nombre, apellido })
      return true
    })
    if (ok) onCerrar()
  }

  return (
    <ModalFormulario titulo={tecnico ? 'Editar técnico' : 'Nuevo técnico'} abierto onCerrar={onCerrar} onGuardar={guardar} ocupado={ocupado} error={error}>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Nombre">{(id) => <Entrada id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus />}</Campo>
        <Campo etiqueta="Apellido">{(id) => <Entrada id={id} value={apellido} onChange={(e) => setApellido(e.target.value)} />}</Campo>
      </div>
    </ModalFormulario>
  )
}

function Trayectoria({ tecnico, onCerrar }: { tecnico: Tecnico; onCerrar: () => void }) {
  const { datos } = useDatos(() => repo.equiposDeTecnico(tecnico.id), [tecnico.id])
  return (
    <Modal titulo={`${tecnico.nombre} ${tecnico.apellido}`} abierto onCerrar={onCerrar}>
      {!datos?.length ? (
        <p className="text-sm text-slate-500">No está asignado a ningún equipo.</p>
      ) : (
        <ul className="divide-y divide-slate-100 text-sm">
          {datos.map((a) => (
            <li key={a.id} className="flex items-center justify-between py-2">
              <Link to={`/equipos/${a.equipo_id}`} className="font-medium text-slate-900 hover:text-cancha-700" onClick={onCerrar}>
                {a.equipo_nombre}
              </Link>
              <span className="text-xs text-slate-500">
                {a.temporada_nombre}
                {(a.fecha_desde || a.fecha_hasta) && ` · ${formatoFecha(a.fecha_desde) || '…'} – ${formatoFecha(a.fecha_hasta) || 'actualidad'}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
