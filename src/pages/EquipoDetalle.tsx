import { Archive, ArchiveRestore, ArrowLeft, ClipboardPaste, Copy, Pencil, Plus, Trash2, UserMinus, UserPlus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  Boton,
  BotonIcono,
  Camiseta,
  Campo,
  Cargando,
  Celda,
  Confirmar,
  Encabezado,
  Entrada,
  Escudo,
  Etiqueta,
  MensajeError,
  Modal,
  ModalFormulario,
  Pestanas,
  Selector,
  Tabla,
  Tarjeta,
  TituloSeccion,
  Vacio,
} from '../components/ui'
import { EstadisticasEquipo } from '../components/EstadisticasEquipo'
import * as repo from '../data/repo'
import type { AsignacionTecnico, Equipo, Id, ItemPlantilla, Temporada } from '../data/tipos'
import { leerListaJugadores } from '../lib/cargaRapida'
import { useAccion, useDatos } from '../lib/datos'
import { formatoFecha, nombrePosicion, nombreTipoCampeonato, normalizar, POSICIONES } from '../lib/futbol'
import { FormEquipo } from './Equipos'

export function EquipoDetalle() {
  const { id } = useParams() as { id: Id }
  const navigate = useNavigate()
  const { datos: equipo, cargando } = useDatos(() => repo.obtenerEquipo(id), [id])
  const { datos: temporadas } = useDatos(repo.listarTemporadas, [])
  const [temporadaId, setTemporadaId] = useState<Id>('')
  const [editando, setEditando] = useState(false)
  const [borrando, setBorrando] = useState(false)
  const [vista, setVista] = useState<'estadisticas' | 'plantilla'>('estadisticas')
  const borrar = useAccion()
  const archivar = useAccion()

  // Por defecto, la temporada más reciente no archivada.
  useEffect(() => {
    if (!temporadaId && temporadas?.length) setTemporadaId((temporadas.find((t) => !t.archivado) ?? temporadas[0]).id)
  }, [temporadas, temporadaId])

  if (cargando && !equipo) return <Cargando />
  if (!equipo) return <Vacio titulo="El equipo no existe" accion={<Link to="/equipos">Volver a Equipos</Link>} />

  const temporada = temporadas?.find((t) => t.id === temporadaId)

  return (
    <>
      <Link to="/equipos" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={15} /> Equipos
      </Link>
      <Encabezado
        titulo={
          <span className="flex items-center gap-3">
            <Escudo nombre={equipo.nombre} color={equipo.color} grande />
            {equipo.nombre}
            {equipo.archivado && <Etiqueta>Archivado</Etiqueta>}
          </span>
        }
        acciones={
          <>
            <Boton onClick={() => setEditando(true)}>
              <Pencil size={15} /> Editar
            </Boton>
            <Boton onClick={() => archivar.ejecutar(() => repo.archivarEquipo(equipo.id, !equipo.archivado))}>
              {equipo.archivado ? <ArchiveRestore size={15} /> : <Archive size={15} />}
              {equipo.archivado ? 'Desarchivar' : 'Archivar'}
            </Boton>
            <Boton variante="fantasma" onClick={() => setBorrando(true)}>
              <Trash2 size={15} /> Eliminar
            </Boton>
          </>
        }
      />

      <Pestanas
        valor={vista}
        onCambio={setVista}
        opciones={[
          { valor: 'estadisticas', texto: 'Estadísticas' },
          { valor: 'plantilla', texto: 'Plantilla y técnicos' },
        ]}
      />

      {vista === 'estadisticas' ? (
        <EstadisticasEquipo equipoId={equipo.id} nombreEquipo={equipo.nombre} />
      ) : !temporadas?.length ? (
        <Tarjeta>
          <Vacio
            titulo="Primero creá una temporada"
            texto="Las plantillas y los técnicos se cargan por temporada."
            accion={
              <Link to="/temporadas">
                <Boton variante="primario">Ir a Temporadas</Boton>
              </Link>
            }
          />
        </Tarjeta>
      ) : (
        <>
          <div className="mb-4 flex items-center gap-2">
            <span className="text-sm text-slate-500">Temporada</span>
            <Selector value={temporadaId} onChange={(e) => setTemporadaId(e.target.value)} className="w-40">
              {temporadas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </Selector>
          </div>
          {temporada && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <Plantilla equipo={equipo} temporada={temporada} temporadas={temporadas} />
              </div>
              <div className="space-y-6">
                <Tecnicos equipo={equipo} temporada={temporada} />
                <CampeonatosEquipo equipoId={equipo.id} />
              </div>
            </div>
          )}
        </>
      )}

      {editando && <FormEquipo equipo={equipo} onCerrar={() => setEditando(false)} />}
      <Confirmar
        abierto={borrando}
        titulo="Eliminar equipo"
        texto={
          <>
            ¿Eliminar <b>{equipo.nombre}</b>? Se borran también sus plantillas y técnicos asignados (los jugadores y técnicos siguen
            existiendo). Si el equipo ya jugó partidos no se puede eliminar: en ese caso archivalo.
          </>
        }
        onCerrar={() => {
          setBorrando(false)
          borrar.limpiarError()
        }}
        onConfirmar={async () => {
          if (await borrar.ejecutar(() => repo.eliminarEquipo(equipo.id).then(() => true))) navigate('/equipos')
        }}
        error={borrar.error}
        ocupado={borrar.ocupado}
      />
    </>
  )
}

// ---------------- Plantilla ----------------

function Plantilla({ equipo, temporada, temporadas }: { equipo: Equipo; temporada: Temporada; temporadas: Temporada[] }) {
  const { datos, cargando } = useDatos(() => repo.listarPlantilla(equipo.id, temporada.id), [equipo.id, temporada.id])
  const [modal, setModal] = useState<'agregar' | 'pegar' | 'copiar' | null>(null)
  const [editando, setEditando] = useState<ItemPlantilla | null>(null)
  const [quitando, setQuitando] = useState<ItemPlantilla | null>(null)
  const quitar = useAccion()

  const activos = datos?.filter((p) => !p.fecha_baja) ?? []
  const bajas = datos?.filter((p) => p.fecha_baja) ?? []

  return (
    <Tarjeta>
      <TituloSeccion
        acciones={
          <>
            <Boton chico onClick={() => setModal('copiar')} disabled={temporadas.length < 2}>
              <Copy size={14} /> Copiar de otra temporada
            </Boton>
            <Boton chico onClick={() => setModal('pegar')}>
              <ClipboardPaste size={14} /> Pegar lista
            </Boton>
            <Boton chico variante="primario" onClick={() => setModal('agregar')}>
              <UserPlus size={14} /> Agregar jugador
            </Boton>
          </>
        }
      >
        Plantilla {temporada.nombre} <span className="font-normal text-slate-400">· {activos.length} jugadores</span>
      </TituloSeccion>

      {cargando && !datos ? (
        <Cargando />
      ) : !datos?.length ? (
        <Vacio
          titulo="La plantilla está vacía"
          texto="Agregá jugadores de a uno, pegá una lista completa o copiala de otra temporada."
        />
      ) : (
        <Tabla columnas={[{ texto: 'N°', clase: 'w-14' }, 'Jugador', 'Posición', 'Alta', { texto: '', clase: 'w-28' }]}>
          {[...activos, ...bajas].map((p) => (
            <tr key={p.id} className={p.fecha_baja ? 'bg-slate-50/60 text-slate-400' : ''}>
              <Celda>
                <Camiseta numero={p.numero} color={p.fecha_baja ? '#94a3b8' : equipo.color} />
              </Celda>
              <Celda>
                <Link to={`/jugadores/${p.jugador_id}`} className="font-medium text-slate-900 hover:text-cancha-700">
                  {p.apellido}, {p.nombre}
                </Link>
                {p.fecha_baja && (
                  <span className="ml-2">
                    <Etiqueta tono="ambar">Baja {formatoFecha(p.fecha_baja)}</Etiqueta>
                  </span>
                )}
              </Celda>
              <Celda>{nombrePosicion(p.posicion)}</Celda>
              <Celda className="text-xs">{formatoFecha(p.fecha_alta)}</Celda>
              <Celda className="text-right whitespace-nowrap">
                <BotonIcono titulo="Editar" onClick={() => setEditando(p)}>
                  <Pencil size={15} />
                </BotonIcono>
                <BotonIcono titulo="Quitar de la plantilla" onClick={() => setQuitando(p)}>
                  <UserMinus size={15} />
                </BotonIcono>
              </Celda>
            </tr>
          ))}
        </Tabla>
      )}

      {modal === 'agregar' && (
        <AgregarJugador equipo={equipo} temporada={temporada} enPlantilla={datos ?? []} onCerrar={() => setModal(null)} />
      )}
      {modal === 'pegar' && <PegarLista equipo={equipo} temporada={temporada} enPlantilla={datos ?? []} onCerrar={() => setModal(null)} />}
      {modal === 'copiar' && (
        <CopiarPlantilla equipo={equipo} temporada={temporada} temporadas={temporadas} onCerrar={() => setModal(null)} />
      )}
      {editando && <EditarItem item={editando} onCerrar={() => setEditando(null)} />}
      <Confirmar
        abierto={!!quitando}
        titulo="Quitar de la plantilla"
        texto={
          <>
            ¿Quitar a <b>{quitando?.nombre} {quitando?.apellido}</b> de la plantilla {temporada.nombre}? El jugador no se elimina.
            <br />
            <span className="mt-2 block text-xs text-slate-500">
              Si se fue del club durante la temporada, conviene editarlo y poner una <b>fecha de baja</b>: así queda el historial.
            </span>
          </>
        }
        textoConfirmar="Quitar"
        onCerrar={() => {
          setQuitando(null)
          quitar.limpiarError()
        }}
        onConfirmar={async () => {
          if (await quitar.ejecutar(() => repo.quitarDePlantilla(quitando!.id).then(() => true))) setQuitando(null)
        }}
        error={quitar.error}
        ocupado={quitar.ocupado}
      />
    </Tarjeta>
  )
}

function SelectorPosicion({ id, valor, onCambio }: { id: string; valor: string; onCambio: (v: string) => void }) {
  return (
    <Selector id={id} value={valor} onChange={(e) => onCambio(e.target.value)}>
      <option value="">Sin posición</option>
      {POSICIONES.map((p) => (
        <option key={p.codigo} value={p.codigo}>
          {p.nombre}
        </option>
      ))}
    </Selector>
  )
}

function AgregarJugador({
  equipo,
  temporada,
  enPlantilla,
  onCerrar,
}: {
  equipo: Equipo
  temporada: Temporada
  enPlantilla: ItemPlantilla[]
  onCerrar: () => void
}) {
  const [modo, setModo] = useState<'nuevo' | 'existente'>('nuevo')
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [numero, setNumero] = useState('')
  const [posicion, setPosicion] = useState('')
  const [jugadorId, setJugadorId] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [agregados, setAgregados] = useState<string[]>([])
  const { ejecutar, ocupado, error } = useAccion()
  const { datos: jugadores } = useDatos(repo.listarJugadores, [])
  const refNumero = useRef<HTMLInputElement>(null)

  const ya = new Set(enPlantilla.map((p) => p.jugador_id))
  const candidatos = (jugadores ?? [])
    .filter((j) => !ya.has(j.id) && !j.archivado)
    .filter((j) => normalizar(`${j.nombre} ${j.apellido}`).includes(normalizar(busqueda)))
    .slice(0, 50)

  // Avisar si el nombre escrito ya existe, para no duplicar jugadores.
  const parecido = useMemo(() => {
    if (modo !== 'nuevo' || !apellido.trim()) return null
    const n = normalizar(`${nombre} ${apellido}`.trim())
    return (jugadores ?? []).find((j) => normalizar(`${j.nombre} ${j.apellido}`) === n) ?? null
  }, [jugadores, nombre, apellido, modo])

  async function guardar() {
    const jugador = modo === 'nuevo' ? { nombre, apellido, posicion } : { id: jugadorId }
    if (modo === 'existente' && !jugadorId) return
    const ok = await ejecutar(() => repo.agregarAPlantilla(equipo.id, temporada.id, jugador, { numero, posicion }))
    if (ok) {
      const etiqueta =
        modo === 'nuevo' ? `${nombre} ${apellido}` : (jugadores?.find((j) => j.id === jugadorId)?.apellido ?? '')
      setAgregados((a) => [...a, `${numero ? numero + ' · ' : ''}${etiqueta}`])
      // Queda abierto para cargar el siguiente.
      setNombre('')
      setApellido('')
      setNumero('')
      setPosicion('')
      setJugadorId('')
      refNumero.current?.focus()
    }
  }

  return (
    <ModalFormulario
      titulo={`Agregar a la plantilla ${temporada.nombre}`}
      abierto
      onCerrar={onCerrar}
      onGuardar={guardar}
      ocupado={ocupado}
      error={error}
      textoGuardar="Agregar"
    >
      <div className="flex rounded-lg bg-slate-100 p-1 text-sm">
        {(['nuevo', 'existente'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setModo(m)}
            className={`flex-1 rounded-md px-3 py-1.5 font-medium ${modo === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
          >
            {m === 'nuevo' ? 'Jugador nuevo' : 'Jugador ya cargado'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-3">
        <Campo etiqueta="N°">
          {(id) => (
            <Entrada
              id={id}
              ref={refNumero}
              type="number"
              min={0}
              max={99}
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              autoFocus
            />
          )}
        </Campo>
        {modo === 'nuevo' ? (
          <>
            <Campo etiqueta="Nombre" className="col-span-3">
              {(id) => <Entrada id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} />}
            </Campo>
            <Campo etiqueta="Apellido" className="col-span-4">
              {(id) => <Entrada id={id} value={apellido} onChange={(e) => setApellido(e.target.value)} />}
            </Campo>
          </>
        ) : (
          <div className="col-span-3 space-y-2">
            <Campo etiqueta="Buscar jugador">
              {(id) => <Entrada id={id} type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Nombre o apellido…" />}
            </Campo>
            <Selector value={jugadorId} onChange={(e) => setJugadorId(e.target.value)} size={6} aria-label="Jugador">
              {candidatos.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.apellido}, {j.nombre}
                  {j.equipo_actual ? ` — ${j.equipo_actual}` : ''}
                </option>
              ))}
            </Selector>
          </div>
        )}
        <Campo etiqueta="Posición" className="col-span-4">
          {(id) => <SelectorPosicion id={id} valor={posicion} onCambio={setPosicion} />}
        </Campo>
      </div>

      {parecido && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Ya existe un jugador llamado {parecido.nombre} {parecido.apellido}
          {parecido.equipo_actual ? ` (${parecido.equipo_actual})` : ''}.{' '}
          <button
            type="button"
            className="font-medium underline"
            onClick={() => {
              setModo('existente')
              setJugadorId(parecido.id)
              setBusqueda(parecido.apellido)
            }}
          >
            Usar ese jugador
          </button>
        </div>
      )}

      {agregados.length > 0 && (
        <p className="text-xs text-cancha-700">
          Agregados: {agregados.join(' · ')}
        </p>
      )}
    </ModalFormulario>
  )
}

function PegarLista({
  equipo,
  temporada,
  enPlantilla,
  onCerrar,
}: {
  equipo: Equipo
  temporada: Temporada
  enPlantilla: ItemPlantilla[]
  onCerrar: () => void
}) {
  const [texto, setTexto] = useState('')
  const { datos: jugadores } = useDatos(repo.listarJugadores, [])
  const { ejecutar, ocupado, error } = useAccion()
  const filas = useMemo(() => leerListaJugadores(texto, jugadores ?? []), [texto, jugadores])
  const ya = new Set(enPlantilla.map((p) => p.jugador_id))
  const conError = filas.filter((f) => f.error || (f.jugador_id && ya.has(f.jugador_id)))

  async function guardar() {
    const ok = await ejecutar(() => repo.agregarVariosAPlantilla(equipo.id, temporada.id, filas))
    if (ok) onCerrar()
  }

  return (
    <Modal
      titulo={`Pegar lista de jugadores · ${temporada.nombre}`}
      abierto
      onCerrar={onCerrar}
      ancho="lg"
      pie={
        <>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primario" onClick={guardar} disabled={ocupado || !filas.length || conError.length > 0}>
            Agregar {filas.length || ''} jugadores
          </Boton>
        </>
      }
    >
      <p className="text-sm text-slate-600">
        Un jugador por línea: <code className="rounded bg-slate-100 px-1">9 Luis Suárez</code>,{' '}
        <code className="rounded bg-slate-100 px-1">10 Recoba, Álvaro</code> o columnas copiadas de una planilla (número, apellido,
        nombre, posición). La posición al final es opcional (GOL, LD, DC, LI, VOL, MC, DEL…).
      </p>
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={8}
        autoFocus
        className="w-full rounded-lg border border-slate-300 p-3 font-mono text-sm focus:border-cancha-600 focus:outline-none focus:ring-2 focus:ring-cancha-600/20"
        placeholder={'1 Sergio Rochet GOL\n9 Luis Suárez DEL\n10 Recoba, Álvaro'}
      />
      {filas.length > 0 && (
        <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                <th className="px-3 py-1.5">N°</th>
                <th className="px-3 py-1.5">Apellido</th>
                <th className="px-3 py-1.5">Nombre</th>
                <th className="px-3 py-1.5">Posición</th>
                <th className="px-3 py-1.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filas.map((f) => (
                <tr key={f.linea}>
                  <td className="px-3 py-1.5 tabular-nums">{f.numero ?? '–'}</td>
                  <td className="px-3 py-1.5 font-medium">{f.apellido}</td>
                  <td className="px-3 py-1.5">{f.nombre}</td>
                  <td className="px-3 py-1.5">{nombrePosicion(f.posicion)}</td>
                  <td className="px-3 py-1.5 text-xs">
                    {f.error ? (
                      <span className="text-red-600">{f.error}</span>
                    ) : f.jugador_id && ya.has(f.jugador_id) ? (
                      <span className="text-red-600">Ya está en la plantilla</span>
                    ) : f.jugador_id ? (
                      <Etiqueta tono="verde">Ya cargado</Etiqueta>
                    ) : (
                      <Etiqueta>Nuevo</Etiqueta>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <MensajeError>{error}</MensajeError>
    </Modal>
  )
}

function CopiarPlantilla({
  equipo,
  temporada,
  temporadas,
  onCerrar,
}: {
  equipo: Equipo
  temporada: Temporada
  temporadas: Temporada[]
  onCerrar: () => void
}) {
  const otras = temporadas.filter((t) => t.id !== temporada.id)
  const [desde, setDesde] = useState(otras[0]?.id ?? '')
  const { ejecutar, ocupado, error } = useAccion()
  const [resultado, setResultado] = useState<number | null>(null)

  async function guardar() {
    const n = await ejecutar(() => repo.copiarPlantilla(equipo.id, desde, temporada.id))
    if (n !== undefined) setResultado(n)
  }

  if (resultado !== null) {
    return (
      <Modal titulo="Plantilla copiada" abierto onCerrar={onCerrar} pie={<Boton variante="primario" onClick={onCerrar}>Listo</Boton>}>
        <p className="text-sm text-slate-600">
          Se {resultado === 1 ? 'copió 1 jugador' : `copiaron ${resultado} jugadores`} a {temporada.nombre}. Ahora podés ajustar
          números, dar de baja a los que se fueron y sumar los refuerzos.
        </p>
      </Modal>
    )
  }

  return (
    <ModalFormulario titulo={`Copiar plantilla a ${temporada.nombre}`} abierto onCerrar={onCerrar} onGuardar={guardar} ocupado={ocupado} error={error} textoGuardar="Copiar">
      <Campo etiqueta="Copiar desde la temporada" ayuda="Se copian los jugadores activos (sin fecha de baja) con su número y posición. Los que ya estén no se duplican.">
        {(id) => (
          <Selector id={id} value={desde} onChange={(e) => setDesde(e.target.value)}>
            {otras.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
              </option>
            ))}
          </Selector>
        )}
      </Campo>
    </ModalFormulario>
  )
}

function EditarItem({ item, onCerrar }: { item: ItemPlantilla; onCerrar: () => void }) {
  const [numero, setNumero] = useState(item.numero?.toString() ?? '')
  const [posicion, setPosicion] = useState(item.posicion ?? '')
  const [alta, setAlta] = useState(item.fecha_alta ?? '')
  const [baja, setBaja] = useState(item.fecha_baja ?? '')
  const { ejecutar, ocupado, error } = useAccion()

  async function guardar() {
    const ok = await ejecutar(() =>
      repo.actualizarItemPlantilla(item.id, { numero, posicion, fecha_alta: alta, fecha_baja: baja }).then(() => true),
    )
    if (ok) onCerrar()
  }

  return (
    <ModalFormulario titulo={`${item.nombre} ${item.apellido}`} abierto onCerrar={onCerrar} onGuardar={guardar} ocupado={ocupado} error={error}>
      <div className="grid grid-cols-3 gap-3">
        <Campo etiqueta="N°">
          {(id) => <Entrada id={id} type="number" min={0} max={99} value={numero} onChange={(e) => setNumero(e.target.value)} autoFocus />}
        </Campo>
        <Campo etiqueta="Posición en este equipo" className="col-span-2">
          {(id) => <SelectorPosicion id={id} valor={posicion} onCambio={setPosicion} />}
        </Campo>
        <Campo etiqueta="Fecha de alta" className="col-span-3 sm:col-span-1">
          {(id) => <Entrada id={id} type="date" value={alta} onChange={(e) => setAlta(e.target.value)} />}
        </Campo>
        <Campo etiqueta="Fecha de baja" className="col-span-3 sm:col-span-2" ayuda="Si se fue del club. Libera su número para otro jugador.">
          {(id) => <Entrada id={id} type="date" value={baja} onChange={(e) => setBaja(e.target.value)} />}
        </Campo>
      </div>
      <Link to={`/jugadores/${item.jugador_id}`} className="inline-block text-sm text-cancha-700 hover:underline">
        Editar datos personales del jugador →
      </Link>
    </ModalFormulario>
  )
}

// ---------------- Técnicos ----------------

function Tecnicos({ equipo, temporada }: { equipo: Equipo; temporada: Temporada }) {
  const { datos } = useDatos(() => repo.tecnicosDeEquipo(equipo.id, temporada.id), [equipo.id, temporada.id])
  const [modal, setModal] = useState<AsignacionTecnico | 'nuevo' | null>(null)
  const quitar = useAccion()

  return (
    <Tarjeta>
      <TituloSeccion
        acciones={
          <Boton chico onClick={() => setModal('nuevo')}>
            <Plus size={14} /> Asignar
          </Boton>
        }
      >
        Técnicos {temporada.nombre}
      </TituloSeccion>
      {!datos?.length ? (
        <p className="px-5 py-4 text-sm text-slate-400">Sin técnico asignado.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {datos.map((a) => (
            <li key={a.id} className="flex items-center gap-2 px-5 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-slate-900">{a.tecnico_nombre}</div>
                <div className="text-xs text-slate-500">
                  {a.fecha_desde || a.fecha_hasta
                    ? `${formatoFecha(a.fecha_desde) || '…'} – ${formatoFecha(a.fecha_hasta) || 'actualidad'}`
                    : 'Toda la temporada'}
                </div>
              </div>
              <BotonIcono titulo="Editar fechas" onClick={() => setModal(a)}>
                <Pencil size={14} />
              </BotonIcono>
              <BotonIcono titulo="Quitar" onClick={() => quitar.ejecutar(() => repo.quitarAsignacion(a.id))}>
                <Trash2 size={14} />
              </BotonIcono>
            </li>
          ))}
        </ul>
      )}
      {modal && (
        <FormAsignacion equipo={equipo} temporada={temporada} asignacion={modal === 'nuevo' ? null : modal} onCerrar={() => setModal(null)} />
      )}
    </Tarjeta>
  )
}

function FormAsignacion({
  equipo,
  temporada,
  asignacion,
  onCerrar,
}: {
  equipo: Equipo
  temporada: Temporada
  asignacion: AsignacionTecnico | null
  onCerrar: () => void
}) {
  const { datos: tecnicos } = useDatos(repo.listarTecnicos, [])
  const [tecnicoId, setTecnicoId] = useState(asignacion?.tecnico_id ?? '')
  const [nuevoNombre, setNuevoNombre] = useState('')
  const [nuevoApellido, setNuevoApellido] = useState('')
  const [desde, setDesde] = useState(asignacion?.fecha_desde ?? '')
  const [hasta, setHasta] = useState(asignacion?.fecha_hasta ?? '')
  const { ejecutar, ocupado, error } = useAccion()
  const esNuevo = tecnicoId === '__nuevo'

  async function guardar() {
    const ok = await ejecutar(async () => {
      if (asignacion) {
        await repo.actualizarAsignacion(asignacion.id, { fecha_desde: desde, fecha_hasta: hasta })
      } else {
        const id = esNuevo ? await repo.crearTecnico({ nombre: nuevoNombre, apellido: nuevoApellido }) : tecnicoId
        await repo.asignarTecnico({ tecnico_id: id, equipo_id: equipo.id, temporada_id: temporada.id, fecha_desde: desde, fecha_hasta: hasta })
      }
      return true
    })
    if (ok) onCerrar()
  }

  return (
    <ModalFormulario
      titulo={asignacion ? `Técnico: ${asignacion.tecnico_nombre}` : `Asignar técnico · ${temporada.nombre}`}
      abierto
      onCerrar={onCerrar}
      onGuardar={guardar}
      ocupado={ocupado}
      error={error}
    >
      {!asignacion && (
        <Campo etiqueta="Técnico">
          {(id) => (
            <Selector id={id} value={tecnicoId} onChange={(e) => setTecnicoId(e.target.value)} autoFocus>
              <option value="">Elegir…</option>
              {tecnicos
                ?.filter((t) => !t.archivado)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.apellido}, {t.nombre}
                  </option>
                ))}
              <option value="__nuevo">+ Técnico nuevo…</option>
            </Selector>
          )}
        </Campo>
      )}
      {esNuevo && (
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Nombre">{(id) => <Entrada id={id} value={nuevoNombre} onChange={(e) => setNuevoNombre(e.target.value)} />}</Campo>
          <Campo etiqueta="Apellido">{(id) => <Entrada id={id} value={nuevoApellido} onChange={(e) => setNuevoApellido(e.target.value)} />}</Campo>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Desde (opcional)">{(id) => <Entrada id={id} type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />}</Campo>
        <Campo etiqueta="Hasta (opcional)">{(id) => <Entrada id={id} type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />}</Campo>
      </div>
      <p className="text-xs text-slate-500">Si hubo cambio de técnico durante la temporada, indicá las fechas de cada uno.</p>
    </ModalFormulario>
  )
}

// ---------------- Campeonatos ----------------

function CampeonatosEquipo({ equipoId }: { equipoId: Id }) {
  const { datos } = useDatos(() => repo.campeonatosDeEquipo(equipoId), [equipoId])
  return (
    <Tarjeta>
      <TituloSeccion>Campeonatos</TituloSeccion>
      {!datos?.length ? (
        <p className="px-5 py-4 text-sm text-slate-400">
          No participa en ningún campeonato. Se agrega desde{' '}
          <Link to="/campeonatos" className="text-cancha-700 hover:underline">
            Campeonatos
          </Link>
          .
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {datos.map((c) => (
            <li key={c.id} className="flex items-center justify-between px-5 py-2.5 text-sm">
              <Link to={`/campeonatos/${c.id}`} className="font-medium text-slate-800 hover:underline">
                {c.nombre}
              </Link>
              <span className="text-xs text-slate-500">
                {c.temporada_nombre} · {nombreTipoCampeonato(c.tipo)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Tarjeta>
  )
}
