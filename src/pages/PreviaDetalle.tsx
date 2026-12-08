import { ArrowLeft, Check, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { BotonPdf } from '../components/BotonPdf'
import { Cancha } from '../components/Cancha'
import { TablaPelotaParada } from '../components/EstadisticasEquipo'
import { GraficoTramos } from '../components/Graficos'
import {
  Boton,
  Cargando,
  Campo,
  Confirmar,
  Encabezado,
  Entrada,
  Escudo,
  ModalFormulario,
  Pestanas,
  Selector,
  Tarjeta,
  TituloSeccion,
  Vacio,
} from '../components/ui'
import { almacen } from '../db/almacen'
import * as repo from '../data/repo'
import { informePrevia } from '../data/informePrevia'
import { nombreJugadorCorto, type PartidoR } from '../data/partidos'
import { porTramo } from '../data/patrones'
import {
  SECCIONES_NOTA,
  actualizarPrevia,
  calcularPrevia,
  eliminarPrevia,
  obtenerPrevia,
  peligroPelotaParada,
  type CalculoPrevia,
  type OnceProbable,
  type PartidoElegible,
  type Previa,
  type SeccionNota,
} from '../data/previa'
import type { Id } from '../data/tipos'
import { useAccion, useDatos } from '../lib/datos'
import { formatoFecha } from '../lib/futbol'
import { SISTEMAS, puestosSistema } from '../lib/sistemas'
import { colorSobreCesped } from '../lib/colores'

type Vista = 'resumen' | 'alineaciones' | 'juego' | 'pelota' | 'plan'

const COLOR_RES = { G: '#16a34a', E: '#d97706', P: '#dc2626' }
const TEXTO_RES = { G: 'Ganó', E: 'Empató', P: 'Perdió' }

export function PreviaDetalle() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { datos: previa, cargando } = useDatos(() => obtenerPrevia(id!), [id])
  const calc = useMemo(() => (previa ? calcularPrevia(previa) : null), [previa])
  const [vista, setVista] = useState<Vista>('resumen')
  const [editando, setEditando] = useState(false)
  const [borrando, setBorrando] = useState(false)
  const accion = useAccion()

  if (!previa) return cargando ? <Cargando /> : <Vacio titulo="No se encontró el análisis" />
  const c = calc!

  return (
    <>
      <Link to="/previas" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={15} /> Análisis previo
      </Link>
      <Encabezado
        titulo={
          <span className="flex flex-wrap items-center gap-3">
            <Escudo nombre={c.rival.nombre} color={c.rival.color} />
            Análisis de {c.rival.nombre}
          </span>
        }
        subtitulo={[
          c.propio && `Contra ${c.propio.nombre}`,
          c.competencia,
          previa.fecha && formatoFecha(previa.fecha),
          previa.hora && `${previa.hora} hs`,
          previa.lugar,
        ]
          .filter(Boolean)
          .join(' · ')}
        acciones={
          <>
            <BotonPdf crear={() => informePrevia(previa.id)} />
            <Boton onClick={() => setEditando(true)}>
              <Pencil size={15} /> Datos
            </Boton>
            <Boton variante="fantasma" onClick={() => setBorrando(true)}>
              <Trash2 size={15} /> Eliminar
            </Boton>
          </>
        }
      />

      <ElegirPartidos previa={previa} calc={c} />

      <Pestanas
        valor={vista}
        onCambio={setVista}
        opciones={[
          { valor: 'resumen', texto: 'Resumen y calendario' },
          { valor: 'alineaciones', texto: 'Alineaciones y once' },
          { valor: 'juego', texto: 'Ataque y defensa' },
          { valor: 'pelota', texto: 'Pelota parada' },
          { valor: 'plan', texto: 'Propuestas' },
        ]}
      />
      {vista === 'resumen' && <Resumen previa={previa} c={c} />}
      {vista === 'alineaciones' && <Alineaciones previa={previa} c={c} />}
      {vista === 'juego' && <Juego previa={previa} c={c} />}
      {vista === 'pelota' && <PelotaParada previa={previa} c={c} />}
      {vista === 'plan' && (
        <div className="space-y-6">
          <Nota previa={previa} clave="propuestas" texto="Ej.: Presionar la salida corta por la izquierda; atacar el segundo palo en las faltas laterales…" />
        </div>
      )}

      {editando && <FormDatos previa={previa} onCerrar={() => setEditando(false)} />}
      <Confirmar
        abierto={borrando}
        titulo="Eliminar análisis"
        texto={<>¿Eliminar el análisis de {c.rival.nombre}? Los partidos no se tocan.</>}
        textoConfirmar="Eliminar"
        onCerrar={() => setBorrando(false)}
        onConfirmar={async () => {
          await accion.ejecutar(() => eliminarPrevia(previa.id))
          navigate('/previas')
        }}
      />
    </>
  )
}

// ---------------- Elegir partidos ----------------

function ElegirPartidos({ previa, calc }: { previa: Previa; calc: CalculoPrevia }) {
  const [abierto, setAbierto] = useState(previa.partido_ids.length === 0)
  const accion = useAccion()
  const elegidos = new Set(previa.partido_ids)
  const guardar = (ids: Id[]) => accion.ejecutar(() => actualizarPrevia(previa.id, { partido_ids: ids }))
  const conDatos = calc.elegibles.filter((p) => p.con_eventos || p.con_alineacion)
  const rapido = [
    { texto: 'Últimos 3', ids: calc.elegibles.slice(0, 3).map((p) => p.id) },
    { texto: 'Últimos 5', ids: calc.elegibles.slice(0, 5).map((p) => p.id) },
    { texto: 'Todos los que tienen datos', ids: conDatos.map((p) => p.id) },
    { texto: 'Ninguno', ids: [] },
  ]
  return (
    <Tarjeta className="mb-6">
      <TituloSeccion
        acciones={
          <Boton chico onClick={() => setAbierto(!abierto)}>
            {abierto ? 'Listo' : 'Cambiar'}
          </Boton>
        }
      >
        Partidos analizados ({calc.analizados.length} de {calc.elegibles.length})
      </TituloSeccion>
      {!abierto ? (
        <div className="flex flex-wrap gap-2 px-5 py-3">
          {calc.analizados.length === 0 && <span className="text-sm text-slate-500">Ninguno elegido todavía. Tocá «Cambiar».</span>}
          {calc.analizados.map((p) => (
            <FichaPartido key={p.id} p={p} />
          ))}
        </div>
      ) : (
        <div className="space-y-3 px-5 py-4">
          <p className="text-sm text-slate-600">
            Marcá los partidos que te sirven para este análisis. Todo lo de abajo (gráficos, once probable, números) se calcula solo con esos.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {rapido.map((r) => (
              <Boton key={r.texto} chico onClick={() => guardar(r.ids)}>
                {r.texto}
              </Boton>
            ))}
          </div>
          {calc.elegibles.length === 0 ? (
            <p className="text-sm text-slate-500">El rival no tiene partidos jugados registrados antes de esta fecha.</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {calc.elegibles.map((p) => (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-slate-50">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-cancha-700"
                      checked={elegidos.has(p.id)}
                      onChange={(e) => guardar(e.target.checked ? [...previa.partido_ids, p.id] : previa.partido_ids.filter((x) => x !== p.id))}
                    />
                    <span className="w-20 shrink-0 text-sm tabular-nums text-slate-500">{p.fecha ? formatoFecha(p.fecha) : '—'}</span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="font-medium text-slate-900">
                        {p.local ? 'vs' : 'en cancha de'} {p.contrario}
                      </span>{' '}
                      <span className="text-slate-400">· {p.campeonato}</span>
                    </span>
                    <span className="flex gap-1">
                      {p.con_alineacion && <Chip>Alineación</Chip>}
                      {p.con_eventos && <Chip>Eventos</Chip>}
                    </span>
                    <span className="w-14 text-right text-sm font-semibold tabular-nums" style={{ color: COLOR_RES[p.resultado] }}>
                      {p.gf}-{p.gc}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Tarjeta>
  )
}

const Chip = ({ children }: { children: string }) => (
  <span className="hidden rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 sm:inline">{children}</span>
)

function FichaPartido({ p }: { p: PartidoElegible }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white py-1 pl-1.5 pr-3 text-sm">
      <span className="rounded px-1.5 py-0.5 text-xs font-bold text-white" style={{ background: COLOR_RES[p.resultado] }}>
        {p.gf}-{p.gc}
      </span>
      {p.local ? 'vs' : 'en'} {p.contrario}
      <span className="text-xs text-slate-400">{p.fecha ? formatoFecha(p.fecha) : ''}</span>
    </span>
  )
}

// ---------------- Piezas ----------------

/** Recuadro con un número grande, con una barrita de color a la izquierda. */
export function Dato({ valor, texto, color = '#17633b' }: { valor: string | number; texto: string; color?: string }) {
  return (
    <div className="rounded-lg border-l-4 bg-slate-50 px-4 py-3" style={{ borderColor: color }}>
      <div className="text-2xl font-bold tabular-nums text-slate-900">{valor}</div>
      <div className="mt-0.5 text-xs leading-snug text-slate-600">{texto}</div>
    </div>
  )
}

function Datos({ items, color }: { items: { valor: string | number; texto: string }[]; color?: string }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((d) => (
        <Dato key={d.texto} {...d} color={color} />
      ))}
    </div>
  )
}

/** Lo que escribe el entrenador. Se guarda solo al salir del cuadro. */
function Nota({ previa, clave, texto }: { previa: Previa; clave: SeccionNota; texto: string }) {
  const guardado = previa.notas[clave] ?? ''
  const [valor, setValor] = useState(guardado)
  const [ok, setOk] = useState(false)
  const accion = useAccion()
  useEffect(() => setValor(guardado), [guardado])
  return (
    <Tarjeta>
      <TituloSeccion acciones={ok && <span className="flex items-center gap-1 text-xs text-cancha-700"><Check size={13} /> Guardado</span>}>
        {SECCIONES_NOTA[clave]} <span className="font-normal text-slate-400">· tus observaciones</span>
      </TituloSeccion>
      <div className="p-4">
        <textarea
          value={valor}
          onChange={(e) => {
            setValor(e.target.value)
            setOk(false)
          }}
          onBlur={async () => {
            if (valor === guardado) return
            await accion.ejecutar(() => actualizarPrevia(previa.id, { notas: { ...previa.notas, [clave]: valor } }))
            setOk(true)
          }}
          rows={4}
          placeholder={texto}
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm leading-relaxed focus:border-cancha-500 focus:outline-none"
        />
        {accion.error && <p className="mt-1 text-xs text-red-600">{accion.error}</p>}
      </div>
    </Tarjeta>
  )
}

const prom = (v: number, n: number) => (n ? (v / n).toFixed(1).replace('.', ',') : '–')
const porc = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '–')

function SinEventos({ c }: { c: CalculoPrevia }) {
  if (c.con_eventos) return null
  return (
    <Tarjeta className="mb-6">
      <Vacio
        titulo="Los partidos elegidos no tienen eventos registrados"
        texto="Los números y gráficos salen de los eventos (remates, pelotas paradas, tarjetas…). Elegí partidos con «Eventos» o cargalos en cada partido."
      />
    </Tarjeta>
  )
}

// ---------------- Resumen ----------------

function Resumen({ c }: { previa: Previa; c: CalculoPrevia }) {
  const f = c.forma
  const color = c.propio?.color ?? '#17633b'
  const dias = c.calendario.map((d) => d.dias).filter((d): d is number => d !== null)
  return (
    <div className="space-y-6">
      <Datos
        color={color}
        items={[
          { valor: c.analizados.length, texto: 'partidos analizados' },
          { valor: `${f.g}G ${f.e}E ${f.p}P`, texto: 'en esos partidos' },
          { valor: `${f.gf} - ${f.gc}`, texto: 'goles a favor y en contra' },
          { valor: c.analizados.length ? `${Math.round(((f.g * 3 + f.e) / (c.analizados.length * 3)) * 100)}%` : '–', texto: 'de los puntos' },
        ]}
      />
      <Tarjeta>
        <TituloSeccion>Calendario y carga de partidos</TituloSeccion>
        {c.calendario.length === 0 ? (
          <Vacio titulo="Sin partidos con fecha" />
        ) : (
          <div className="p-4">
            <ol className="relative space-y-0">
              {c.calendario.map((d) => (
                <li key={d.id}>
                  {d.dias !== null && <div className="py-1 pl-[5.25rem] text-xs font-medium text-slate-400">+{d.dias} días</div>}
                  <div
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${d.objetivo ? 'border-blue-300 bg-blue-50' : 'border-slate-200'}`}
                    style={{ borderLeft: `4px solid ${d.resultado ? COLOR_RES[d.resultado] : '#3b82f6'}` }}
                  >
                    <span className="w-16 shrink-0 text-center text-sm font-bold uppercase leading-tight text-slate-700">
                      {d.fecha ? new Date(d.fecha + 'T12:00').toLocaleDateString('es-UY', { day: '2-digit', month: 'short' }) : '—'}
                    </span>
                    <span className="min-w-0 flex-1 text-sm font-medium text-slate-900">{d.texto}</span>
                    <span className="hidden text-xs text-slate-500 sm:block">{d.campeonato}</span>
                    <span className="w-24 text-right text-xs font-semibold">
                      {d.objetivo ? (
                        <span className="text-blue-700">PARTIDO A JUGAR</span>
                      ) : d.resultado ? (
                        <span style={{ color: COLOR_RES[d.resultado] }}>
                          {TEXTO_RES[d.resultado]}
                          {d.analizado && <span className="block font-normal text-slate-500">analizado</span>}
                        </span>
                      ) : (
                        <span className="text-blue-700">PRÓXIMO</span>
                      )}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
            {dias.length > 0 && (
              <p className="mt-3 text-sm text-slate-600">
                Días entre partidos: <b>{dias.join(' · ')}</b>
              </p>
            )}
          </div>
        )}
      </Tarjeta>
    </div>
  )
}

// ---------------- Alineaciones ----------------

function CanchaOnce({ jugadores, color }: { jugadores: { punto: { x: number; y: number }; numero: number | null; jugador_id: Id | null; extra?: string }[]; color: string }) {
  return (
    <Cancha
      marcas={jugadores
        .filter((j) => j.jugador_id)
        .map((j) => ({ punto: j.punto, color, texto: String(j.numero ?? ''), titulo: nombreJugadorCorto(j.jugador_id), radio: 2.6 }))}
    >
      {jugadores.map((j, i) =>
        j.jugador_id ? (
          <text key={i} x={(j.punto.x / 100) * 105} y={(j.punto.y / 100) * 68 + 5} textAnchor="middle" fontSize={2.2} fill="white" fontWeight={600}>
            {nombreJugadorCorto(j.jugador_id).split(' ').slice(1).join(' ')}
            {j.extra && <tspan fill="#fde68a"> {j.extra}</tspan>}
          </text>
        ) : null,
      )}
    </Cancha>
  )
}

function Alineaciones({ previa, c }: { previa: Previa; c: CalculoPrevia }) {
  const color = colorSobreCesped(c.rival.color)
  const [eligiendo, setEligiendo] = useState(false)
  const accion = useAccion()
  return (
    <div className="space-y-6">
      <Tarjeta>
        <TituloSeccion
          acciones={
            <>
              {c.once?.elegido && (
                <Boton chico onClick={() => accion.ejecutar(() => actualizarPrevia(previa.id, { once: null }))}>
                  <RotateCcw size={13} /> Volver al automático
                </Boton>
              )}
              <Boton chico onClick={() => setEligiendo(true)}>
                <Pencil size={13} /> Elegir a mano
              </Boton>
            </>
          }
        >
          Once probable {c.once && `· ${c.once.sistema}`}
        </TituloSeccion>
        {!c.once ? (
          <Vacio titulo="Sin alineaciones" texto="Para calcular el once probable, elegí partidos que tengan la alineación del rival cargada, o elegilo a mano." />
        ) : (
          <div className="grid gap-6 p-4 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <CanchaOnce color={color} jugadores={c.once.puestos} />
              <p className="mt-2 text-xs text-slate-500">
                {c.once.elegido
                  ? 'Elegido a mano.'
                  : `Usó ${c.once.sistema} en ${c.once.veces_sistema} de ${c.once.partidos} partidos con alineación. En cada puesto, el que más veces jugó ahí.`}
              </p>
            </div>
            <div className="lg:col-span-2">
              <Dudas once={c.once} />
              {c.amarillas.length > 0 && (
                <div className="mt-4">
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Tarjetas acumuladas en el campeonato</div>
                  <ul className="space-y-0.5 text-sm">
                    {c.amarillas.map((t) => (
                      <li key={t.jugador_id} className={t.amarillas >= 4 ? 'font-semibold text-amber-700' : 'text-slate-700'}>
                        {t.numero ?? ''} {t.nombre}: {t.amarillas} amarillas{t.rojas ? `, ${t.rojas} roja${t.rojas > 1 ? 's' : ''}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </Tarjeta>

      {c.once && <Perfiles previa={previa} once={c.once} color={color} />}
      <div className="grid gap-6 lg:grid-cols-2">
        <Nota previa={previa} clave="criterio" texto="Ej.: El esquema inicial fue siempre el mismo. Solo rotan los que aparecen en «dudas»." />
        <Nota previa={previa} clave="inhabilitados" texto="Ej.: 27 Romero lesionado. 30 González con 4 amarillas." />
      </div>

      <h3 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Alineaciones en los partidos analizados</h3>
      {c.alineaciones.length === 0 ? (
        <Tarjeta>
          <Vacio titulo="Ninguno de los partidos elegidos tiene la alineación del rival" />
        </Tarjeta>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {c.alineaciones.map((al) => (
            <Tarjeta key={al.partido.id}>
              <TituloSeccion acciones={<span className="text-sm font-semibold" style={{ color: COLOR_RES[al.partido.resultado] }}>{al.partido.gf}-{al.partido.gc}</span>}>
                {al.partido.local ? 'vs' : 'en'} {al.partido.contrario} · {al.sistema}
                <span className="ml-2 font-normal text-slate-400">{al.partido.fecha ? formatoFecha(al.partido.fecha) : ''}</span>
              </TituloSeccion>
              <div className="space-y-3 p-4">
                <CanchaOnce color={color} jugadores={al.titulares} />
                {al.cambios.length > 0 && (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-500">
                        <th className="py-1 font-medium">Min.</th>
                        <th className="font-medium">Sale</th>
                        <th className="font-medium">Entra</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {al.cambios.map((x, i) => (
                        <tr key={i}>
                          <td className="py-1 tabular-nums text-slate-500">{x.minuto}</td>
                          <td className="text-red-600">▼ {x.sale}</td>
                          <td className="text-cancha-700">▲ {x.entra}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </Tarjeta>
          ))}
        </div>
      )}
      {eligiendo && <FormOnce previa={previa} c={c} onCerrar={() => setEligiendo(false)} />}
    </div>
  )
}

function Dudas({ once }: { once: OnceProbable }) {
  const dudas = once.puestos.filter((p) => p.alternativas.length > 0)
  if (once.elegido) return <p className="text-sm text-slate-500">Para ver las dudas puesto por puesto, volvé al once automático.</p>
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Dudas (otros que jugaron en ese puesto)</div>
      {dudas.length === 0 ? (
        <p className="text-sm text-slate-600">Repitió los mismos once en todos los partidos analizados con ese sistema.</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {dudas.map((p, i) => (
            <li key={i} className="text-slate-700">
              <b>
                {p.numero ?? ''} {nombreJugadorCorto(p.jugador_id)}
              </b>{' '}
              ({p.veces}) / {p.alternativas.map((a) => `${a.numero ?? ''} ${nombreJugadorCorto(a.jugador_id)} (${a.veces})`).join(' / ')}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Perfiles({ previa, once, color }: { previa: Previa; once: OnceProbable; color: string }) {
  const accion = useAccion()
  const [valores, setValores] = useState<Record<Id, string>>(previa.perfiles)
  useEffect(() => setValores(previa.perfiles), [previa.perfiles])
  const jugadores = once.puestos.filter((p) => p.jugador_id)
  return (
    <Tarjeta>
      <TituloSeccion>Perfiles individuales <span className="font-normal text-slate-400">· una línea por jugador</span></TituloSeccion>
      <ul className="divide-y divide-slate-100">
        {jugadores.map((p) => {
          const id = p.jugador_id!
          return (
            <li key={id} className="flex items-center gap-3 px-5 py-2">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white" style={{ background: color }}>
                {p.numero ?? '–'}
              </span>
              <span className="w-32 shrink-0 truncate text-sm font-medium text-slate-800">{nombreJugadorCorto(id)}</span>
              <Entrada
                value={valores[id] ?? ''}
                placeholder="Ej.: buen juego aéreo, pierde la pelota cuando lo presionan…"
                onChange={(e) => setValores({ ...valores, [id]: e.target.value })}
                onBlur={() => {
                  if ((valores[id] ?? '') !== (previa.perfiles[id] ?? '')) accion.ejecutar(() => actualizarPrevia(previa.id, { perfiles: { ...previa.perfiles, [id]: valores[id] } }))
                }}
              />
            </li>
          )
        })}
      </ul>
    </Tarjeta>
  )
}

function FormOnce({ previa, c, onCerrar }: { previa: Previa; c: CalculoPrevia; onCerrar: () => void }) {
  const [sistema, setSistema] = useState(c.once?.sistema ?? '4-4-2')
  const [titulares, setTitulares] = useState<(Id | null)[]>(c.once?.puestos.map((p) => p.jugador_id) ?? Array(11).fill(null))
  const { ejecutar, ocupado, error } = useAccion()
  // Jugadores del rival: los de sus plantillas y los que aparecen en sus alineaciones
  const opciones = useMemo(() => {
    const ids = new Set<Id>()
    for (const pl of almacen().filas<{ equipo_id: Id; items: { jugador_id: Id; fecha_baja: string | null }[] }>('plantillas'))
      if (pl.equipo_id === c.rival.id) pl.items.filter((i) => !i.fecha_baja).forEach((i) => ids.add(i.jugador_id))
    for (const p of almacen().filas<PartidoR>('partidos')) {
      const al = p.alineaciones?.[c.rival.id]
      al?.titulares.forEach((j) => j && ids.add(j))
      al?.suplentes.forEach((j) => ids.add(j))
    }
    return [...ids].map((id) => ({ id, nombre: nombreJugadorCorto(id) })).sort((x, y) => x.nombre.localeCompare(y.nombre))
  }, [c.rival.id])
  const puestos = puestosSistema(sistema)
  return (
    <ModalFormulario
      titulo="Elegir el once probable"
      abierto
      ancho="lg"
      onCerrar={onCerrar}
      ocupado={ocupado}
      error={error}
      onGuardar={async () => {
        await ejecutar(() => actualizarPrevia(previa.id, { once: { sistema, titulares } }))
        onCerrar()
      }}
    >
      <Campo etiqueta="Sistema">
        {(id) => (
          <Selector id={id} value={sistema} onChange={(e) => setSistema(e.target.value)}>
            {SISTEMAS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Selector>
        )}
      </Campo>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {puestos.map((_, i) => (
          <label key={i} className="flex items-center gap-2 text-sm">
            <span className="w-16 shrink-0 text-xs text-slate-500">{i === 0 ? 'Golero' : `Puesto ${i + 1}`}</span>
            <Selector value={titulares[i] ?? ''} onChange={(e) => setTitulares(titulares.map((t, k) => (k === i ? e.target.value || null : t)))}>
              <option value="">—</option>
              {opciones.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nombre}
                </option>
              ))}
            </Selector>
          </label>
        ))}
      </div>
      <p className="text-xs text-slate-500">Los puestos van del golero hacia adelante, línea por línea, de derecha a izquierda.</p>
    </ModalFormulario>
  )
}

// ---------------- Ataque y defensa ----------------

function Juego({ previa, c }: { previa: Previa; c: CalculoPrevia }) {
  const { est } = c
  const n = c.con_eventos
  const fav = est.favor
  const con = est.contra
  const color = c.propio?.color ?? '#17633b'
  const golesFav = est.origenes.filter((o) => o.favor > 0 && o.origen !== 'Sin indicar').sort((x, y) => y.favor - x.favor)
  const golesCon = est.origenes.filter((o) => o.contra > 0 && o.origen !== 'Sin indicar').sort((x, y) => y.contra - x.contra)
  return (
    <div className="space-y-6">
      <SinEventos c={c} />
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Fase ofensiva de {c.rival.nombre}</h3>
      <Datos
        color={color}
        items={[
          { valor: prom(fav.goles, n), texto: 'goles por partido' },
          { valor: prom(fav.remates, n), texto: 'remates por partido' },
          { valor: porc(fav.remates_al_arco, fav.remates), texto: 'de sus remates van al arco' },
          { valor: prom(fav.situaciones, n), texto: 'situaciones claras por partido' },
        ]}
      />
      {golesFav.length > 0 && (
        <Datos
          color={color}
          items={golesFav.slice(0, 4).map((o) => ({ valor: `${o.favor} de ${fav.goles}`, texto: `goles: ${o.origen.toLowerCase()}` }))}
        />
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta>
          <TituloSeccion>Desde dónde remata</TituloSeccion>
          <div className="p-4">
            <Cancha zonas={{ numeros: true, valores: est.zonas.favor.remates, color: '#facc15' }} />
            <p className="mt-2 text-xs text-slate-500">Remates por zona, atacando hacia la derecha →.</p>
          </div>
        </Tarjeta>
        <Tarjeta>
          <TituloSeccion>Cuándo llegan los goles</TituloSeccion>
          <div className="space-y-2 p-4">
            <GraficoTramos reparto={porTramo(est.base, c.rival.id, 'goles')} favor={c.rival.nombre} contra="Rivales" />
          </div>
        </Tarjeta>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Nota previa={previa} clave="salida" texto="Ej.: 70% de saques largos al 9; en corto sale por el lateral…" />
        <Nota previa={previa} clave="ofensiva" texto="Ej.: Juego directo para llegar a la banda; termina en centros o remates de media distancia…" />
      </div>
      <Nota previa={previa} clave="goles_favor" texto="Ej.: Juego directo y segunda pelota, o circulación por fuera y centro…" />

      <h3 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Fase defensiva de {c.rival.nombre}</h3>
      <Datos
        color={color}
        items={[
          { valor: prom(con.goles, n), texto: 'goles recibidos por partido' },
          { valor: prom(con.remates, n), texto: 'remates recibidos por partido' },
          { valor: prom(con.remates_al_arco, n), texto: 'remates al arco recibidos por partido' },
          { valor: prom(con.situaciones, n), texto: 'situaciones claras concedidas por partido' },
        ]}
      />
      {golesCon.length > 0 && (
        <Datos
          color={color}
          items={golesCon.slice(0, 4).map((o) => ({ valor: `${o.contra} de ${con.goles}`, texto: `goles recibidos: ${o.origen.toLowerCase()}` }))}
        />
      )}
      <Tarjeta>
        <TituloSeccion>Desde dónde le rematan</TituloSeccion>
        <div className="grid gap-4 p-4 lg:grid-cols-2">
          <Cancha zonas={{ numeros: true, valores: est.zonas.contra.remates, color: '#f87171' }} />
          <Cancha zonas={{ numeros: true, valores: est.zonas.contra.goles, color: '#f87171' }} />
          <p className="text-xs text-slate-500">Remates de los rivales, atacando hacia la derecha →.</p>
          <p className="text-xs text-slate-500">Goles que le hicieron, por zona.</p>
        </div>
      </Tarjeta>
      <div className="grid gap-6 lg:grid-cols-2">
        <Nota previa={previa} clave="presion" texto="Ej.: Presiona alto el saque de arco con dos puntas sobre los centrales…" />
        <Nota previa={previa} clave="defensiva" texto="Ej.: Bloque medio-bajo en 4-4-2; mucha distancia entre delanteros y volantes…" />
      </div>
      <Nota previa={previa} clave="goles_contra" texto="Ej.: Pierde los rechazos en la puerta del área; retrocede lento en transición…" />

      {est.patrones.length > 0 && (
        <Tarjeta>
          <TituloSeccion>Patrones marcados en esos partidos</TituloSeccion>
          <ul className="divide-y divide-slate-100 text-sm">
            {est.patrones.map((p) => (
              <li key={p.clave} className="flex items-center gap-3 px-5 py-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                <span className="flex-1">{p.nombre}</span>
                <span className="text-slate-500">
                  {c.rival.nombre}: <b className="text-slate-800">{p.favor}</b> · Rivales: <b className="text-slate-800">{p.contra}</b> · en {p.partidos} partidos
                </span>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
    </div>
  )
}

// ---------------- Pelota parada ----------------

function PelotaParada({ previa, c }: { previa: Previa; c: CalculoPrevia }) {
  const { est } = c
  const pf = peligroPelotaParada(est, 'favor')
  const pc = peligroPelotaParada(est, 'contra')
  const n = c.con_eventos
  const color = c.propio?.color ?? '#17633b'
  return (
    <div className="space-y-6">
      <SinEventos c={c} />
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">A favor de {c.rival.nombre}</h3>
      <Datos
        color={color}
        items={[
          { valor: prom(est.favor.corners, n), texto: 'corners a favor por partido' },
          { valor: `${est.favor.pp_gol} de ${est.favor.goles}`, texto: 'goles de pelota parada' },
          { valor: porc(pf.peligro, pf.total), texto: 'de sus corners y faltas terminan en remate o gol' },
          { valor: prom(est.favor.laterales, n), texto: 'laterales por partido' },
        ]}
      />
      <h3 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500">En contra de {c.rival.nombre}</h3>
      <Datos
        color={color}
        items={[
          { valor: prom(est.contra.corners, n), texto: 'corners en contra por partido' },
          { valor: `${est.contra.pp_gol} de ${est.contra.goles}`, texto: 'goles recibidos de pelota parada' },
          { valor: porc(pc.peligro, pc.total), texto: 'de los corners y faltas en contra terminan en remate o gol' },
          { valor: prom(est.contra.amarillas, n), texto: 'amarillas de los rivales por partido' },
        ]}
      />
      {est.pelota_parada_tipos.length > 0 && <TablaPelotaParada tipos={est.pelota_parada_tipos} textoFavor={c.rival.nombre} textoContra="Rivales" />}
      <Tarjeta>
        <TituloSeccion>Dónde se ejecutan</TituloSeccion>
        <div className="grid gap-4 p-4 lg:grid-cols-2">
          <Cancha zonas={{ numeros: true, valores: est.zonas.favor.pelota_parada, color: '#facc15' }} />
          <Cancha zonas={{ numeros: true, valores: est.zonas.contra.pelota_parada, color: '#f87171' }} />
          <p className="text-xs text-slate-500">A favor de {c.rival.nombre} (ataca hacia la derecha →).</p>
          <p className="text-xs text-slate-500">En contra (el rival ataca hacia la derecha →).</p>
        </div>
      </Tarjeta>
      <div className="grid gap-6 lg:grid-cols-2">
        <Nota previa={previa} clave="pp_favor" texto="Ej.: Ejecutantes habituales, objetivos aéreos, cuántos atacan el área…" />
        <Nota previa={previa} clave="pp_contra" texto="Ej.: Marca mixta, zona débil en el segundo palo, barrera de 4…" />
      </div>
    </div>
  )
}

// ---------------- Datos del análisis ----------------

function FormDatos({ previa, onCerrar }: { previa: Previa; onCerrar: () => void }) {
  const { datos: equipos } = useDatos(repo.listarEquipos, [])
  const [propio, setPropio] = useState(previa.propio_id ?? '')
  const [fecha, setFecha] = useState(previa.fecha ?? '')
  const [hora, setHora] = useState(previa.hora ?? '')
  const [lugar, setLugar] = useState(previa.lugar ?? '')
  const { ejecutar, ocupado, error } = useAccion()
  return (
    <ModalFormulario
      titulo="Datos del partido"
      abierto
      onCerrar={onCerrar}
      ocupado={ocupado}
      error={error}
      onGuardar={async () => {
        await ejecutar(() =>
          actualizarPrevia(previa.id, { propio_id: propio || null, fecha: fecha || null, hora: hora.trim() || null, lugar: lugar.trim() || null }),
        )
        onCerrar()
      }}
    >
      <Campo etiqueta="Tu equipo">
        {(id) => (
          <Selector id={id} value={propio} onChange={(e) => setPropio(e.target.value)}>
            <option value="">—</option>
            {(equipos ?? [])
              .filter((e) => e.id !== previa.rival_id)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
          </Selector>
        )}
      </Campo>
      <div className="grid grid-cols-3 gap-3">
        <Campo etiqueta="Fecha">{(id) => <Entrada id={id} type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />}</Campo>
        <Campo etiqueta="Hora">{(id) => <Entrada id={id} value={hora} onChange={(e) => setHora(e.target.value)} />}</Campo>
        <Campo etiqueta="Estadio">{(id) => <Entrada id={id} value={lugar} onChange={(e) => setLugar(e.target.value)} />}</Campo>
      </div>
      <p className="text-xs text-slate-500">Si cambiás la fecha, la lista de partidos para elegir muestra solo los anteriores a esa fecha.</p>
    </ModalFormulario>
  )
}
