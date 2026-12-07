import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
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
  ModalFormulario,
  Tabla,
  Tarjeta,
  Vacio,
} from '../components/ui'
import * as repo from '../data/repo'
import type { Temporada } from '../data/tipos'
import { useAccion, useDatos } from '../lib/datos'

export function Temporadas() {
  const { datos, cargando } = useDatos(repo.listarTemporadas, [])
  const [editando, setEditando] = useState<Temporada | 'nueva' | null>(null)
  const [borrando, setBorrando] = useState<Temporada | null>(null)
  const borrar = useAccion()
  const archivar = useAccion()

  return (
    <>
      <Encabezado
        titulo="Temporadas"
        subtitulo="Cada campeonato pertenece a una temporada. Las plantillas se cargan por temporada."
        acciones={
          <Boton variante="primario" onClick={() => setEditando('nueva')}>
            <Plus size={16} /> Nueva temporada
          </Boton>
        }
      />
      <Tarjeta>
        {cargando && !datos ? (
          <Cargando />
        ) : !datos?.length ? (
          <Vacio
            titulo="Todavía no hay temporadas"
            texto="Creá la primera, por ejemplo 2026."
            accion={
              <Boton variante="primario" onClick={() => setEditando('nueva')}>
                <Plus size={16} /> Nueva temporada
              </Boton>
            }
          />
        ) : (
          <Tabla columnas={['Nombre', 'Año', '', { texto: '', clase: 'w-32' }]}>
            {datos.map((t) => (
              <tr key={t.id} className={t.archivado ? 'opacity-55' : ''}>
                <Celda className="font-medium text-slate-900">{t.nombre}</Celda>
                <Celda className="tabular-nums">{t.anio}</Celda>
                <Celda>{t.archivado && <Etiqueta>Archivada</Etiqueta>}</Celda>
                <Celda className="text-right whitespace-nowrap">
                  <BotonIcono titulo="Editar" onClick={() => setEditando(t)}>
                    <Pencil size={15} />
                  </BotonIcono>
                  <BotonIcono
                    titulo={t.archivado ? 'Desarchivar' : 'Archivar'}
                    onClick={() => archivar.ejecutar(() => repo.archivarTemporada(t.id, !t.archivado))}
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

      {editando && <FormTemporada temporada={editando === 'nueva' ? null : editando} onCerrar={() => setEditando(null)} />}

      <Confirmar
        abierto={!!borrando}
        titulo="Eliminar temporada"
        texto={
          <>
            ¿Eliminar la temporada <b>{borrando?.nombre}</b>? Solo se puede eliminar si no tiene campeonatos ni plantillas.
          </>
        }
        onCerrar={() => {
          setBorrando(null)
          borrar.limpiarError()
        }}
        onConfirmar={async () => {
          const ok = await borrar.ejecutar(() => repo.eliminarTemporada(borrando!.id).then(() => true))
          if (ok) setBorrando(null)
        }}
        error={borrar.error}
        ocupado={borrar.ocupado}
      />
    </>
  )
}

function FormTemporada({ temporada, onCerrar }: { temporada: Temporada | null; onCerrar: () => void }) {
  const [anio, setAnio] = useState(String(temporada?.anio ?? new Date().getFullYear()))
  const [nombre, setNombre] = useState(temporada?.nombre ?? '')
  const { ejecutar, ocupado, error } = useAccion()

  async function guardar() {
    const d = { nombre, anio: Number(anio) }
    const ok = await ejecutar(async () => {
      if (temporada) await repo.actualizarTemporada(temporada.id, d)
      else await repo.crearTemporada(d)
      return true
    })
    if (ok) onCerrar()
  }

  return (
    <ModalFormulario
      titulo={temporada ? 'Editar temporada' : 'Nueva temporada'}
      abierto
      onCerrar={onCerrar}
      onGuardar={guardar}
      ocupado={ocupado}
      error={error}
    >
      <Campo etiqueta="Año">
        {(id) => <Entrada id={id} type="number" value={anio} onChange={(e) => setAnio(e.target.value)} autoFocus />}
      </Campo>
      <Campo etiqueta="Nombre (opcional)" ayuda='Si lo dejás vacío se usa el año. Ejemplo: "2025/26".'>
        {(id) => <Entrada id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={anio} />}
      </Campo>
    </ModalFormulario>
  )
}
