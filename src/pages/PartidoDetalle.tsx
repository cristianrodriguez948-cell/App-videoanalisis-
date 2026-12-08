import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  CircleAlert,
  Flag,
  Pencil,
  Plus,
  RectangleVertical,
  Settings2,
  Target,
  Trash2,
  Undo2,
  Zap,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Cancha, type Linea, type Marca } from '../components/Cancha'
import { FormEvento, dibujoJugada, type NuevoEvento } from '../components/FormEvento'
import { useCronometro } from '../lib/cronometro'
import { BarraEnVivo, BotonEnVivo, momentoEnVivo } from '../components/Cronometro'
import { TablaContadores, TablaPelotaParada } from '../components/EstadisticasEquipo'
import {
  Boton,
  BotonIcono,
  Camiseta,
  Campo,
  Celda,
  Cargando,
  Confirmar,
  Encabezado,
  Entrada,
  Escudo,
  MensajeError,
  Modal,
  Etiqueta,
  ModalFormulario,
  Opciones,
  Pestanas,
  Selector,
  Tabla,
  Tarjeta,
  TituloSeccion,
  Vacio,
} from '../components/ui'
import { BotonPdf } from '../components/BotonPdf'
import { informePartido } from '../data/informes'
import { contadoresPartido, pelotaParadaPorTipo, soloTiempo } from '../data/estadisticas'
import { metricasDe, porBanda, porTramo } from '../data/patrones'
import { GraficoBandas, GraficoTramos, SelectorMetrica } from '../components/Graficos'
import {
  NOMBRE_PELOTA_PARADA,
  NOMBRE_PIERNA,
  NOMBRE_RESULTADO_PP,
  NOMBRE_RESULTADO_REMATE,
  avisoConsistencia,
  deshacer,
  eliminarEvento,
  eliminarPartido,
  guardarAlineacion,
  jugadoresParaPartido,
  nombreJugadorCorto,
  obtenerPartido,
  agregarPatron,
  agregarPatrones,
  patronesHabituales,
  renombrarPatron,
  eliminarPatron,
  type Patron,
  type TipoEvento,
  type Tiempo,
  cambiarMarcadorAutomatico,
  origenesDe,
  puedeDeshacer,
  type Alineacion,
  type Evento,
  type JugadorPartido,
  type Partido,
} from '../data/partidos'
import * as repo from '../data/repo'
import type { Id } from '../data/tipos'
import { useAccion, useDatos } from '../lib/datos'
import { formatoFecha } from '../lib/futbol'
import { SISTEMAS, puestosSistema } from '../lib/sistemas'
import { zonaDe } from '../lib/zonas'
import { FormPartido } from './Partidos'

type Vista = 'eventos' | 'alineaciones' | 'resumen'

const COLOR_RESULTADO = {
  gol: '#16a34a',
  atajada: '#f59e0b',
  desviada: '#94a3b8',
  afuera: '#e2e8f0',
}

export function PartidoDetalle() {
  const { id } = useParams() as { id: Id }
  const navigate = useNavigate()
  const { datos: p, cargando } = useDatos(() => obtenerPartido(id), [id])
  const [vista, setVista] = useState<Vista>('eventos')
  const [editando, setEditando] = useState(false)
  const [borrando, setBorrando] = useState(false)
  const accion = useAccion()
  const borrar = useAccion()

  if (cargando && !p) return <Cargando />
  if (!p) return <Vacio titulo="El partido no existe" accion={<Link to="/partidos">Volver a Partidos</Link>} />

  const aviso = avisoConsistencia(p)

  return (
    <>
      <Link to="/partidos" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={15} /> Partidos
      </Link>
      <Encabezado
        titulo={
          <span className="flex flex-wrap items-center gap-3">
            <Escudo nombre={p.local_nombre} color={p.local_color} />
            {p.local_nombre}
            <span className="rounded-md bg-slate-900 px-2.5 py-0.5 tabular-nums text-white">
              {p.jugado ? `${p.goles_local} - ${p.goles_visitante}` : 'vs'}
            </span>
            {p.visitante_nombre}
            <Escudo nombre={p.visitante_nombre} color={p.visitante_color} />
          </span>
        }
        subtitulo={
          <>
            <Link to={`/campeonatos/${p.campeonato_id}`} className="hover:underline">
              {p.campeonato_nombre} {p.temporada_nombre}
            </Link>
            {p.jornada !== null && ` · Fecha ${p.jornada}`}
            {p.fecha && ` · ${formatoFecha(p.fecha)}`}
            {p.marcador_auto && ' · Marcador según los goles registrados'}
            {(p.tecnico_local_nombre || p.tecnico_visitante_nombre) &&
              ` · DT: ${p.tecnico_local_nombre ?? '—'} / ${p.tecnico_visitante_nombre ?? '—'}`}
          </>
        }
        acciones={
          <>
            <BotonPdf crear={() => informePartido(p.id)} />
            <Boton
              onClick={() => accion.ejecutar(() => deshacer(p.id))}
              disabled={!puedeDeshacer(p.id) || accion.ocupado}
              title="Deshacer el último cambio de este partido"
            >
              <Undo2 size={15} /> Deshacer
            </Boton>
            <Boton onClick={() => setEditando(true)}>
              <Pencil size={15} /> Editar
            </Boton>
            <Boton variante="fantasma" onClick={() => setBorrando(true)}>
              <Trash2 size={15} /> Eliminar
            </Boton>
          </>
        }
      />

      {aviso && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" />
          <span className="flex-1">
            {aviso} Revisá si falta registrar algún gol (un remate con resultado «Gol» o un gol en contra), o pasá el partido a marcador
            automático para que el resultado salga de los goles registrados.
          </span>
          <Boton chico onClick={() => accion.ejecutar(() => cambiarMarcadorAutomatico(p.id, true))}>
            Usar los goles registrados
          </Boton>
        </div>
      )}
      {p.datos_azar && (
        <div className="mb-4 rounded-lg border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm text-violet-800">
          <b>Datos de prueba:</b> los eventos y alineaciones de este partido son inventados (respetan el resultado y los goleadores). Se
          borran todos juntos desde Configuración.
        </div>
      )}
      {accion.error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{accion.error}</div>}
      {p.notas && (
        <div className="mb-4 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-600">
          <span className="font-medium text-slate-700">Notas: </span>
          {p.notas}
        </div>
      )}

      <Pestanas
        valor={vista}
        onCambio={setVista}
        opciones={[
          { valor: 'eventos', texto: `Eventos (${p.eventos.length})` },
          { valor: 'alineaciones', texto: 'Alineaciones' },
          { valor: 'resumen', texto: 'Resumen' },
        ]}
      />

      {vista === 'eventos' && <Eventos p={p} />}
      {vista === 'alineaciones' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <AlineacionEquipo p={p} equipoId={p.equipo_local_id} />
          <AlineacionEquipo p={p} equipoId={p.equipo_visitante_id} />
        </div>
      )}
      {vista === 'resumen' && <Resumen p={p} />}

      {editando && <FormPartido partido={p} onCerrar={() => setEditando(false)} />}
      <Confirmar
        abierto={borrando}
        titulo="Eliminar partido"
        texto={
          <>
            ¿Eliminar el partido{' '}
            <b>
              {p.local_nombre} - {p.visitante_nombre}
            </b>{' '}
            con sus alineaciones y {p.eventos.length} eventos? No se puede deshacer.
          </>
        }
        onCerrar={() => setBorrando(false)}
        onConfirmar={async () => {
          if (await borrar.ejecutar(() => eliminarPartido(p.id).then(() => true))) navigate('/partidos')
        }}
        error={borrar.error}
        ocupado={borrar.ocupado}
      />
    </>
  )
}

// ---------------- Eventos ----------------

type Icono = typeof Target

const BOTONES: {
  texto: string
  ayuda?: string
  tipo: TipoEvento
  icono: Icono
  destacado?: boolean
}[] = [
  {
    texto: 'Remate',
    ayuda: 'Gol, atajada, desviada o afuera',
    tipo: 'remate',
    icono: Target,
    destacado: true,
  },
  { texto: 'Situación clara', tipo: 'situacion_clara', icono: Zap },
  { texto: 'Pelota parada', tipo: 'pelota_parada', icono: Flag },
  {
    texto: 'Gol en contra',
    ayuda: 'Lo hizo un jugador de este equipo',
    tipo: 'gol_en_contra',
    icono: CircleAlert,
  },
  { texto: 'Tarjeta', tipo: 'tarjeta', icono: RectangleVertical },
  { texto: 'Cambio', tipo: 'cambio', icono: ArrowLeftRight },
]

const CLASE_TECLA =
  'flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center text-sm font-medium leading-tight shadow-sm transition active:scale-[.97]'

/** Botonera para anotar: una por equipo, cada tecla abre el evento con el equipo ya elegido. */
function Botonera({ p, onElegir }: { p: Partido; onElegir: (ev: NuevoEvento) => void }) {
  const [nuevoPatron, setNuevoPatron] = useState(false)
  const accionHabituales = useAccion()
  const habituales = p.patrones.length === 0 ? patronesHabituales(p.id) : []
  const enVivo = !!useCronometro(p.id).c
  const [editando, setEditando] = useState(false)
  const cuenta = (eq: Id, patronId: Id) =>
    p.eventos.filter((e) => e.tipo === 'patron' && e.patron_id === patronId && e.equipo_id === eq).length

  return (
    <div className="mb-4 space-y-2">
      <div className="grid gap-4 md:grid-cols-2">
        {[p.equipo_local_id, p.equipo_visitante_id].map((eq) => {
          const local = eq === p.equipo_local_id
          const nombre = local ? p.local_nombre : p.visitante_nombre
          const rival = local ? p.equipo_visitante_id : p.equipo_local_id
          return (
            <Tarjeta key={eq} className="p-3">
              <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Escudo nombre={nombre} color={local ? p.local_color : p.visitante_color} /> {nombre}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {BOTONES.map((b) => (
                  <button
                    key={b.tipo}
                    type="button"
                    title={b.ayuda}
                    onClick={() =>
                      onElegir({
                        tipo: b.tipo,
                        equipo_id: b.tipo === 'gol_en_contra' ? rival : eq,
                      })
                    }
                    className={`${CLASE_TECLA} ${
                      b.destacado
                        ? 'border-cancha-700 bg-cancha-700 text-white hover:bg-cancha-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <b.icono size={18} className={b.destacado ? '' : 'text-slate-400'} />
                    {b.texto}
                  </button>
                ))}
                {p.patrones.map((pt) => (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() =>
                      onElegir({
                        tipo: 'patron',
                        patron_id: pt.id,
                        equipo_id: eq,
                      })
                    }
                    className={`${CLASE_TECLA} relative border-2 bg-white text-slate-800 hover:bg-slate-50`}
                    style={{ borderColor: pt.color }}
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: pt.color }} />
                    {pt.nombre}
                    {cuenta(eq, pt.id) > 0 && (
                      <span className="absolute top-1 right-1.5 text-[11px] font-semibold tabular-nums" style={{ color: pt.color }}>
                        {cuenta(eq, pt.id)}
                      </span>
                    )}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setNuevoPatron(true)}
                  title="Agregar un patrón que aparece en este partido"
                  className={`${CLASE_TECLA} border-dashed border-slate-300 bg-slate-50 text-slate-500 hover:border-slate-400 hover:text-slate-700`}
                >
                  <Plus size={20} />
                  <span className="text-xs">Patrón</span>
                </button>
              </div>
            </Tarjeta>
          )
        })}
      </div>
      <div className="flex items-center justify-between px-1 text-xs text-slate-500">
        <span>
          {enVivo
            ? 'Tocá una tecla: el minuto lo pone el reloj. Apretá Enter para guardar.'
            : 'Tocá una tecla, escribí el minuto y apretá Enter para guardar.'}
        </span>
        {p.patrones.length === 0 && habituales.length > 0 && (
          <button
            type="button"
            className="inline-flex items-center gap-1 font-medium text-cancha-700 hover:underline"
            onClick={() =>
              accionHabituales.ejecutar(() =>
                agregarPatrones(
                  p.id,
                  habituales.slice(0, 6).map((h) => h.nombre),
                ),
              )
            }
            title={habituales
              .slice(0, 6)
              .map((h) => h.nombre)
              .join(', ')}
          >
            <Plus size={13} /> Usar los patrones habituales (
            {habituales
              .slice(0, 6)
              .map((h) => h.nombre)
              .join(', ')}
            )
          </button>
        )}
        {p.patrones.length > 0 && (
          <button type="button" className="inline-flex items-center gap-1 hover:text-slate-800" onClick={() => setEditando(true)}>
            <Settings2 size={13} /> Editar patrones de este partido
          </button>
        )}
      </div>
      {nuevoPatron && <FormPatron p={p} onCerrar={() => setNuevoPatron(false)} />}
      {editando && <EditarPatrones p={p} onCerrar={() => setEditando(false)} />}
    </div>
  )
}

function FormPatron({ p, onCerrar }: { p: Partido; onCerrar: () => void }) {
  const [nombre, setNombre] = useState('')
  const { ejecutar, ocupado, error } = useAccion()
  const habituales = patronesHabituales(p.id)
  return (
    <ModalFormulario
      titulo="Nuevo patrón"
      abierto
      onCerrar={onCerrar}
      onGuardar={async () => {
        if (await ejecutar(() => agregarPatron(p.id, nombre))) onCerrar()
      }}
      ocupado={ocupado}
      error={error}
      textoGuardar="Agregar"
    >
      <Campo etiqueta="¿Qué querés contar en este partido?">
        {(id) => (
          <Entrada
            id={id}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej.: Pérdida en salida, Presión tras pérdida"
            autoFocus
          />
        )}
      </Campo>
      {habituales.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-600">O elegí uno que ya usaste en otros partidos:</div>
          <div className="flex flex-wrap gap-2">
            {habituales.map((h) => (
              <button
                key={h.nombre}
                type="button"
                disabled={ocupado}
                onClick={async () => {
                  if (await ejecutar(() => agregarPatron(p.id, h.nombre))) onCerrar()
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-sm text-slate-700 hover:border-slate-400"
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: h.color }} />
                {h.nombre}
                <span className="text-xs text-slate-400">
                  {h.partidos} {h.partidos === 1 ? 'partido' : 'partidos'}
                </span>
              </button>
            ))}
            {habituales.length > 1 && (
              <button
                type="button"
                disabled={ocupado}
                onClick={async () => {
                  if (
                    await ejecutar(() =>
                      agregarPatrones(
                        p.id,
                        habituales.map((h) => h.nombre),
                      ).then(() => true),
                    )
                  )
                    onCerrar()
                }}
                className="rounded-full px-3 py-1 text-sm font-medium text-cancha-700 hover:bg-cancha-50"
              >
                Agregar todos
              </button>
            )}
          </div>
        </div>
      )}
      <p className="text-xs text-slate-500">
        Aparece como una tecla más en la botonera de los dos equipos, solo en este partido. Cada vez que la toques queda anotado con el
        minuto y, si querés, el jugador y la zona.
      </p>
    </ModalFormulario>
  )
}

function EditarPatrones({ p, onCerrar }: { p: Partido; onCerrar: () => void }) {
  const accion = useAccion()
  const [borrando, setBorrando] = useState<Patron | null>(null)
  const veces = (id: Id) => p.eventos.filter((e) => e.tipo === 'patron' && e.patron_id === id).length
  return (
    <Modal titulo="Patrones de este partido" abierto onCerrar={onCerrar} pie={<Boton onClick={onCerrar}>Listo</Boton>}>
      <ul className="space-y-2">
        {p.patrones.map((pt) => (
          <li key={pt.id} className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: pt.color }} />
            <Entrada
              defaultValue={pt.nombre}
              onBlur={(e) => e.target.value !== pt.nombre && accion.ejecutar(() => renombrarPatron(p.id, pt.id, e.target.value))}
            />
            <span className="w-16 shrink-0 text-right text-xs text-slate-500">
              {veces(pt.id)} {veces(pt.id) === 1 ? 'vez' : 'veces'}
            </span>
            <BotonIcono titulo="Borrar patrón" onClick={() => setBorrando(pt)}>
              <Trash2 size={15} />
            </BotonIcono>
          </li>
        ))}
      </ul>
      <MensajeError>{accion.error}</MensajeError>
      <Confirmar
        abierto={!!borrando}
        titulo="Borrar patrón"
        texto={
          <>
            ¿Borrar <b>{borrando?.nombre}</b>
            {borrando && veces(borrando.id) > 0 ? ` y las ${veces(borrando.id)} veces que lo anotaste` : ''}? Si fue un error, podés usar
            «Deshacer».
          </>
        }
        textoConfirmar="Borrar"
        onCerrar={() => setBorrando(null)}
        onConfirmar={async () => {
          await accion.ejecutar(() => eliminarPatron(p.id, borrando!.id))
          setBorrando(null)
        }}
      />
    </Modal>
  )
}

/** Tiempo que se está anotando en cada partido (se recuerda al cambiar de pestaña). */
const tiempoAnotando = new Map<Id, Tiempo>()

function Eventos({ p }: { p: Partido }) {
  const [form, setForm] = useState<{
    nuevo?: NuevoEvento
    evento?: Evento
  } | null>(null)
  const [quitando, setQuitando] = useState<Evento | null>(null)
  const { datos: origenes } = useDatos(repo.listarOrigenes, [])
  const quitar = useAccion()
  const nombreOrigen = (id: Id | null) => origenes?.find((o) => o.id === id)?.nombre

  const porTiempo = (['1T', '2T'] as const).map((t) => ({
    t,
    eventos: p.eventos.filter((e) => e.tiempo === t),
  }))
  const enVivo = !!useCronometro(p.id).c
  const [tiempo, setTiempo] = useState<Tiempo>(() => tiempoAnotando.get(p.id) ?? p.eventos[p.eventos.length - 1]?.tiempo ?? '1T')
  const elegirTiempo = (t: Tiempo) => {
    tiempoAnotando.set(p.id, t)
    setTiempo(t)
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {!enVivo ? (
          <div
            className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
            role="group"
            aria-label="Tiempo que estás anotando"
          >
            {(['1T', '2T'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => elegirTiempo(t)}
                className={`rounded-lg px-5 py-2 text-sm font-semibold transition ${
                  t === tiempo ? 'bg-slate-900 text-white shadow' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {t === '1T' ? 'Primer tiempo' : 'Segundo tiempo'}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        <BotonEnVivo partidoId={p.id} />
      </div>
      <BarraEnVivo partidoId={p.id} />
      <Botonera
        p={p}
        onElegir={(ev) => {
          const vivo = momentoEnVivo(p.id)
          if (vivo) return setForm({ nuevo: { ...ev, ...vivo } })
          // Se propone el minuto del último evento de ese tiempo (en el 2T, si no hay nada, el 45).
          const delTiempo = p.eventos.filter((e) => e.tiempo === tiempo)
          const ultimo = delTiempo[delTiempo.length - 1]?.minuto ?? (tiempo === '2T' ? 45 : undefined)
          setForm({ nuevo: { ...ev, tiempo, minuto: ultimo ?? undefined } })
        }}
      />

      {!p.eventos.length ? (
        <Tarjeta>
          <Vacio
            titulo="Todavía no hay eventos"
            texto="Mientras mirás el partido, registrá cada jugada con la botonera de arriba. Si te equivocás, podés editar, borrar o deshacer."
          />
        </Tarjeta>
      ) : (
        <div className="space-y-4">
          {porTiempo
            .filter((x) => x.eventos.length)
            .map(({ t, eventos }) => (
              <Tarjeta key={t}>
                <TituloSeccion>{t === '1T' ? 'Primer tiempo' : 'Segundo tiempo'}</TituloSeccion>
                <ul className="divide-y divide-slate-100">
                  {eventos.map((e) => {
                    const local = e.equipo_id === p.equipo_local_id
                    return (
                      <li
                        key={e.id}
                        className={`flex items-center gap-3 px-5 py-2.5 text-sm ${local ? '' : 'flex-row-reverse text-right'}`}
                      >
                        <span className="w-10 shrink-0 text-center font-semibold tabular-nums text-slate-500">
                          {e.minuto !== null ? `${e.minuto}'` : '–'}
                        </span>
                        <Escudo nombre={local ? p.local_nombre : p.visitante_nombre} color={local ? p.local_color : p.visitante_color} />
                        <span className="min-w-0 flex-1">{describir(e, nombreOrigen, p.patrones)}</span>
                        <span className="flex shrink-0">
                          <BotonIcono titulo="Editar" onClick={() => setForm({ evento: e })}>
                            <Pencil size={15} />
                          </BotonIcono>
                          <BotonIcono titulo="Borrar" onClick={() => setQuitando(e)}>
                            <Trash2 size={15} />
                          </BotonIcono>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </Tarjeta>
            ))}
        </div>
      )}

      {form && <FormEvento p={p} nuevo={form.nuevo} evento={form.evento} onCerrar={() => setForm(null)} />}
      <Confirmar
        abierto={!!quitando}
        titulo="Borrar evento"
        texto="¿Borrar este evento? Si fue un error, después podés usar «Deshacer»."
        textoConfirmar="Borrar"
        onCerrar={() => setQuitando(null)}
        onConfirmar={async () => {
          if (await quitar.ejecutar(() => eliminarEvento(p.id, quitando!.id).then(() => true))) setQuitando(null)
        }}
        error={quitar.error}
        ocupado={quitar.ocupado}
      />
    </>
  )
}

function describir(e: Evento, origen: (id: Id | null) => string | undefined, patrones: Patron[]): ReactNode {
  const j = (id: Id | null) => (id ? nombreJugadorCorto(id) : null)
  const extra = (t: string | null | undefined) => (t ? <span className="text-slate-400"> · {t}</span> : null)
  switch (e.tipo) {
    case 'remate':
      return (
        <>
          {e.resultado === 'gol' ? (
            <b className="text-cancha-700">⚽ Gol</b>
          ) : (
            <span>
              Remate <Etiqueta tono={e.resultado === 'atajada' ? 'ambar' : 'gris'}>{NOMBRE_RESULTADO_REMATE[e.resultado]}</Etiqueta>
            </span>
          )}{' '}
          {j(e.jugador_id)}
          {e.asistencia_id && <span className="text-slate-500"> (asist. {j(e.asistencia_id)})</span>}
          {extra(zonaDe(e.ubicacion) ? `Zona ${zonaDe(e.ubicacion)}` : null)}
          {extra(e.pierna ? NOMBRE_PIERNA[e.pierna] + (e.habil ? ` (${e.habil === 'habil' ? 'hábil' : 'inhábil'})` : '') : null)}
          {extra(origenesDe(e).map(origen).filter(Boolean).join(' + ') || null)}
        </>
      )
    case 'gol_en_contra':
      return (
        <>
          <b className="text-cancha-700">⚽ Gol en contra</b> de {j(e.jugador_id) ?? 'un rival'}
          {extra(origenesDe(e).map(origen).filter(Boolean).join(' + ') || null)}
        </>
      )
    case 'situacion_clara':
      return (
        <>
          Situación clara {j(e.jugador_id)}
          {extra(origenesDe(e).map(origen).filter(Boolean).join(' + ') || null)}
        </>
      )
    case 'pelota_parada':
      return (
        <>
          {NOMBRE_PELOTA_PARADA[e.subtipo]} {j(e.jugador_id) && <span className="text-slate-500">({j(e.jugador_id)})</span>}
          {extra(zonaDe(e.ubicacion) ? `Zona ${zonaDe(e.ubicacion)}` : null)}
          {extra(NOMBRE_RESULTADO_PP[e.resultado])}
        </>
      )
    case 'tarjeta':
      return (
        <>
          <span
            className={`mr-1.5 inline-block h-3.5 w-2.5 rounded-sm align-[-2px] ${e.color === 'amarilla' ? 'bg-yellow-400' : 'bg-red-600'}`}
          />
          {j(e.jugador_id)}
        </>
      )
    case 'cambio':
      return (
        <>
          <span className="text-red-500">▼</span> {j(e.jugador_id)} <span className="text-cancha-600">▲</span> {j(e.entra_id)}
        </>
      )
    case 'patron': {
      const pt = patrones.find((x) => x.id === e.patron_id)
      return (
        <>
          <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: pt?.color ?? '#94a3b8' }} />
          <b className="font-medium">{pt?.nombre ?? 'Patrón'}</b> {j(e.jugador_id)}
          {extra(zonaDe(e.ubicacion) ? `Zona ${zonaDe(e.ubicacion)}` : null)}
          {extra(e.nota)}
        </>
      )
    }
  }
}

// ---------------- Alineaciones ----------------

function nombrePuesto(sistema: string, i: number): string {
  if (i === 0) return 'Golero'
  const lineas = sistema.split('-').map(Number)
  let acum = 0
  for (let k = 0; k < lineas.length; k++) {
    acum += lineas[k]
    if (i <= acum) {
      if (k === 0) return 'Defensa'
      if (k === lineas.length - 1) return 'Delantero'
      return 'Mediocampo'
    }
  }
  return 'Jugador'
}

function AlineacionEquipo({ p, equipoId }: { p: Partido; equipoId: Id }) {
  const local = equipoId === p.equipo_local_id
  const nombre = local ? p.local_nombre : p.visitante_nombre
  const color = (local ? p.local_color : p.visitante_color) ?? '#17633b'
  const al = p.alineaciones[equipoId]
  const [editando, setEditando] = useState(false)
  const { datos: jugadores } = useDatos(() => jugadoresParaPartido(p.id, equipoId), [p.id, equipoId])
  const num = (id: Id) => jugadores?.find((j) => j.jugador_id === id)?.numero ?? null

  // Cambios registrados de este equipo
  const cambios = p.eventos.filter((e) => e.tipo === 'cambio' && e.equipo_id === equipoId)

  return (
    <Tarjeta>
      <TituloSeccion
        acciones={
          <Boton chico onClick={() => setEditando(true)}>
            <Pencil size={13} /> {al ? 'Editar' : 'Cargar'}
          </Boton>
        }
      >
        <span className="flex items-center gap-2">
          <Escudo nombre={nombre} color={color} /> {nombre} {al && <Etiqueta>{al.sistema}</Etiqueta>}
        </span>
      </TituloSeccion>
      {!al ? (
        <Vacio titulo="Sin alineación" texto="Cargá el sistema, los titulares y los suplentes." />
      ) : (
        <div className="space-y-3 p-4">
          <Cancha
            marcas={puestosSistema(al.sistema)
              .map((pt, i) => ({ pt, j: al.titulares[i] }))
              .filter((x) => x.j)
              .map(({ pt, j }) => ({
                punto: pt,
                color,
                texto: String(num(j!) ?? ''),
                titulo: nombreJugadorCorto(j),
                radio: 2.6,
              }))}
          >
            {puestosSistema(al.sistema).map((pt, i) =>
              al.titulares[i] ? (
                <text key={i} x={(pt.x / 100) * 105} y={(pt.y / 100) * 68 + 5} textAnchor="middle" fontSize={2.2} fill="white">
                  {nombreJugadorCorto(al.titulares[i]).split(' ').slice(1).join(' ')}
                </text>
              ) : null,
            )}
          </Cancha>
          <div>
            <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Suplentes</div>
            {al.suplentes.length ? (
              <div className="flex flex-wrap gap-1.5">
                {al.suplentes.map((j) => (
                  <span key={j} className="inline-flex items-center gap-1.5 rounded-md bg-slate-50 py-0.5 pr-2 text-sm">
                    <Camiseta numero={num(j)} color={color} /> {nombreJugadorCorto(j)}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">Sin suplentes cargados.</p>
            )}
          </div>
          {cambios.length > 0 && (
            <div>
              <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Cambios</div>
              <ul className="space-y-0.5 text-sm">
                {cambios.map((c) => (
                  <li key={c.id}>
                    <span className="tabular-nums text-slate-500">
                      {c.minuto ?? '–'}' {c.tiempo}
                    </span>{' '}
                    · <span className="text-red-500">▼</span> {nombreJugadorCorto(c.jugador_id)} <span className="text-cancha-600">▲</span>{' '}
                    {nombreJugadorCorto(c.tipo === 'cambio' ? c.entra_id : null)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {editando && (
        <FormAlineacion
          p={p}
          equipoId={equipoId}
          actual={al}
          jugadores={jugadores ?? []}
          color={color}
          onCerrar={() => setEditando(false)}
        />
      )}
    </Tarjeta>
  )
}

function FormAlineacion({
  p,
  equipoId,
  actual,
  jugadores,
  color,
  onCerrar,
}: {
  p: Partido
  equipoId: Id
  actual: Alineacion | undefined
  jugadores: JugadorPartido[]
  color: string
  onCerrar: () => void
}) {
  const [sistema, setSistema] = useState(actual?.sistema ?? '4-4-2')
  const [titulares, setTitulares] = useState<(Id | null)[]>(actual?.titulares ?? Array(11).fill(null))
  const [suplentes, setSuplentes] = useState<Id[]>(actual?.suplentes ?? [])
  const { ejecutar, ocupado, error } = useAccion()
  const puestos = puestosSistema(sistema)
  const elegidos = new Set(titulares.filter(Boolean))
  const num = (id: Id) => jugadores.find((j) => j.jugador_id === id)?.numero ?? null

  async function guardar() {
    if (
      await ejecutar(() =>
        guardarAlineacion(p.id, equipoId, {
          sistema,
          titulares,
          suplentes,
        }).then(() => true),
      )
    )
      onCerrar()
  }

  return (
    <ModalFormulario titulo="Alineación" abierto onCerrar={onCerrar} onGuardar={guardar} ocupado={ocupado} error={error} ancho="lg">
      {!jugadores.length && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Este equipo no tiene plantilla cargada para esta temporada. Cargala primero desde la página del equipo.
        </p>
      )}
      <Campo etiqueta="Sistema táctico">
        {(id) => (
          <Selector id={id} value={sistema} onChange={(e) => setSistema(e.target.value)} className="w-40">
            {SISTEMAS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Selector>
        )}
      </Campo>
      <Cancha
        marcas={puestos.map((pt, i) => ({
          punto: pt,
          color: titulares[i] ? color : 'rgba(255,255,255,.25)',
          texto: titulares[i] ? String(num(titulares[i]!) ?? '') : String(i + 1),
          radio: 2.6,
        }))}
      />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {puestos.map((_, i) => (
          <label key={i} className="flex items-center gap-2 text-sm">
            <span className="w-28 shrink-0 text-xs text-slate-500">
              {i + 1}. {nombrePuesto(sistema, i)}
            </span>
            <Selector
              value={titulares[i] ?? ''}
              onChange={(e) => {
                const v = e.target.value || null
                setTitulares((t) => t.map((x, k) => (k === i ? v : x)))
                if (v) setSuplentes((s) => s.filter((x) => x !== v))
              }}
            >
              <option value="">—</option>
              {jugadores.map((j) => (
                <option key={j.jugador_id} value={j.jugador_id} disabled={elegidos.has(j.jugador_id) && titulares[i] !== j.jugador_id}>
                  {j.numero !== null ? `${j.numero} · ` : ''}
                  {j.apellido}, {j.nombre}
                </option>
              ))}
            </Selector>
          </label>
        ))}
      </div>
      <div>
        <div className="mb-1.5 text-xs font-medium text-slate-600">Suplentes</div>
        <div className="grid max-h-52 grid-cols-2 gap-1 overflow-y-auto rounded-lg border border-slate-200 p-2 sm:grid-cols-3">
          {jugadores
            .filter((j) => !elegidos.has(j.jugador_id))
            .map((j) => (
              <label key={j.jugador_id} className="flex items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={suplentes.includes(j.jugador_id)}
                  onChange={(e) => setSuplentes((s) => (e.target.checked ? [...s, j.jugador_id] : s.filter((x) => x !== j.jugador_id)))}
                />
                <span className="w-5 text-right text-xs tabular-nums text-slate-400">{j.numero ?? ''}</span>
                <span className="truncate">{j.apellido}</span>
              </label>
            ))}
        </div>
      </div>
      {actual && (
        <button
          type="button"
          className="text-xs text-red-600 hover:underline"
          onClick={async () => {
            if (await ejecutar(() => guardarAlineacion(p.id, equipoId, null).then(() => true))) onCerrar()
          }}
        >
          Quitar la alineación de este equipo
        </button>
      )}
    </ModalFormulario>
  )
}

// ---------------- Resumen ----------------

function Resumen({ p }: { p: Partido }) {
  const [tiempo, setTiempo] = useState<'' | Tiempo>('')
  return (
    <div className="space-y-4">
      {p.eventos.length > 0 && (
        <Opciones
          valor={tiempo}
          onCambio={(t) => setTiempo(t as '' | Tiempo)}
          opciones={[
            { valor: '', texto: 'Todo el partido' },
            { valor: '1T', texto: 'Primer tiempo' },
            { valor: '2T', texto: 'Segundo tiempo' },
          ]}
        />
      )}
      <ResumenContenido key={tiempo} p={soloTiempo(p, tiempo)} />
    </div>
  )
}

function ResumenContenido({ p }: { p: Partido }) {
  const { favor, contra } = contadoresPartido(p, p.equipo_local_id)
  const [verJugadas, setVerJugadas] = useState(true)
  const { datos: jl } = useDatos(() => jugadoresParaPartido(p.id, p.equipo_local_id), [p.id, p.equipo_local_id])
  const { datos: jv } = useDatos(() => jugadoresParaPartido(p.id, p.equipo_visitante_id), [p.id, p.equipo_visitante_id])
  const numero = (id: Id | null) => [...(jl ?? []), ...(jv ?? [])].find((j) => j.jugador_id === id)?.numero ?? null

  const dibujo = (equipoId: Id) => {
    const color = (equipoId === p.equipo_local_id ? p.local_color : p.visitante_color) ?? '#17633b'
    const marcas: Marca[] = []
    const lineas: Linea[] = []
    for (const e of p.eventos) {
      if (e.tipo !== 'remate' || e.equipo_id !== equipoId) continue
      if (verJugadas && e.jugada?.length) {
        const d = dibujoJugada(e.jugada, numero, color)
        lineas.push(...d.lineas)
        marcas.push(...d.marcas)
      }
      if (e.ubicacion) {
        marcas.push({
          punto: e.ubicacion,
          color: COLOR_RESULTADO[e.resultado],
          titulo: `${e.minuto ?? ''}' ${nombreJugadorCorto(e.jugador_id)} — ${NOMBRE_RESULTADO_REMATE[e.resultado]} (zona ${zonaDe(e.ubicacion)})`,
        })
      }
    }
    return { marcas, lineas }
  }

  if (!p.eventos.length)
    return (
      <Tarjeta>
        <Vacio titulo="Sin eventos registrados" texto="El resumen se arma con los eventos que registres en la pestaña «Eventos»." />
      </Tarjeta>
    )

  return (
    <div className="space-y-6">
      <Tarjeta>
        <TituloSeccion>Números del partido</TituloSeccion>
        <TablaContadores
          favor={favor}
          contra={contra}
          partidos={1}
          modo="total"
          textoFavor={p.local_nombre}
          textoContra={p.visitante_nombre}
        />
      </Tarjeta>
      <CuandoYDondePartido p={p} />
      {pelotaParadaPorTipo([p], p.equipo_local_id).length > 0 && (
        <TablaPelotaParada
          tipos={pelotaParadaPorTipo([p], p.equipo_local_id)}
          textoFavor={p.local_nombre}
          textoContra={p.visitante_nombre}
        />
      )}

      {p.patrones.length > 0 && (
        <Tarjeta>
          <TituloSeccion>Patrones de este partido</TituloSeccion>
          <Tabla
            columnas={[
              'Patrón',
              { texto: p.local_nombre, clase: 'text-right' },
              { texto: p.visitante_nombre, clase: 'text-right' },
              'Minutos',
            ]}
          >
            {p.patrones.map((pt) => {
              const ev = p.eventos.filter((e) => e.tipo === 'patron' && e.patron_id === pt.id)
              const n = (eq: Id) => ev.filter((e) => e.equipo_id === eq).length
              return (
                <tr key={pt.id}>
                  <Celda>
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: pt.color }} />
                    {pt.nombre}
                  </Celda>
                  <Celda className="text-right font-medium tabular-nums">{n(p.equipo_local_id)}</Celda>
                  <Celda className="text-right font-medium tabular-nums">{n(p.equipo_visitante_id)}</Celda>
                  <Celda className="text-xs text-slate-500">{ev.map((e) => `${e.minuto ?? '–'}' ${e.tiempo}`).join(' · ') || '—'}</Celda>
                </tr>
              )
            })}
          </Tabla>
        </Tarjeta>
      )}
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={verJugadas} onChange={(e) => setVerJugadas(e.target.checked)} /> Mostrar las jugadas dibujadas
      </label>
      <div className="grid gap-6 lg:grid-cols-2">
        {[p.equipo_local_id, p.equipo_visitante_id].map((eq) => (
          <Tarjeta key={eq}>
            <TituloSeccion>Remates de {eq === p.equipo_local_id ? p.local_nombre : p.visitante_nombre}</TituloSeccion>
            <div className="p-4">
              <Cancha zonas={{ numeros: true }} {...dibujo(eq)} />
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                {Object.entries(COLOR_RESULTADO).map(([r, c]) => (
                  <span key={r} className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full border border-slate-300" style={{ background: c }} />
                    {NOMBRE_RESULTADO_REMATE[r as keyof typeof COLOR_RESULTADO]}
                  </span>
                ))}
                <span className="ml-auto">Ataca hacia la derecha →</span>
              </div>
            </div>
          </Tarjeta>
        ))}
      </div>
    </div>
  )
}

function CuandoYDondePartido({ p }: { p: Partido }) {
  const metricas = metricasDe([p])
  const [clave, setClave] = useState('remates')
  const metrica = metricas.find((m) => m.clave === clave) ?? metricas[0]
  return (
    <Tarjeta>
      <TituloSeccion>¿Cuándo y por dónde pasó?</TituloSeccion>
      <div className="space-y-5 p-4">
        <SelectorMetrica metricas={metricas} valor={metrica.clave} onCambio={setClave} />
        <div>
          <div className="mb-2 text-sm font-medium text-slate-700">{metrica.nombre} por tramo de 15 minutos</div>
          <GraficoTramos reparto={porTramo([p], p.equipo_local_id, metrica.clave)} favor={p.local_nombre} contra={p.visitante_nombre} />
        </div>
        {metrica.conUbicacion && (
          <div>
            <div className="mb-2 text-sm font-medium text-slate-700">{metrica.nombre} por banda</div>
            <GraficoBandas bandas={porBanda([p], p.equipo_local_id, metrica.clave)} favor={p.local_nombre} contra={p.visitante_nombre} />
          </div>
        )}
      </div>
    </Tarjeta>
  )
}
