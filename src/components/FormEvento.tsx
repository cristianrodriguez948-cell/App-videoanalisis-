import { useEffect, useMemo, useRef, useState } from 'react'
import {
  NOMBRE_HABIL,
  NOMBRE_PELOTA_PARADA,
  NOMBRE_PIERNA,
  NOMBRE_RESULTADO_PP,
  NOMBRE_RESULTADO_REMATE,
  NOMBRE_TIPO_EVENTO,
  agregarEvento,
  actualizarEvento,
  habilidadSegunPie,
  jugadoresParaPartido,
  origenesDe,
  type DatosEvento,
  type Evento,
  type JugadorPartido,
  type Partido,
  type Pierna,
  type Punto,
  type TipoEvento,
  type Tiempo,
  type TipoTramo,
  type Tramo,
} from '../data/partidos'
import * as repo from '../data/repo'
import type { Id } from '../data/tipos'
import { useAccion, useDatos } from '../lib/datos'
import { zonaDe } from '../lib/zonas'
import { Cancha, type Linea, type Marca } from './Cancha'
import { Boton, Campo, Entrada, ModalFormulario, Opciones, Selector } from './ui'

export interface NuevoEvento {
  tipo: TipoEvento
  gol?: boolean
  /** Equipo ya elegido desde la botonera. */
  equipo_id?: Id
  patron_id?: Id
  /** Minuto y tiempo del cronómetro en vivo, si está andando. */
  minuto?: number
  tiempo?: Tiempo
}

export const ESTILO_TRAMO: Record<TipoTramo, { color: string; estilo: 'punteada' | 'llena'; texto: string }> = {
  pase: { color: '#ffffff', estilo: 'punteada', texto: 'Pase' },
  conduccion: { color: '#ffffff', estilo: 'llena', texto: 'Conducción' },
  remate: { color: '#ef4444', estilo: 'llena', texto: 'Remate' },
}

/** Líneas y jugadores de una jugada, para dibujar en la cancha. */
export function dibujoJugada(jugada: Tramo[], numero: (id: Id | null) => number | null, colorJugador: string) {
  const lineas: Linea[] = jugada.map((t) => ({ desde: t.desde, hasta: t.hasta, color: ESTILO_TRAMO[t.tipo].color, estilo: ESTILO_TRAMO[t.tipo].estilo }))
  const marcas: Marca[] = jugada.map((t) => ({
    punto: t.desde,
    color: colorJugador,
    texto: t.jugador_id ? String(numero(t.jugador_id) ?? '•') : '',
    radio: 2,
  }))
  return { lineas, marcas }
}

export function opcionJugador(j: JugadorPartido) {
  return (
    <option key={j.jugador_id} value={j.jugador_id}>
      {j.numero !== null ? `${j.numero} · ` : ''}
      {j.apellido}, {j.nombre}
    </option>
  )
}

type Datos = Record<string, unknown>

export function FormEvento({ p, nuevo, evento, onCerrar }: { p: Partido; nuevo?: NuevoEvento; evento?: Evento; onCerrar: () => void }) {
  const tipo = evento?.tipo ?? nuevo!.tipo
  const ultimo = p.eventos[p.eventos.length - 1]
  const [d, setD] = useState<Datos>(() =>
    evento
      ? { jugada: [], pierna: null, habil: null, ubicacion: null, ...evento, origen_ids: origenesDe(evento), minuto: evento.minuto ?? '' }
      : {
          tipo,
          equipo_id: nuevo?.equipo_id ?? p.equipo_local_id,
          tiempo: nuevo?.tiempo ?? ultimo?.tiempo ?? '1T',
          // En vivo: el minuto del reloj. Si no, se propone el del último evento. Escribir encima lo reemplaza.
          minuto: nuevo?.minuto ?? ultimo?.minuto ?? '',
          patron_id: nuevo?.patron_id ?? null,
          nota: '',
          jugador_id: '',
          resultado: tipo === 'remate' ? (nuevo?.gol ? 'gol' : '') : 'nada',
          subtipo: 'corner',
          color: 'amarilla',
          origen_ids: [],
          asistencia_id: '',
          entra_id: '',
          ubicacion: null,
          jugada: [],
          pierna: null,
          habil: null,
        },
  )
  const cambiar = (c: Datos) => setD((x) => ({ ...x, ...c }))
  const equipoId = d.equipo_id as Id
  const rivalId = equipoId === p.equipo_local_id ? p.equipo_visitante_id : p.equipo_local_id
  // En un gol en contra, el jugador es del equipo rival.
  const equipoJugadores = tipo === 'gol_en_contra' ? rivalId : equipoId
  const { datos: jugadores } = useDatos(() => jugadoresParaPartido(p.id, equipoJugadores), [p.id, equipoJugadores])
  const { datos: origenes } = useDatos(repo.listarOrigenes, [])
  const { ejecutar, ocupado, error } = useAccion()
  const esGol = tipo === 'remate' && d.resultado === 'gol'
  const origenIds = (d.origen_ids as Id[]) ?? []
  const color = (equipoId === p.equipo_local_id ? p.local_color : p.visitante_color) ?? '#17633b'

  // ---- Minuto con el teclado: escribir números en cualquier momento va al minuto ----
  const minutoRef = useRef<HTMLInputElement>(null)
  const desdeTeclado = useRef(false)
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const el = document.activeElement
      if (!/^\d$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return
      if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return
      e.preventDefault()
      // El primer número reemplaza el minuto propuesto; los siguientes se escriben en el campo.
      setD((x) => ({ ...x, minuto: e.key }))
      desdeTeclado.current = true
      minutoRef.current?.focus()
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])

  // Los que están en la alineación aparecen primero.
  const alineados = useMemo(() => {
    const al = p.alineaciones[equipoJugadores]
    return new Set([...(al?.titulares ?? []), ...(al?.suplentes ?? [])].filter(Boolean) as Id[])
  }, [p.alineaciones, equipoJugadores])
  const lista = jugadores ?? []
  const enCancha = lista.filter((j) => alineados.has(j.jugador_id))
  const resto = lista.filter((j) => !alineados.has(j.jugador_id))
  const opcionesJugadores =
    enCancha.length > 0 ? (
      <>
        <optgroup label="En la alineación">{enCancha.map(opcionJugador)}</optgroup>
        {resto.length > 0 && <optgroup label="Resto de la plantilla">{resto.map(opcionJugador)}</optgroup>}
      </>
    ) : (
      lista.map(opcionJugador)
    )
  const pieDe = (id: unknown) => lista.find((j) => j.jugador_id === id)?.pie ?? null

  const selectorJugador = (campo: string, vacio: string) => (id: string) => (
    <Selector
      id={id}
      value={(d[campo] as string) ?? ''}
      onChange={(e) => {
        const c: Datos = { [campo]: e.target.value }
        // Si se sabe el pie del jugador, hábil/inhábil se completa solo.
        if (campo === 'jugador_id') {
          const h = habilidadSegunPie(pieDe(e.target.value), d.pierna as Pierna | null)
          if (h) c.habil = h
        }
        cambiar(c)
      }}
    >
      <option value="">{vacio}</option>
      {opcionesJugadores}
    </Selector>
  )

  async function guardar() {
    const datos = { ...d, minuto: d.minuto === '' ? null : d.minuto } as unknown as DatosEvento
    delete (datos as { id?: string }).id
    // La línea roja sin jugador es del que remató.
    if (datos.tipo === 'remate') {
      datos.jugada = datos.jugada.map((t) => (t.tipo === 'remate' && !t.jugador_id ? { ...t, jugador_id: datos.jugador_id } : t))
    }
    const r = await ejecutar(() => (evento ? actualizarEvento(p.id, evento.id, datos) : agregarEvento(p.id, datos)).then(() => true))
    if (r) onCerrar()
  }

  const patron = tipo === 'patron' ? p.patrones.find((x) => x.id === d.patron_id) : undefined
  const titulo = patron ? patron.nombre : esGol && !evento ? 'Gol' : NOMBRE_TIPO_EVENTO[tipo]
  const etiquetaJugador: Record<TipoEvento, string> = {
    remate: esGol ? 'Autor del gol' : 'Quién remató',
    gol_en_contra: 'Jugador rival que la metió en contra',
    situacion_clara: 'Jugador (opcional)',
    pelota_parada: 'Quién la ejecutó (opcional)',
    tarjeta: 'Jugador',
    cambio: 'Sale',
    patron: 'Jugador (opcional)',
  }
  const zonaPP = zonaDe(d.ubicacion as Punto | null)

  return (
    <ModalFormulario
      titulo={evento ? `Editar: ${titulo.toLowerCase()}` : titulo}
      abierto
      onCerrar={onCerrar}
      onGuardar={guardar}
      ocupado={ocupado}
      error={error}
      ancho="lg"
    >
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-600">{tipo === 'gol_en_contra' ? 'Equipo beneficiado' : 'Equipo'}</span>
          <Opciones
            valor={equipoId}
            onCambio={(v) => cambiar({ equipo_id: v, jugador_id: '', asistencia_id: '', entra_id: '', jugada: [] })}
            opciones={[
              { valor: p.equipo_local_id, texto: p.local_nombre },
              { valor: p.equipo_visitante_id, texto: p.visitante_nombre },
            ]}
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-600">Tiempo</span>
          <Opciones
            valor={d.tiempo as string}
            onCambio={(v) => cambiar({ tiempo: v })}
            opciones={[
              { valor: '1T', texto: '1T' },
              { valor: '2T', texto: '2T' },
            ]}
          />
        </div>
        <Campo etiqueta="Minuto">
          {(id) => (
            <Entrada
              id={id}
              ref={minutoRef}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Ej: 23"
              value={String(d.minuto ?? '')}
              onChange={(e) => cambiar({ minuto: e.target.value.replace(/\D/g, '').slice(0, 3) })}
              onFocus={(e) => {
                if (desdeTeclado.current) {
                  desdeTeclado.current = false
                  const el = e.target
                  setTimeout(() => el.setSelectionRange(el.value.length, el.value.length))
                } else e.target.select()
              }}
              className="w-24 text-center text-lg font-semibold tabular-nums"
              autoFocus
            />
          )}
        </Campo>
      </div>

      {tipo === 'remate' && (
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-600">Resultado</span>
          <Opciones
            valor={d.resultado as string}
            onCambio={(v) => cambiar({ resultado: v })}
            opciones={(['gol', 'atajada', 'desviada', 'afuera'] as const).map((r) => ({ valor: r, texto: NOMBRE_RESULTADO_REMATE[r] }))}
          />
          {esGol && (
            <span className="text-xs text-cancha-700">
              {p.marcador_auto ? '⚽ Suma un gol en el marcador.' : '⚽ Cuenta como gol (este partido tiene el resultado cargado a mano).'}
            </span>
          )}
        </div>
      )}
      {tipo === 'pelota_parada' && (
        <div className="flex flex-wrap gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Tipo</span>
            <Opciones
              valor={d.subtipo as string}
              onCambio={(v) =>
                // El saque de arco sale del área chica propia: se marca solo si todavía no se marcó el lugar.
                cambiar(v === 'saque_arco' && !d.ubicacion ? { subtipo: v, ubicacion: { x: 4, y: 50 } } : { subtipo: v })
              }
              opciones={Object.entries(NOMBRE_PELOTA_PARADA).map(([valor, texto]) => ({ valor, texto }))}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">¿Cómo terminó?</span>
            <Opciones
              valor={d.resultado as string}
              onCambio={(v) => cambiar({ resultado: v })}
              opciones={Object.entries(NOMBRE_RESULTADO_PP).map(([valor, texto]) => ({ valor, texto }))}
            />
          </div>
        </div>
      )}
      {tipo === 'tarjeta' && (
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-600">Color</span>
          <Opciones
            valor={d.color as string}
            onCambio={(v) => cambiar({ color: v })}
            opciones={[
              { valor: 'amarilla', texto: '🟨 Amarilla' },
              { valor: 'roja', texto: '🟥 Roja' },
            ]}
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo etiqueta={etiquetaJugador[tipo]}>{selectorJugador('jugador_id', tipo === 'tarjeta' || tipo === 'cambio' ? 'Elegir…' : 'Sin indicar')}</Campo>
        {tipo === 'cambio' && <Campo etiqueta="Entra">{selectorJugador('entra_id', 'Elegir…')}</Campo>}
        {esGol && <Campo etiqueta="Asistencia (opcional)">{selectorJugador('asistencia_id', 'Sin asistencia')}</Campo>}
      </div>

      {(tipo === 'remate' || tipo === 'gol_en_contra' || tipo === 'situacion_clara') && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-slate-600">Origen de la jugada (opcional, podés marcar varios)</span>
          <div className="flex flex-wrap gap-1.5">
            {origenes
              ?.filter((o) => o.activo || origenIds.includes(o.id))
              .map((o) => {
                const activo = origenIds.includes(o.id)
                return (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={activo}
                    onClick={() => cambiar({ origen_ids: activo ? origenIds.filter((x) => x !== o.id) : [...origenIds, o.id] })}
                    className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                      activo ? 'border-cancha-700 bg-cancha-700 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400'
                    }`}
                  >
                    {activo && '✓ '}
                    {o.nombre}
                  </button>
                )
              })}
          </div>
        </div>
      )}

      {tipo === 'remate' && (
        <div className="flex flex-wrap gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Con qué le pegó (opcional)</span>
            <Opciones
              valor={(d.pierna as string) ?? ''}
              onCambio={(v) => {
                const pierna = (v || null) as Pierna | null
                const h = habilidadSegunPie(pieDe(d.jugador_id), pierna)
                cambiar({ pierna, habil: pierna === 'derecha' || pierna === 'izquierda' ? h ?? d.habil : null })
              }}
              opciones={[
                { valor: '', texto: '—' },
                ...(['izquierda', 'derecha', 'cabeza', 'otra'] as const).map((v) => ({ valor: v, texto: NOMBRE_PIERNA[v] })),
              ]}
            />
          </div>
          {(d.pierna === 'derecha' || d.pierna === 'izquierda') && (
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-600">¿Pierna hábil?</span>
              <Opciones
                valor={(d.habil as string) ?? ''}
                onCambio={(v) => cambiar({ habil: v || null })}
                opciones={[
                  { valor: '', texto: '—' },
                  { valor: 'habil', texto: NOMBRE_HABIL.habil },
                  { valor: 'inhabil', texto: NOMBRE_HABIL.inhabil },
                ]}
              />
            </div>
          )}
        </div>
      )}

      {!lista.length && jugadores && (
        <p className="text-xs text-amber-700">Este equipo no tiene plantilla cargada para la temporada. Podés cargarla desde la página del equipo.</p>
      )}

      {tipo === 'remate' && (
        <DibujoJugada
          jugada={d.jugada as Tramo[]}
          ubicacion={d.ubicacion as Punto | null}
          onCambio={(jugada, ubicacion) => cambiar({ jugada, ubicacion })}
          jugadores={lista}
          opcionesJugadores={opcionesJugadores}
          rematador={(d.jugador_id as Id) || null}
          color={color}
          nombreEquipo={equipoId === p.equipo_local_id ? p.local_nombre : p.visitante_nombre}
        />
      )}

      {tipo === 'patron' && (
        <Campo etiqueta="Nota (opcional)">
          {(id) => <Entrada id={id} value={(d.nota as string) ?? ''} onChange={(e) => cambiar({ nota: e.target.value })} placeholder="Ej.: siempre por la banda izquierda" />}
        </Campo>
      )}

      {(tipo === 'pelota_parada' || tipo === 'patron') && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600">Tocá la cancha donde ocurre (opcional)</span>
            {zonaPP && (
              <span className="flex items-center gap-2">
                <b className="rounded bg-slate-800 px-2 py-0.5 text-white">Zona {zonaPP}</b>
                <button type="button" className="text-slate-500 hover:underline" onClick={() => cambiar({ ubicacion: null })}>
                  Borrar
                </button>
              </span>
            )}
          </div>
          <Cancha
            zonas={{ numeros: true, resaltar: zonaPP }}
            onElegir={(pt) => cambiar({ ubicacion: pt })}
            marcas={d.ubicacion ? [{ punto: d.ubicacion as Punto, color: '#facc15' }] : []}
          />
          <p className="text-xs text-slate-500">
            {equipoId === p.equipo_local_id ? p.local_nombre : p.visitante_nombre} ataca hacia la derecha →
          </p>
        </div>
      )}
    </ModalFormulario>
  )
}

/** Dibujar la jugada: cada toque en la cancha agrega un pase, una conducción o el remate. */
function DibujoJugada({
  jugada,
  ubicacion,
  onCambio,
  jugadores,
  opcionesJugadores,
  rematador,
  color,
  nombreEquipo,
}: {
  jugada: Tramo[]
  ubicacion: Punto | null
  onCambio: (jugada: Tramo[], ubicacion: Punto | null) => void
  jugadores: JugadorPartido[]
  opcionesJugadores: React.ReactNode
  rematador: Id | null
  color: string
  nombreEquipo: string
}) {
  const [herramienta, setHerramienta] = useState<TipoTramo>(jugada.length ? 'pase' : 'remate')
  // Punto de partida antes del primer tramo (o lugar del remate si solo se marca eso).
  const [inicio, setInicio] = useState<Punto | null>(jugada.length ? null : ubicacion)
  const ultimo = jugada.length ? jugada[jugada.length - 1].hasta : inicio
  const remate = jugada.find((t) => t.tipo === 'remate')
  const zona = zonaDe(ubicacion)
  const numero = (id: Id | null) => jugadores.find((j) => j.jugador_id === id)?.numero ?? null

  // Desde dónde remató: inicio de la línea roja; si no hay, el último punto marcado.
  const ubicacionDe = (js: Tramo[], ini: Punto | null) => js.find((t) => t.tipo === 'remate')?.desde ?? (js.length ? js[js.length - 1].hasta : ini)

  function tocar(pt: Punto) {
    if (!ultimo) {
      setInicio(pt)
      onCambio(jugada, ubicacionDe(jugada, pt))
      return
    }
    const nueva = [...jugada, { tipo: herramienta, desde: ultimo, hasta: pt, jugador_id: herramienta === 'remate' ? rematador : null }]
    onCambio(nueva, ubicacionDe(nueva, inicio))
    if (herramienta === 'remate') setHerramienta('pase')
  }
  function quitarUltimo() {
    if (jugada.length) {
      const nueva = jugada.slice(0, -1)
      onCambio(nueva, ubicacionDe(nueva, nueva.length ? null : jugada[0].desde))
      if (!nueva.length) setInicio(jugada[0].desde)
    } else {
      setInicio(null)
      onCambio([], null)
    }
  }
  function cambiarJugador(i: number, id: string) {
    onCambio(
      jugada.map((t, k) => (k === i ? { ...t, jugador_id: id || null } : t)),
      ubicacion,
    )
  }

  const { lineas, marcas } = dibujoJugada(jugada, numero, color)
  if (!jugada.length && inicio) marcas.push({ punto: inicio, color: '#facc15', radio: 1.6 })

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600">Jugada (opcional)</span>
        {zona && <b className="rounded bg-slate-800 px-2 py-0.5 text-xs text-white">Remató desde la zona {zona}</b>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Opciones
          chico
          valor={herramienta}
          onCambio={setHerramienta}
          opciones={[
            { valor: 'pase', texto: <span className="flex items-center gap-1.5"><LineaMuestra tipo="pase" /> Pase</span> },
            { valor: 'conduccion', texto: <span className="flex items-center gap-1.5"><LineaMuestra tipo="conduccion" /> Conducción</span> },
            { valor: 'remate', texto: <span className="flex items-center gap-1.5"><LineaMuestra tipo="remate" /> Remate</span> },
          ]}
        />
        <span className="ml-auto flex gap-1">
          <Boton chico onClick={quitarUltimo} disabled={!ultimo}>
            Borrar último
          </Boton>
          <Boton
            chico
            variante="fantasma"
            onClick={() => {
              setInicio(null)
              onCambio([], null)
            }}
            disabled={!ultimo}
          >
            Borrar todo
          </Boton>
        </span>
      </div>
      <p className="text-xs text-slate-500">
        {!ultimo
          ? 'Tocá la cancha donde empieza la jugada (si solo querés marcar el remate, tocá desde dónde remató).'
          : `Cada toque agrega un tramo de ${ESTILO_TRAMO[herramienta].texto.toLowerCase()} desde el último punto.${remate ? '' : ' Terminá con «Remate» hacia donde fue la pelota.'}`}
      </p>
      <Cancha onElegir={tocar} zonas={{ numeros: true, resaltar: zona }} lineas={lineas} marcas={marcas} />
      <p className="text-xs text-slate-500">{nombreEquipo} ataca hacia la derecha →</p>
      {jugada.length > 0 && (
        <ol className="space-y-1.5">
          {jugada.map((t, i) => (
            <li key={i} className="flex items-center gap-2 text-sm">
              <span className="w-5 text-right text-xs text-slate-400">{i + 1}.</span>
              <span className="flex w-32 items-center gap-1.5 text-slate-700">
                <LineaMuestra tipo={t.tipo} /> {ESTILO_TRAMO[t.tipo].texto}
              </span>
              <Selector value={t.jugador_id ?? ''} onChange={(e) => cambiarJugador(i, e.target.value)} className="py-1">
                <option value="">{t.tipo === 'remate' ? 'El que remató' : 'Jugador (opcional)'}</option>
                {opcionesJugadores}
              </Selector>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function LineaMuestra({ tipo }: { tipo: TipoTramo }) {
  const e = ESTILO_TRAMO[tipo]
  return (
    <svg width="22" height="8" viewBox="0 0 22 8" className="shrink-0">
      <rect width="22" height="8" rx="2" fill="#1f7a49" />
      <line x1="3" y1="4" x2="17" y2="4" stroke={e.color} strokeWidth="1.6" strokeDasharray={e.estilo === 'punteada' ? '2.5 2' : undefined} />
      <path d="M16 1.5 L20 4 L16 6.5 z" fill={e.color} />
    </svg>
  )
}
