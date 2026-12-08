import { Clapperboard, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  Boton,
  BotonIcono,
  Campo,
  Confirmar,
  Encabezado,
  Entrada,
  ModalFormulario,
  Selector,
  Tarjeta,
  TituloSeccion,
  Vacio,
} from '../components/ui'
import {
  COLORES_BOTON,
  EJEMPLOS,
  actualizarBotonera,
  crearAnalisis,
  crearBotonera,
  eliminarBotonera,
  listarAnalisis,
  listarBotoneras,
  type Botonera,
  type DatosBoton,
} from '../data/etiquetado'
import { listarPartidos } from '../data/partidos'
import type { Id } from '../data/tipos'
import { useAccion, useDatos } from '../lib/datos'
import { formatoFecha } from '../lib/futbol'

export function Etiquetado() {
  const { datos: analisis } = useDatos(listarAnalisis, [])
  const { datos: botoneras } = useDatos(listarBotoneras, [])
  const { datos: partidos } = useDatos(() => listarPartidos(), [])
  const [nuevo, setNuevo] = useState(false)
  const [editando, setEditando] = useState<Botonera | 'nueva' | null>(null)
  const [borrando, setBorrando] = useState<Botonera | null>(null)
  const accion = useAccion()
  const nombrePartido = (id: Id | null) => {
    const p = partidos?.find((x) => x.id === id)
    return p ? `${p.local_nombre} - ${p.visitante_nombre}${p.fecha ? ` (${formatoFecha(p.fecha)})` : ''}` : null
  }

  return (
    <>
      <Encabezado
        titulo="Etiquetado"
        subtitulo="Mirá el partido y tocá los botones: cada toque guarda un clip. Después los revisás y corregís en la post producción."
        acciones={
          <Boton variante="primario" onClick={() => setNuevo(true)} disabled={!botoneras?.length}>
            <Plus size={16} /> Nuevo análisis
          </Boton>
        }
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <Tarjeta className="lg:col-span-3">
          <TituloSeccion>Análisis</TituloSeccion>
          {!analisis?.length ? (
            <Vacio
              titulo="Todavía no hay análisis"
              texto={botoneras?.length ? 'Tocá «Nuevo análisis» para empezar a etiquetar un partido.' : 'Primero armá una botonera (a la derecha).'}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {analisis.map((an) => (
                <li key={an.id}>
                  <Link to={`/etiquetado/${an.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <Clapperboard size={18} className="shrink-0 text-slate-400" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-slate-900">{an.nombre}</span>
                      <span className="block truncate text-xs text-slate-500">
                        {nombrePartido(an.partido_id) ?? 'Sin partido'} · {formatoFecha(an.creado_en.slice(0, 10))}
                      </span>
                    </span>
                    <span className="text-sm tabular-nums text-slate-600">{an.clips.length} clips</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta className="lg:col-span-2">
          <TituloSeccion
            acciones={
              <Boton chico onClick={() => setEditando('nueva')}>
                <Plus size={14} /> Nueva
              </Boton>
            }
          >
            Botoneras
          </TituloSeccion>
          {!botoneras?.length ? (
            <div className="space-y-3 px-5 py-4 text-sm text-slate-600">
              <p>Armá una botonera para cada cosa que quieras analizar (ataque, defensa, pelota parada, un jugador…).</p>
              <Boton
                onClick={() => accion.ejecutar(async () => {
                  for (const e of EJEMPLOS) await crearBotonera(e.nombre, e.botones)
                })}
                disabled={accion.ocupado}
              >
                Crear dos de ejemplo
              </Boton>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {botoneras.map((b) => (
                <li key={b.id} className="px-5 py-3">
                  <div className="mb-2 flex items-center gap-2">
                    <span className="flex-1 font-medium text-slate-900">{b.nombre}</span>
                    <BotonIcono titulo="Editar" onClick={() => setEditando(b)}>
                      <Pencil size={14} />
                    </BotonIcono>
                    <BotonIcono titulo="Borrar" onClick={() => setBorrando(b)}>
                      <Trash2 size={14} />
                    </BotonIcono>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {b.botones.map((x) => (
                      <span key={x.id} className="rounded-md px-2 py-0.5 text-xs font-medium text-white" style={{ background: x.color }}>
                        {x.nombre}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>

      {nuevo && botoneras && <FormAnalisis botoneras={botoneras} onCerrar={() => setNuevo(false)} />}
      {editando && <FormBotonera botonera={editando === 'nueva' ? null : editando} onCerrar={() => setEditando(null)} />}
      <Confirmar
        abierto={!!borrando}
        titulo="Borrar botonera"
        texto={
          <>
            ¿Borrar la botonera <b>{borrando?.nombre}</b>? Los clips ya etiquetados con ella no se pierden.
          </>
        }
        textoConfirmar="Borrar"
        onCerrar={() => setBorrando(null)}
        onConfirmar={async () => {
          await accion.ejecutar(() => eliminarBotonera(borrando!.id))
          setBorrando(null)
        }}
      />
    </>
  )
}

function FormAnalisis({ botoneras, onCerrar }: { botoneras: Botonera[]; onCerrar: () => void }) {
  const navigate = useNavigate()
  const { datos: partidos } = useDatos(() => listarPartidos(), [])
  const [nombre, setNombre] = useState('')
  const [partido, setPartido] = useState('')
  const [elegidas, setElegidas] = useState<Id[]>(botoneras.length === 1 ? [botoneras[0].id] : [])
  const { ejecutar, ocupado, error } = useAccion()
  const elegido = partidos?.find((p) => p.id === partido)
  return (
    <ModalFormulario
      titulo="Nuevo análisis"
      abierto
      onCerrar={onCerrar}
      ocupado={ocupado}
      error={error}
      textoGuardar="Empezar"
      onGuardar={async () => {
        const nom = nombre.trim() || (elegido ? `${elegido.local_nombre} - ${elegido.visitante_nombre}` : '')
        const id = await ejecutar(() => crearAnalisis({ nombre: nom, partido_id: partido || null, botonera_ids: elegidas }))
        if (id) navigate(`/etiquetado/${id}`)
      }}
    >
      <Campo etiqueta="Partido (opcional)">
        {(id) => (
          <Selector id={id} value={partido} onChange={(e) => setPartido(e.target.value)}>
            <option value="">Sin partido</option>
            {partidos?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fecha ? formatoFecha(p.fecha) + ' · ' : ''}
                {p.local_nombre} - {p.visitante_nombre}
              </option>
            ))}
          </Selector>
        )}
      </Campo>
      <Campo etiqueta="Nombre" ayuda={elegido ? 'Si lo dejás vacío se usa el nombre del partido.' : undefined}>
        {(id) => <Entrada id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Nacional - Peñarol, presión" />}
      </Campo>
      <div className="space-y-1.5">
        <div className="text-xs font-medium text-slate-600">Botoneras a usar</div>
        {botoneras.map((b) => (
          <label key={b.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="accent-cancha-700"
              checked={elegidas.includes(b.id)}
              onChange={(e) => setElegidas(e.target.checked ? [...elegidas, b.id] : elegidas.filter((x) => x !== b.id))}
            />
            {b.nombre} <span className="text-xs text-slate-400">({b.botones.length} botones)</span>
          </label>
        ))}
      </div>
    </ModalFormulario>
  )
}

function FormBotonera({ botonera, onCerrar }: { botonera: Botonera | null; onCerrar: () => void }) {
  const [nombre, setNombre] = useState(botonera?.nombre ?? '')
  const [botones, setBotones] = useState<DatosBoton[]>(
    botonera?.botones.map((b) => ({ ...b })) ?? [{ nombre: '', antes: 10, despues: 5, color: COLORES_BOTON[0], tecla: '' }],
  )
  const { ejecutar, ocupado, error } = useAccion()
  const cambiar = (i: number, c: Partial<DatosBoton>) => setBotones((bs) => bs.map((b, k) => (k === i ? { ...b, ...c } : b)))

  return (
    <ModalFormulario
      titulo={botonera ? 'Editar botonera' : 'Nueva botonera'}
      abierto
      ancho="lg"
      onCerrar={onCerrar}
      ocupado={ocupado}
      error={error}
      onGuardar={async () => {
        const ok = await ejecutar(() =>
          botonera ? actualizarBotonera(botonera.id, nombre, botones).then(() => true) : crearBotonera(nombre, botones).then(() => true),
        )
        if (ok) onCerrar()
      }}
    >
      <Campo etiqueta="Nombre de la botonera">
        {(id) => <Entrada id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Presión y salida" autoFocus />}
      </Campo>
      <div className="space-y-2">
        <div className="grid grid-cols-[1fr_5rem_5rem_4rem_2rem] items-end gap-2 text-xs font-medium text-slate-600">
          <span>Botón</span>
          <span title="Segundos para atrás desde que tocás">Seg. atrás</span>
          <span title="Segundos para adelante desde que tocás">Seg. adelante</span>
          <span>Tecla</span>
          <span />
        </div>
        {botones.map((b, i) => (
          <div key={i} className="space-y-1.5 rounded-lg border border-slate-100 p-2">
            <div className="grid grid-cols-[1fr_5rem_5rem_4rem_2rem] items-center gap-2">
              <Entrada value={b.nombre} onChange={(e) => cambiar(i, { nombre: e.target.value })} placeholder="Ej.: Presión alta" />
              <Entrada inputMode="numeric" value={String(b.antes ?? '')} onChange={(e) => cambiar(i, { antes: e.target.value.replace(/\D/g, '') })} />
              <Entrada inputMode="numeric" value={String(b.despues ?? '')} onChange={(e) => cambiar(i, { despues: e.target.value.replace(/\D/g, '') })} />
              <Entrada value={b.tecla ?? ''} maxLength={1} onChange={(e) => cambiar(i, { tecla: e.target.value.slice(-1) })} placeholder="—" />
              <BotonIcono titulo="Quitar botón" onClick={() => setBotones(botones.filter((_, k) => k !== i))} disabled={botones.length === 1}>
                <Trash2 size={14} />
              </BotonIcono>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COLORES_BOTON.map((c) => (
                <button
                  key={c}
                  type="button"
                  title="Color"
                  onClick={() => cambiar(i, { color: c })}
                  className={`h-5 w-5 rounded-full ${b.color === c ? 'ring-2 ring-slate-900 ring-offset-1' : ''}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        ))}
        <Boton
          chico
          onClick={() =>
            setBotones([...botones, { nombre: '', antes: 10, despues: 5, color: COLORES_BOTON[botones.length % COLORES_BOTON.length], tecla: '' }])
          }
        >
          <Plus size={14} /> Agregar botón
        </Boton>
      </div>
      <p className="text-xs text-slate-500">
        Cada toque guarda un clip desde los segundos para atrás hasta los segundos para adelante. Ej.: 10 atrás y 5 adelante → si tocás en
        el 12:30, el clip va de 12:20 a 12:35. La tecla sirve para etiquetar con el teclado sin usar el mouse.
      </p>
    </ModalFormulario>
  )
}
