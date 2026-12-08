import { ArrowLeft, Check, Download, FileVideo, Merge, Pause, Pencil, Play, SkipBack, SkipForward, Timer, Trash2, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { BarraEnVivo, empezarEnVivo } from '../components/Cronometro'
import { Boton, BotonIcono, Cargando, Confirmar, Encabezado, Entrada, Selector, Tarjeta, TituloSeccion, Vacio } from '../components/ui'
import {
  actualizarAnalisis,
  actualizarClip,
  agregarClip,
  agrupar,
  clipDeToque,
  clipsComoTexto,
  eliminarAnalisis,
  eliminarClip,
  formatoSegundos,
  listarBotoneras,
  obtenerAnalisis,
  renombrarEtiqueta,
  unirSuperpuestos,
  type Analisis,
  type Boton as BotonEt,
  type Clip,
} from '../data/etiquetado'
import { listarPartidos, type Tiempo } from '../data/partidos'
import type { Id } from '../data/tipos'
import { descargarArchivo } from '../lib/claude'
import { segundosActuales, obtenerCronometro, textoVelocidad, useCronometro, VELOCIDADES } from '../lib/cronometro'
import { useAccion, useDatos } from '../lib/datos'

/** Videos abiertos en esta visita (el archivo no se sube: queda en el aparato). */
const videos = new Map<Id, { url: string; nombre: string }>()

const escribiendo = () => {
  const el = document.activeElement
  return !!el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}
const hayVentana = () => !!document.querySelector('[role="dialog"]')

export function AnalisisDetalle() {
  const { id } = useParams() as { id: Id }
  const navigate = useNavigate()
  const { datos: an, cargando } = useDatos(async () => obtenerAnalisis(id), [id])
  const { datos: botoneras } = useDatos(listarBotoneras, [])
  const { datos: partidos } = useDatos(() => listarPartidos(), [])
  const [video, setVideo] = useState(() => videos.get(id) ?? null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [tiempoVideo, setTiempoVideo] = useState<Tiempo>('1T')
  const [borrando, setBorrando] = useState(false)
  const accion = useAccion()
  const reloj = useCronometro(id)

  if (cargando && !an) return <Cargando />
  if (!an) return <Vacio titulo="El análisis no existe" accion={<Link to="/etiquetado">Volver a Etiquetado</Link>} />

  const partido = partidos?.find((p) => p.id === an.partido_id)
  const propias = (botoneras ?? []).filter((b) => an.botonera_ids.includes(b.id))

  /** Momento actual: el del video si hay video; si no, el del cronómetro. */
  const momento = (): { t: number; tiempo: Tiempo | null } | null => {
    if (video && videoRef.current) return { t: videoRef.current.currentTime, tiempo: tiempoVideo }
    const c = obtenerCronometro(id)
    if (c) return { t: segundosActuales(c), tiempo: c.tiempo }
    return null
  }

  const abrirVideo = (f: File) => {
    const v = { url: URL.createObjectURL(f), nombre: f.name }
    videos.set(id, v)
    setVideo(v)
    if (an.video_nombre !== f.name) accion.ejecutar(() => actualizarAnalisis(id, { video_nombre: f.name }))
  }

  return (
    <>
      <Link to="/etiquetado" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={15} /> Etiquetado
      </Link>
      <Encabezado
        titulo={an.nombre}
        subtitulo={
          <>
            {partido ? (
              <Link to={`/partidos/${partido.id}`} className="hover:underline">
                {partido.local_nombre} - {partido.visitante_nombre}
              </Link>
            ) : (
              'Sin partido'
            )}
            {' · '}
            {an.clips.length} clips
          </>
        }
        acciones={
          <>
            <Boton
              onClick={() => descargarArchivo(`${an.nombre}.csv`, clipsComoTexto(an))}
              disabled={!an.clips.length}
              title="Lista de clips para abrir en Excel u otro programa"
            >
              <Download size={15} /> Descargar lista
            </Boton>
            <Boton variante="fantasma" onClick={() => setBorrando(true)}>
              <Trash2 size={15} /> Eliminar
            </Boton>
          </>
        }
      />

      {/* ---------- Fuente del tiempo: video o cronómetro ---------- */}
      {video ? (
        <ReproductorVideo videoRef={videoRef} url={video.url} nombre={video.nombre} tiempo={tiempoVideo} onTiempo={setTiempoVideo} onCerrar={() => {
          videos.delete(id)
          setVideo(null)
        }} />
      ) : reloj.c ? (
        <BarraEnVivo partidoId={id} />
      ) : (
        <Tarjeta className="mb-4 flex flex-wrap items-center gap-4 p-4">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-cancha-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cancha-800">
            <FileVideo size={17} /> Abrir el video del partido
            <input type="file" accept="video/*" className="hidden" onChange={(e) => e.target.files?.[0] && abrirVideo(e.target.files[0])} />
          </label>
          <span className="text-sm text-slate-500">o</span>
          <Boton onClick={() => empezarEnVivo(id)}>
            <Timer size={15} /> Usar el cronómetro (mirando la tele u otra pantalla)
          </Boton>
          <p className="w-full text-xs text-slate-500">
            El video se abre desde tu compu o tablet y no se sube a ningún lado.
            {an.video_nombre && (
              <>
                {' '}
                Este análisis se hizo con <b>{an.video_nombre}</b>: abrí ese mismo archivo para ver los clips.
              </>
            )}
          </p>
        </Tarjeta>
      )}

      <Botonera analisis={an} botoneras={propias} momento={momento} />
      <PostProduccion analisis={an} botones={propias.flatMap((b) => b.botones)} videoRef={video ? videoRef : null} />

      <Confirmar
        abierto={borrando}
        titulo="Eliminar análisis"
        texto={
          <>
            ¿Eliminar <b>{an.nombre}</b> con sus {an.clips.length} clips? No se puede deshacer.
          </>
        }
        onCerrar={() => setBorrando(false)}
        onConfirmar={async () => {
          if (await accion.ejecutar(() => eliminarAnalisis(id).then(() => true))) navigate('/etiquetado')
        }}
      />
    </>
  )
}

// ---------------- Video ----------------

const SALTOS: [number, string][] = [
  [-60, "−1'"],
  [-10, '−10″'],
  [-5, '−5″'],
  [5, '+5″'],
  [10, '+10″'],
  [60, "+1'"],
]

function ReproductorVideo({
  videoRef,
  url,
  nombre,
  tiempo,
  onTiempo,
  onCerrar,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>
  url: string
  nombre: string
  tiempo: Tiempo
  onTiempo: (t: Tiempo) => void
  onCerrar: () => void
}) {
  const [actual, setActual] = useState(0)
  const [pausado, setPausado] = useState(true)
  const [velocidad, setVelocidad] = useState(1)

  const saltar = useCallback(
    (d: number) => {
      const v = videoRef.current
      if (v) v.currentTime = Math.max(0, Math.min(v.duration || Infinity, v.currentTime + d))
    },
    [videoRef],
  )
  const alternar = useCallback(() => {
    const v = videoRef.current
    if (v) (v.paused ? v.play() : v.pause())?.catch?.(() => {})
  }, [videoRef])
  const ponerVelocidad = (r: number) => {
    const v = videoRef.current
    if (!v) return
    try {
      v.playbackRate = r
    } catch {
      v.playbackRate = 0.0625 // el mínimo que aceptan algunos navegadores
    }
    setVelocidad(r)
  }

  // Teclado: espacio pausa; flechas saltan 5 segundos (con Mayúscula, 1 minuto).
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (escribiendo() || hayVentana() || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === ' ') {
        e.preventDefault()
        ;(document.activeElement as HTMLElement | null)?.blur?.()
        alternar()
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        saltar((e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 60 : 5))
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [alternar, saltar])

  return (
    <div className="mb-4 overflow-hidden rounded-xl bg-slate-900 text-white shadow-lg">
      <video
        ref={videoRef}
        src={url}
        className="max-h-[55vh] w-full bg-black"
        onTimeUpdate={(e) => setActual(e.currentTarget.currentTime)}
        onPlay={() => setPausado(false)}
        onPause={() => setPausado(true)}
        onClick={alternar}
        playsInline
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <button
          type="button"
          onClick={alternar}
          className={`flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${pausado ? 'bg-emerald-500 hover:bg-emerald-400' : 'bg-amber-400 text-slate-900 hover:bg-amber-300'}`}
        >
          {pausado ? <Play size={17} /> : <Pause size={17} />} {pausado ? 'Seguir' : 'Pausar'}
        </button>
        <span className="font-mono text-2xl font-bold tabular-nums">{formatoSegundos(actual)}</span>
        <div className="flex rounded-lg bg-slate-800 p-0.5 text-sm" title="Tiempo del partido que estás mirando (queda guardado en cada clip)">
          {(['1T', '2T'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onTiempo(t)}
              className={`rounded-md px-3 py-1 font-medium ${t === tiempo ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'}`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          {SALTOS.map(([d, t]) => (
            <button key={d} type="button" onClick={() => saltar(d)} className="rounded-md border border-slate-600 px-2 py-1 text-xs font-medium tabular-nums text-slate-200 hover:bg-slate-700">
              {t}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <span className="mr-1 text-xs text-slate-400">Velocidad</span>
          {VELOCIDADES.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => ponerVelocidad(v)}
              className={`rounded-md px-2 py-1 text-xs font-semibold tabular-nums ${velocidad === v ? 'bg-sky-400 text-slate-900' : 'border border-slate-600 text-slate-200 hover:bg-slate-700'}`}
            >
              {textoVelocidad(v)}
            </button>
          ))}
        </div>
        <button type="button" onClick={onCerrar} className="ml-auto text-xs text-slate-400 hover:text-white" title={nombre}>
          Cerrar video
        </button>
      </div>
      <p className="px-4 pb-3 text-xs text-slate-400">
        Barra espaciadora: pausar o seguir. Flechas ← →: 5″ (con Mayúscula, 1'). Las teclas de cada botón etiquetan.
      </p>
    </div>
  )
}

// ---------------- Botonera ----------------

function Botonera({
  analisis,
  botoneras,
  momento,
}: {
  analisis: Analisis
  botoneras: { id: Id; nombre: string; botones: BotonEt[] }[]
  momento: () => { t: number; tiempo: Tiempo | null } | null
}) {
  const [activa, setActiva] = useState(0)
  const [aviso, setAviso] = useState<{ texto: string; clip?: Clip; error?: boolean } | null>(null)
  const accion = useAccion()
  const cuenta = (nombre: string) => analisis.clips.filter((c) => c.nombre.toLowerCase() === nombre.toLowerCase()).length
  const bot = botoneras[Math.min(activa, botoneras.length - 1)]

  const tocar = useCallback(
    async (b: BotonEt) => {
      const m = momento()
      if (!m) {
        setAviso({ texto: 'Abrí el video o arrancá el cronómetro para etiquetar.', error: true })
        return
      }
      const clip = clipDeToque(b, m.t, m.tiempo)
      if (await accion.ejecutar(() => agregarClip(analisis.id, clip).then(() => true))) {
        setAviso({ texto: `${b.nombre} · ${formatoSegundos(clip.inicio)} a ${formatoSegundos(clip.fin)}`, clip })
      }
    },
    [analisis.id, momento, accion],
  )

  // Teclas de los botones (de todas las botoneras del análisis).
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (escribiendo() || hayVentana() || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return
      const b = botoneras.flatMap((x) => x.botones).find((x) => x.tecla === e.key.toLowerCase())
      if (b) {
        e.preventDefault()
        tocar(b)
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [botoneras, tocar])

  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 4000)
    return () => clearTimeout(t)
  }, [aviso])

  if (!botoneras.length)
    return (
      <Tarjeta className="mb-4 p-4 text-sm text-slate-500">
        Las botoneras de este análisis se borraron. Elegí otra en <Link to="/etiquetado" className="underline">Etiquetado</Link>.
      </Tarjeta>
    )

  return (
    <Tarjeta className="mb-4 p-3">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {botoneras.length > 1 &&
          botoneras.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setActiva(i)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${i === activa ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              {b.nombre}
            </button>
          ))}
        {botoneras.length === 1 && <span className="px-1 text-sm font-semibold text-slate-800">{bot.nombre}</span>}
        <span className="ml-auto min-h-8 text-sm" aria-live="polite">
          {aviso && (
            <span className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 ${aviso.error ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
              {!aviso.error && <Check size={15} />}
              {aviso.texto}
              {aviso.clip && (
                <button
                  type="button"
                  className="ml-1 inline-flex items-center gap-1 text-xs font-medium underline"
                  onClick={() => {
                    accion.ejecutar(() => eliminarClip(analisis.id, aviso.clip!.id))
                    setAviso(null)
                  }}
                >
                  <Undo2 size={12} /> Deshacer
                </button>
              )}
            </span>
          )}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {bot.botones.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={(e) => {
              e.currentTarget.blur()
              tocar(b)
            }}
            className="relative flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl px-2 py-3 text-center text-sm font-semibold leading-tight text-white shadow-sm transition hover:brightness-110 active:scale-[.97]"
            style={{ background: b.color }}
          >
            {b.nombre}
            <span className="text-[11px] font-normal opacity-80">
              −{b.antes}″ / +{b.despues}″
            </span>
            {b.tecla && (
              <span className="absolute top-1.5 left-2 rounded bg-black/25 px-1.5 text-[11px] font-bold uppercase">{b.tecla}</span>
            )}
            {cuenta(b.nombre) > 0 && <span className="absolute top-1.5 right-2 text-xs font-bold tabular-nums">{cuenta(b.nombre)}</span>}
          </button>
        ))}
      </div>
      {accion.error && <p className="mt-2 text-sm text-red-700">{accion.error}</p>}
    </Tarjeta>
  )
}

// ---------------- Post producción ----------------

function PostProduccion({
  analisis,
  botones,
  videoRef,
}: {
  analisis: Analisis
  botones: BotonEt[]
  videoRef: React.RefObject<HTMLVideoElement | null> | null
}) {
  const grupos = useMemo(() => agrupar(analisis.clips, botones.map((b) => b.nombre)), [analisis.clips, botones])
  const [elegidoId, setElegidoId] = useState<Id | null>(null)
  const [lista, setLista] = useState<{ clips: Clip[]; i: number } | null>(null)
  const [renombrando, setRenombrando] = useState<string | null>(null)
  const accion = useAccion()
  const elegido = analisis.clips.find((c) => c.id === elegidoId) ?? null
  const duracion = Math.max(60, videoRef?.current?.duration || 0, ...analisis.clips.map((c) => c.fin))

  // Reproducir una lista de clips seguidos (cuando llega al final de uno pasa al siguiente).
  useEffect(() => {
    const v = videoRef?.current
    if (!v || !lista) return
    const c = lista.clips[lista.i]
    if (!c) return
    setElegidoId(c.id)
    v.currentTime = c.inicio
    v.play().catch(() => {})
    const f = () => {
      if (v.currentTime >= c.fin) {
        if (lista.i + 1 < lista.clips.length) setLista({ ...lista, i: lista.i + 1 })
        else {
          v.pause()
          setLista(null)
        }
      }
    }
    v.addEventListener('timeupdate', f)
    return () => v.removeEventListener('timeupdate', f)
  }, [lista, videoRef])

  const ver = (clips: Clip[]) => setLista({ clips, i: 0 })
  const sinVideo = !videoRef

  if (!analisis.clips.length)
    return (
      <Tarjeta>
        <Vacio titulo="Todavía no hay clips" texto="Cada vez que toques un botón se guarda un clip. Acá los vas a ver agrupados por etiqueta." />
      </Tarjeta>
    )

  return (
    <Tarjeta>
      <TituloSeccion>Post producción</TituloSeccion>
      <p className="px-5 pt-3 text-xs text-slate-500">
        Las etiquetas iguales quedan juntas en una fila. Tocá un clip en la línea de tiempo para verlo y corregirlo.
        {sinVideo && ' Para mirar los clips, abrí el video arriba.'}
      </p>

      <div className="space-y-1.5 px-5 py-4">
        {/* Regla de minutos */}
        <div className="ml-[13rem] flex justify-between text-[10px] tabular-nums text-slate-400">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <span key={f}>{formatoSegundos(duracion * f)}</span>
          ))}
        </div>
        {grupos.map((g) => (
          <div key={g.nombre} className="flex items-center gap-3">
            <div className="flex w-[12.25rem] shrink-0 items-center gap-1.5">
              <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: g.color }} />
              {renombrando === g.nombre ? (
                <Entrada
                  autoFocus
                  defaultValue={g.nombre}
                  className="h-7 py-0 text-sm"
                  onBlur={(e) => {
                    const n = e.target.value
                    setRenombrando(null)
                    if (n.trim() && n !== g.nombre) accion.ejecutar(() => renombrarEtiqueta(analisis.id, g.nombre, n))
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                />
              ) : (
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800" title={g.nombre}>
                  {g.nombre}
                </span>
              )}
              <span className="text-xs tabular-nums text-slate-500">{g.clips.length}</span>
            </div>
            <div className="relative h-7 flex-1 rounded bg-slate-100">
              {g.clips.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={`${formatoSegundos(c.inicio)} a ${formatoSegundos(c.fin)}${c.nota ? ' · ' + c.nota : ''}`}
                  onClick={() => {
                    setElegidoId(c.id)
                    if (!sinVideo) ver([c])
                  }}
                  className={`absolute inset-y-0.5 rounded-sm opacity-80 hover:opacity-100 ${c.id === elegidoId ? 'ring-2 ring-slate-900 opacity-100' : ''}`}
                  style={{ left: `${(c.inicio / duracion) * 100}%`, width: `max(4px, ${((c.fin - c.inicio) / duracion) * 100}%)`, background: g.color }}
                />
              ))}
            </div>
            <div className="flex shrink-0 items-center">
              <BotonIcono titulo="Ver todos seguidos" onClick={() => ver(g.clips)} disabled={sinVideo}>
                <Play size={14} />
              </BotonIcono>
              <BotonIcono titulo="Cambiar el nombre de esta etiqueta" onClick={() => setRenombrando(g.nombre)}>
                <Pencil size={14} />
              </BotonIcono>
              <BotonIcono
                titulo={g.superpuestos ? `Unir los ${g.superpuestos + 1} clips que se pisan` : 'No hay clips que se pisen'}
                onClick={() => accion.ejecutar(() => unirSuperpuestos(analisis.id, g.nombre))}
                disabled={!g.superpuestos}
              >
                <Merge size={14} />
              </BotonIcono>
            </div>
          </div>
        ))}
        {lista && (
          <p className="pt-1 text-xs text-slate-500">
            Viendo {lista.i + 1} de {lista.clips.length} ·{' '}
            <button type="button" className="underline" onClick={() => setLista(null)}>
              parar
            </button>
          </p>
        )}
        {accion.error && <p className="text-sm text-red-700">{accion.error}</p>}
      </div>

      <div className="overflow-x-auto border-t border-slate-100 px-5 py-3">
        <table className="text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="pr-6 font-medium">Etiqueta</th>
              <th className="pr-6 text-right font-medium">Veces</th>
              <th className="pr-6 text-right font-medium">1T</th>
              <th className="pr-6 text-right font-medium">2T</th>
              <th className="text-right font-medium">Tiempo total</th>
            </tr>
          </thead>
          <tbody>
            {grupos.map((g) => (
              <tr key={g.nombre}>
                <td className="py-0.5 pr-6">
                  <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: g.color }} />
                  {g.nombre}
                </td>
                <td className="pr-6 text-right font-semibold tabular-nums">{g.clips.length}</td>
                <td className="pr-6 text-right tabular-nums">{g.clips.filter((c) => c.tiempo === '1T').length}</td>
                <td className="pr-6 text-right tabular-nums">{g.clips.filter((c) => c.tiempo === '2T').length}</td>
                <td className="text-right tabular-nums">{formatoSegundos(g.duracion)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {elegido && (
        <EditorClip
          key={elegido.id}
          analisis={analisis}
          clip={elegido}
          etiquetas={[...new Set([...grupos.map((g) => g.nombre), ...botones.map((b) => b.nombre)])]}
          colorDe={(n) => grupos.find((g) => g.nombre === n)?.color ?? botones.find((b) => b.nombre === n)?.color ?? elegido.color}
          videoRef={videoRef}
          onVer={() => ver([elegido])}
          onMover={(d) => {
            const todos = grupos.flatMap((g) => g.clips).sort((x, y) => x.inicio - y.inicio)
            const i = todos.findIndex((c) => c.id === elegido.id)
            const otro = todos[i + d]
            if (otro) {
              setElegidoId(otro.id)
              if (!sinVideo) ver([otro])
            }
          }}
          onBorrado={() => setElegidoId(null)}
        />
      )}
    </Tarjeta>
  )
}

function EditorClip({
  analisis,
  clip,
  etiquetas,
  colorDe,
  videoRef,
  onVer,
  onMover,
  onBorrado,
}: {
  analisis: Analisis
  clip: Clip
  etiquetas: string[]
  colorDe: (nombre: string) => string
  videoRef: React.RefObject<HTMLVideoElement | null> | null
  onVer: () => void
  onMover: (d: number) => void
  onBorrado: () => void
}) {
  const accion = useAccion()
  const cambiar = (c: Partial<Clip>) => accion.ejecutar(() => actualizarClip(analisis.id, clip.id, c))
  const aca = () => videoRef?.current?.currentTime ?? null

  const ajuste = (campo: 'inicio' | 'fin') => (
    <div className="flex items-center gap-1">
      <span className="w-12 text-xs font-medium text-slate-600">{campo === 'inicio' ? 'Inicio' : 'Final'}</span>
      {[-5, -1].map((d) => (
        <Boton key={d} chico onClick={() => cambiar({ [campo]: clip[campo] + d })}>
          {d}″
        </Boton>
      ))}
      <span className="w-16 text-center font-mono text-sm font-semibold tabular-nums">{formatoSegundos(clip[campo])}</span>
      {[1, 5].map((d) => (
        <Boton key={d} chico onClick={() => cambiar({ [campo]: clip[campo] + d })}>
          +{d}″
        </Boton>
      ))}
      {videoRef && (
        <Boton chico onClick={() => aca() !== null && cambiar({ [campo]: aca()! })} title="Usar el momento actual del video">
          Acá
        </Boton>
      )}
    </div>
  )

  return (
    <div className="space-y-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="h-3 w-3 rounded-sm" style={{ background: clip.color }} />
        <Selector
          value={clip.nombre}
          onChange={(e) => cambiar({ nombre: e.target.value, color: colorDe(e.target.value) })}
          className="w-56"
          title="Cambiar la etiqueta de este clip"
        >
          {etiquetas.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Selector>
        <span className="text-xs text-slate-500">
          Tocado en {formatoSegundos(clip.t)}
          {clip.tiempo ? ` (${clip.tiempo})` : ''} · dura {Math.round(clip.fin - clip.inicio)}″
        </span>
        <div className="ml-auto flex items-center gap-1">
          <BotonIcono titulo="Clip anterior" onClick={() => onMover(-1)}>
            <SkipBack size={15} />
          </BotonIcono>
          <Boton chico onClick={onVer} disabled={!videoRef}>
            <Play size={14} /> Ver
          </Boton>
          <BotonIcono titulo="Clip siguiente" onClick={() => onMover(1)}>
            <SkipForward size={15} />
          </BotonIcono>
          <BotonIcono
            titulo="Borrar clip"
            onClick={async () => {
              if (await accion.ejecutar(() => eliminarClip(analisis.id, clip.id).then(() => true))) onBorrado()
            }}
          >
            <Trash2 size={15} />
          </BotonIcono>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-2">
        {ajuste('inicio')}
        {ajuste('fin')}
      </div>
      <Entrada
        defaultValue={clip.nota ?? ''}
        placeholder="Nota (ej.: buena presión del 8, mirar el perfil del lateral)"
        onBlur={(e) => e.target.value !== (clip.nota ?? '') && cambiar({ nota: e.target.value.trim() || null })}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      {accion.error && <p className="text-sm text-red-700">{accion.error}</p>}
    </div>
  )
}
