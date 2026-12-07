import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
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
  Escudo,
  Etiqueta,
  ModalFormulario,
  Selector,
  Tabla,
  Tarjeta,
  Vacio,
} from '../components/ui'
import * as repo from '../data/repo'
import type { Campeonato, Id, TipoCampeonato } from '../data/tipos'
import { useAccion, useDatos } from '../lib/datos'
import { nombreTipoCampeonato, normalizar, TIPOS_CAMPEONATO } from '../lib/futbol'

export function Campeonatos() {
  const [temporadaId, setTemporadaId] = useState<Id | ''>('')
  const { datos: temporadas } = useDatos(repo.listarTemporadas, [])
  const { datos, cargando } = useDatos(() => repo.listarCampeonatos(temporadaId || null), [temporadaId])
  const [editando, setEditando] = useState<Campeonato | 'nuevo' | null>(null)
  const [borrando, setBorrando] = useState<Campeonato | null>(null)
  const borrar = useAccion()
  const archivar = useAccion()

  const sinTemporadas = temporadas && temporadas.length === 0

  return (
    <>
      <Encabezado
        titulo="Campeonatos"
        subtitulo="Cada campeonato tiene su temporada y sus equipos participantes. Después sirven como filtro de las estadísticas."
        acciones={
          <>
            <Selector value={temporadaId} onChange={(e) => setTemporadaId(e.target.value)} className="w-44">
              <option value="">Todas las temporadas</option>
              {temporadas?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </Selector>
            <Boton variante="primario" onClick={() => setEditando('nuevo')} disabled={sinTemporadas}>
              <Plus size={16} /> Nuevo campeonato
            </Boton>
          </>
        }
      />
      <Tarjeta>
        {cargando && !datos ? (
          <Cargando />
        ) : sinTemporadas ? (
          <Vacio
            titulo="Primero creá una temporada"
            texto="Los campeonatos se crean dentro de una temporada."
            accion={
              <Link to="/temporadas">
                <Boton variante="primario">Ir a Temporadas</Boton>
              </Link>
            }
          />
        ) : !datos?.length ? (
          <Vacio titulo="No hay campeonatos" texto="Creá un campeonato y elegí sus equipos participantes." />
        ) : (
          <Tabla columnas={['Campeonato', 'Temporada', 'Tipo', 'Equipos', { texto: '', clase: 'w-32' }]}>
            {datos.map((c) => (
              <tr key={c.id} className={c.archivado ? 'opacity-55' : ''}>
                <Celda className="font-medium text-slate-900">
                  <Link to={`/campeonatos/${c.id}`} className="hover:text-cancha-700 hover:underline">
                    {c.nombre}
                  </Link>{' '}
                  {c.archivado && <Etiqueta>Archivado</Etiqueta>}
                </Celda>
                <Celda>{c.temporada_nombre}</Celda>
                <Celda>
                  <Etiqueta tono="verde">{nombreTipoCampeonato(c.tipo)}</Etiqueta>
                </Celda>
                <Celda className="max-w-md">
                  <span className="font-medium tabular-nums">{c.cantidad_equipos}</span>
                  {c.equipos_nombres && (
                    <span className="ml-2 line-clamp-1 inline text-xs text-slate-500" title={c.equipos_nombres}>
                      {c.equipos_nombres}
                    </span>
                  )}
                </Celda>
                <Celda className="text-right whitespace-nowrap">
                  <BotonIcono titulo="Editar" onClick={() => setEditando(c)}>
                    <Pencil size={15} />
                  </BotonIcono>
                  <BotonIcono
                    titulo={c.archivado ? 'Desarchivar' : 'Archivar'}
                    onClick={() => archivar.ejecutar(() => repo.archivarCampeonato(c.id, !c.archivado))}
                  >
                    {c.archivado ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                  </BotonIcono>
                  <BotonIcono titulo="Eliminar" onClick={() => setBorrando(c)}>
                    <Trash2 size={15} />
                  </BotonIcono>
                </Celda>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>

      {editando && (
        <FormCampeonato
          campeonato={editando === 'nuevo' ? null : editando}
          temporadaPorDefecto={temporadaId || temporadas?.find((t) => !t.archivado)?.id || ''}
          onCerrar={() => setEditando(null)}
        />
      )}

      <Confirmar
        abierto={!!borrando}
        titulo="Eliminar campeonato"
        texto={
          <>
            ¿Eliminar <b>{borrando?.nombre}</b> ({borrando?.temporada_nombre})? Solo se puede si no tiene partidos cargados. Los
            equipos no se eliminan.
          </>
        }
        onCerrar={() => {
          setBorrando(null)
          borrar.limpiarError()
        }}
        onConfirmar={async () => {
          if (await borrar.ejecutar(() => repo.eliminarCampeonato(borrando!.id).then(() => true))) setBorrando(null)
        }}
        error={borrar.error}
        ocupado={borrar.ocupado}
      />
    </>
  )
}

function FormCampeonato({
  campeonato,
  temporadaPorDefecto,
  onCerrar,
}: {
  campeonato: Campeonato | null
  temporadaPorDefecto: Id
  onCerrar: () => void
}) {
  const { datos: temporadas } = useDatos(repo.listarTemporadas, [])
  const { datos: equipos } = useDatos(repo.listarEquipos, [])
  const { datos: actual } = useDatos(
    () => (campeonato ? repo.obtenerCampeonato(campeonato.id) : Promise.resolve(null)),
    [campeonato?.id],
  )
  const [temporadaId, setTemporadaId] = useState(campeonato?.temporada_id ?? temporadaPorDefecto)
  const [nombre, setNombre] = useState(campeonato?.nombre ?? '')
  const [tipo, setTipo] = useState<TipoCampeonato>(campeonato?.tipo ?? 'liga')
  const [seleccion, setSeleccion] = useState<Set<Id> | null>(campeonato ? null : new Set())
  const [filtro, setFiltro] = useState('')
  const [nuevoEquipo, setNuevoEquipo] = useState('')
  const { ejecutar, ocupado, error } = useAccion()
  const crear = useAccion()

  // Al editar, la selección inicial llega de la base.
  const elegidos = seleccion ?? new Set(actual?.equipo_ids ?? [])

  const visibles = useMemo(
    () =>
      (equipos ?? []).filter(
        (e) => (!e.archivado || elegidos.has(e.id)) && normalizar(e.nombre).includes(normalizar(filtro)),
      ),
    [equipos, filtro, elegidos],
  )

  function alternar(id: Id) {
    const s = new Set(elegidos)
    if (s.has(id)) s.delete(id)
    else s.add(id)
    setSeleccion(s)
  }

  async function agregarEquipo() {
    const id = await crear.ejecutar(() => repo.crearEquipo({ nombre: nuevoEquipo }))
    if (id) {
      setSeleccion(new Set([...elegidos, id]))
      setNuevoEquipo('')
    }
  }

  async function guardar() {
    const d = { temporada_id: temporadaId, nombre, tipo, equipo_ids: [...elegidos] }
    const ok = await ejecutar(async () => {
      if (campeonato) await repo.actualizarCampeonato(campeonato.id, d)
      else await repo.crearCampeonato(d)
      return true
    })
    if (ok) onCerrar()
  }

  return (
    <ModalFormulario
      titulo={campeonato ? 'Editar campeonato' : 'Nuevo campeonato'}
      abierto
      onCerrar={onCerrar}
      onGuardar={guardar}
      ocupado={ocupado}
      error={error}
      ancho="lg"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Campo etiqueta="Nombre" className="sm:col-span-3">
          {(id) => (
            <Entrada id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Torneo Apertura" autoFocus />
          )}
        </Campo>
        <Campo etiqueta="Temporada" className="sm:col-span-2">
          {(id) => (
            <Selector id={id} value={temporadaId} onChange={(e) => setTemporadaId(e.target.value)}>
              <option value="">Elegir…</option>
              {temporadas?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </Selector>
          )}
        </Campo>
        <Campo etiqueta="Tipo">
          {(id) => (
            <Selector id={id} value={tipo} onChange={(e) => setTipo(e.target.value as TipoCampeonato)}>
              {TIPOS_CAMPEONATO.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.nombre}
                </option>
              ))}
            </Selector>
          )}
        </Campo>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">Equipos participantes ({elegidos.size})</span>
          <Entrada
            type="search"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            placeholder="Buscar equipo…"
            className="max-w-48 py-1.5"
          />
        </div>
        <div className="grid max-h-64 grid-cols-1 gap-1 overflow-y-auto rounded-lg border border-slate-200 p-2 sm:grid-cols-2">
          {visibles.length === 0 && (
            <p className="col-span-full px-2 py-4 text-center text-sm text-slate-400">
              {equipos?.length ? 'Ningún equipo coincide.' : 'Todavía no hay equipos: agregalos abajo.'}
            </p>
          )}
          {visibles.map((e) => (
            <label
              key={e.id}
              className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm ${
                elegidos.has(e.id) ? 'bg-cancha-50 text-cancha-800' : 'hover:bg-slate-50'
              }`}
            >
              <input
                type="checkbox"
                checked={elegidos.has(e.id)}
                onChange={() => alternar(e.id)}
                className="accent-cancha-700"
              />
              <Escudo nombre={e.nombre} color={e.color} />
              {e.nombre}
            </label>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <Entrada
            value={nuevoEquipo}
            onChange={(e) => setNuevoEquipo(e.target.value)}
            placeholder="Agregar un equipo nuevo…"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (nuevoEquipo.trim()) agregarEquipo()
              }
            }}
          />
          <Boton onClick={agregarEquipo} disabled={!nuevoEquipo.trim() || crear.ocupado}>
            <Plus size={16} /> Agregar
          </Boton>
        </div>
        {crear.error && <p className="mt-1 text-xs text-red-600">{crear.error}</p>}
      </div>
    </ModalFormulario>
  )
}
