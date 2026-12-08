import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { EstadisticasEquipo } from '../components/EstadisticasEquipo'
import { CompararEquipos } from '../components/CompararEquipos'
import { Encabezado, Escudo, Pestanas, Selector, Tarjeta, Vacio } from '../components/ui'
import * as repo from '../data/repo'
import { useDatos } from '../lib/datos'

export function Estadisticas() {
  const { datos: equipos } = useDatos(repo.listarEquipos, [])
  const { datos: campeonatos } = useDatos(() => repo.listarCampeonatos(), [])
  const [equipoId, setEquipoId] = useState('')

  useEffect(() => {
    if (!equipoId && equipos?.length) setEquipoId(equipos.find((e) => !e.archivado)?.id ?? equipos[0].id)
  }, [equipos, equipoId])

  const equipo = equipos?.find((e) => e.id === equipoId)
  const [vista, setVista] = useState<'equipo' | 'comparar'>('equipo')

  return (
    <>
      <Encabezado
        titulo="Estadísticas"
        subtitulo={
          vista === 'equipo'
            ? 'Elegí un equipo y filtrá por condición, temporada, campeonato, técnico o tiempo.'
            : 'Poné lado a lado de 2 a 4 equipos, con los mismos filtros.'
        }
        acciones={
          vista === 'equipo' && (
            <Selector value={equipoId} onChange={(e) => setEquipoId(e.target.value)} className="w-64">
              {equipos?.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </Selector>
          )
        }
      />
      <Pestanas
        valor={vista}
        onCambio={setVista}
        opciones={[
          { valor: 'equipo', texto: 'Un equipo' },
          { valor: 'comparar', texto: 'Comparar equipos' },
        ]}
      />
      {vista === 'comparar' ? (
        <CompararEquipos />
      ) : (
        <>
          {campeonatos && campeonatos.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-500">Tablas de posiciones:</span>
              {campeonatos
                .filter((c) => !c.archivado)
                .map((c) => (
                  <Link
                    key={c.id}
                    to={`/campeonatos/${c.id}`}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-700 hover:border-cancha-200 hover:text-cancha-700"
                  >
                    {c.nombre} {c.temporada_nombre}
                  </Link>
                ))}
            </div>
          )}
          {!equipo ? (
            <Tarjeta>
              <Vacio titulo="No hay equipos cargados" />
            </Tarjeta>
          ) : (
            <>
              <Link
                to={`/equipos/${equipo.id}`}
                className="mb-4 flex items-center gap-2 text-lg font-semibold text-slate-900 hover:underline"
              >
                <Escudo nombre={equipo.nombre} color={equipo.color} /> {equipo.nombre}
              </Link>
              <EstadisticasEquipo key={equipo.id} equipoId={equipo.id} nombreEquipo={equipo.nombre} />
            </>
          )}
        </>
      )}
    </>
  )
}
