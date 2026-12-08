import { Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Boton, Campo, Cargando, Encabezado, Entrada, ModalFormulario, Opciones, Selector, Tarjeta, Vacio } from '../components/ui'
import { crearPartido, actualizarPartido, listarPartidos, tecnicoSugerido, type Partido, type PartidoListado } from '../data/partidos'
import * as repo from '../data/repo'
import type { Id } from '../data/tipos'
import { useAccion, useDatos } from '../lib/datos'
import { FilaPartido } from './CampeonatoDetalle'

export function Partidos() {
  const { datos: temporadas } = useDatos(repo.listarTemporadas, [])
  const { datos: campeonatos } = useDatos(() => repo.listarCampeonatos(), [])
  const { datos: equipos } = useDatos(repo.listarEquipos, [])
  const [temporadaId, setTemporadaId] = useState('')
  const [campeonatoId, setCampeonatoId] = useState('')
  const [equipoId, setEquipoId] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const { datos: partidos, cargando } = useDatos(
    () => listarPartidos({ temporada_id: temporadaId || undefined, campeonato_id: campeonatoId || undefined, equipo_id: equipoId || undefined }),
    [temporadaId, campeonatoId, equipoId],
  )

  const campeonatosFiltrados = (campeonatos ?? []).filter((c) => !temporadaId || c.temporada_id === temporadaId)

  // Agrupados por campeonato y fecha del campeonato.
  const grupos = useMemo(() => {
    const m = new Map<string, PartidoListado[]>()
    for (const p of partidos ?? []) {
      const k = `${p.campeonato_nombre} ${p.temporada_nombre}${p.jornada !== null ? ` · Fecha ${p.jornada}` : ''}`
      m.set(k, [...(m.get(k) ?? []), p])
    }
    return [...m.entries()]
  }, [partidos])

  return (
    <>
      <Encabezado
        titulo="Partidos"
        subtitulo="Entrá a un partido para cargar las alineaciones y registrar los eventos."
        acciones={
          <Boton variante="primario" onClick={() => setNuevo(true)} disabled={!campeonatos?.length}>
            <Plus size={15} /> Nuevo partido
          </Boton>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <Selector value={temporadaId} onChange={(e) => (setTemporadaId(e.target.value), setCampeonatoId(''))} className="w-40">
          <option value="">Todas las temporadas</option>
          {temporadas?.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nombre}
            </option>
          ))}
        </Selector>
        <Selector value={campeonatoId} onChange={(e) => setCampeonatoId(e.target.value)} className="w-56">
          <option value="">Todos los campeonatos</option>
          {campeonatosFiltrados.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre} ({c.temporada_nombre})
            </option>
          ))}
        </Selector>
        <Selector value={equipoId} onChange={(e) => setEquipoId(e.target.value)} className="w-56">
          <option value="">Todos los equipos</option>
          {equipos?.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nombre}
            </option>
          ))}
        </Selector>
      </div>

      {!partidos ? (
        cargando && <Cargando />
      ) : !partidos.length ? (
        <Tarjeta>
          <Vacio
            titulo="No hay partidos"
            texto={campeonatos?.length ? 'Cargá el primero con «Nuevo partido».' : 'Primero creá un campeonato con sus equipos.'}
          />
        </Tarjeta>
      ) : (
        <div className="space-y-4">
          {grupos.map(([titulo, ps]) => (
            <Tarjeta key={titulo}>
              <div className="border-b border-slate-100 px-5 py-2 text-xs font-medium uppercase tracking-wide text-slate-500">{titulo}</div>
              <ul className="divide-y divide-slate-100">
                {ps.map((p) => (
                  <li key={p.id}>
                    <FilaPartido p={p} />
                  </li>
                ))}
              </ul>
            </Tarjeta>
          ))}
        </div>
      )}

      {nuevo && <FormPartido partido={null} campeonatoPorDefecto={campeonatoId} onCerrar={() => setNuevo(false)} />}
    </>
  )
}

/** Crear o editar los datos básicos de un partido. */
export function FormPartido({
  partido,
  campeonatoPorDefecto,
  onCerrar,
}: {
  partido: Partido | null
  campeonatoPorDefecto?: Id
  onCerrar: () => void
}) {
  const navigate = useNavigate()
  const { datos: campeonatos } = useDatos(() => repo.listarCampeonatos(), [])
  const { datos: tecnicos } = useDatos(repo.listarTecnicos, [])
  const [campeonatoId, setCampeonatoId] = useState(partido?.campeonato_id ?? campeonatoPorDefecto ?? '')
  const { datos: equipos } = useDatos(() => repo.equiposDeCampeonato(campeonatoId), [campeonatoId])
  const [jornada, setJornada] = useState(partido?.jornada?.toString() ?? '')
  const [fecha, setFecha] = useState(partido?.fecha ?? '')
  const [local, setLocal] = useState(partido?.equipo_local_id ?? '')
  const [visitante, setVisitante] = useState(partido?.equipo_visitante_id ?? '')
  // Partidos nuevos: el resultado sale de los goles registrados. Los ya cargados conservan su modo.
  const [auto, setAuto] = useState(partido ? partido.marcador_auto : true)
  const [golesL, setGolesL] = useState(partido?.goles_local?.toString() ?? '')
  const [golesV, setGolesV] = useState(partido?.goles_visitante?.toString() ?? '')
  const [tecL, setTecL] = useState(partido?.tecnico_local_id ?? '')
  const [tecV, setTecV] = useState(partido?.tecnico_visitante_id ?? '')
  const [notas, setNotas] = useState(partido?.notas ?? '')
  const { ejecutar, ocupado, error } = useAccion()

  useEffect(() => {
    if (!campeonatoId && campeonatos?.length) setCampeonatoId(campeonatos.find((c) => !c.archivado)?.id ?? campeonatos[0].id)
  }, [campeonatos, campeonatoId])

  // El técnico se completa solo según lo cargado en cada equipo (se puede cambiar).
  useEffect(() => {
    if (partido) return
    setTecL(tecnicoSugerido(local, campeonatoId, fecha || null) ?? '')
    setTecV(tecnicoSugerido(visitante, campeonatoId, fecha || null) ?? '')
  }, [partido, local, visitante, campeonatoId, fecha])

  async function guardar() {
    const d = {
      campeonato_id: campeonatoId,
      jornada,
      fecha,
      equipo_local_id: local,
      equipo_visitante_id: visitante,
      goles_local: golesL,
      goles_visitante: golesV,
      marcador_auto: auto,
      tecnico_local_id: tecL,
      tecnico_visitante_id: tecV,
      notas,
    }
    if (partido) {
      if ((await ejecutar(() => actualizarPartido(partido.id, d).then(() => true))) !== undefined) onCerrar()
    } else {
      const id = await ejecutar(() => crearPartido(d))
      if (id) {
        onCerrar()
        navigate(`/partidos/${id}`)
      }
    }
  }

  const selectorEquipo = (valor: string, set: (v: string) => void, otro: string) => (id: string) => (
    <Selector id={id} value={valor} onChange={(e) => set(e.target.value)}>
      <option value="">Elegir…</option>
      {equipos?.map((e) => (
        <option key={e.id} value={e.id} disabled={e.id === otro}>
          {e.nombre}
        </option>
      ))}
    </Selector>
  )
  const selectorTecnico = (valor: string, set: (v: string) => void) => (id: string) => (
    <Selector id={id} value={valor} onChange={(e) => set(e.target.value)}>
      <option value="">Sin indicar</option>
      {tecnicos?.map((t) => (
        <option key={t.id} value={t.id}>
          {t.nombre} {t.apellido}
        </option>
      ))}
    </Selector>
  )

  return (
    <ModalFormulario
      titulo={partido ? 'Editar partido' : 'Nuevo partido'}
      abierto
      onCerrar={onCerrar}
      onGuardar={guardar}
      ocupado={ocupado}
      error={error}
      ancho="lg"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <Campo etiqueta="Campeonato">
          {(id) => (
            <Selector id={id} value={campeonatoId} onChange={(e) => setCampeonatoId(e.target.value)}>
              <option value="">Elegir…</option>
              {campeonatos?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} ({c.temporada_nombre})
                </option>
              ))}
            </Selector>
          )}
        </Campo>
        <Campo etiqueta="Fecha N.º (opcional)">
          {(id) => <Entrada id={id} type="number" min={0} max={99} value={jornada} onChange={(e) => setJornada(e.target.value)} />}
        </Campo>
        <Campo etiqueta="Día (opcional)">{(id) => <Entrada id={id} type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />}</Campo>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-slate-600">Resultado</span>
        <Opciones
          valor={auto ? 'auto' : 'mano'}
          onCambio={(v) => setAuto(v === 'auto')}
          opciones={[
            { valor: 'auto', texto: 'Según los goles que registre' },
            { valor: 'mano', texto: 'Cargarlo a mano' },
          ]}
        />
      </div>
      <div className={`grid items-end gap-3 ${auto ? 'grid-cols-2' : 'grid-cols-[1fr_4.5rem_4.5rem_1fr]'}`}>
        <Campo etiqueta="Local">{selectorEquipo(local, setLocal, visitante)}</Campo>
        {!auto && (
          <>
            <Campo etiqueta="Goles">
              {(id) => <Entrada id={id} type="number" min={0} value={golesL} onChange={(e) => setGolesL(e.target.value)} className="text-center" />}
            </Campo>
            <Campo etiqueta="Goles">
              {(id) => <Entrada id={id} type="number" min={0} value={golesV} onChange={(e) => setGolesV(e.target.value)} className="text-center" />}
            </Campo>
          </>
        )}
        <Campo etiqueta="Visitante">{selectorEquipo(visitante, setVisitante, local)}</Campo>
      </div>
      <p className="-mt-2 text-xs text-slate-500">
        {auto
          ? 'El marcador se arma solo: suma un gol cada vez que registres un remate con resultado «Gol» (o un gol en contra).'
          : 'Si el partido todavía no se jugó, dejá los goles vacíos.'}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Técnico local">{selectorTecnico(tecL, setTecL)}</Campo>
        <Campo etiqueta="Técnico visitante">{selectorTecnico(tecV, setTecV)}</Campo>
      </div>
      <Campo etiqueta="Notas (opcional)">
        {(id) => (
          <textarea
            id={id}
            rows={2}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-cancha-600 focus:outline-none focus:ring-2 focus:ring-cancha-600/20"
          />
        )}
      </Campo>
    </ModalFormulario>
  )
}
