import { CalendarClock, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Boton, Campo, Encabezado, Entrada, Escudo, ModalFormulario, Selector, Tarjeta, Vacio } from '../components/ui'
import { crearPrevia, listarPrevias, proximosPartidos } from '../data/previa'
import * as repo from '../data/repo'
import { useAccion, useDatos } from '../lib/datos'
import { formatoFecha } from '../lib/futbol'
import { almacen } from '../db/almacen'

const equipo = (id: string | null) => almacen().fila<{ nombre: string; color: string | null }>('equipos', id)

export function Previas() {
  const { datos: previas } = useDatos(listarPrevias, [])
  const [nuevo, setNuevo] = useState(false)
  return (
    <>
      <Encabezado
        titulo="Análisis previo"
        subtitulo="Prepará el próximo partido: elegí el rival y qué partidos suyos tomar en cuenta. La app arma los gráficos y vos agregás lo tuyo."
        acciones={
          <Boton variante="primario" onClick={() => setNuevo(true)}>
            <Plus size={16} /> Nuevo análisis
          </Boton>
        }
      />
      <Tarjeta>
        {!previas?.length ? (
          <Vacio
            titulo="Todavía no hay análisis previos"
            texto="Tocá «Nuevo análisis» y elegí el rival."
            accion={
              <Boton variante="primario" onClick={() => setNuevo(true)}>
                <Plus size={16} /> Nuevo análisis
              </Boton>
            }
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {previas.map((p) => {
              const r = equipo(p.rival_id)
              const yo = equipo(p.propio_id)
              return (
                <li key={p.id}>
                  <Link to={`/previas/${p.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <Escudo nombre={r?.nombre ?? '?'} color={r?.color} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-slate-900">
                        {r?.nombre ?? '?'} {yo && <span className="font-normal text-slate-500">· contra {yo.nombre}</span>}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {p.fecha ? formatoFecha(p.fecha) : 'Sin fecha'} · {p.partido_ids.length} partidos analizados
                      </span>
                    </span>
                    <CalendarClock size={16} className="text-slate-400" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </Tarjeta>
      {nuevo && <FormPrevia onCerrar={() => setNuevo(false)} />}
    </>
  )
}

function FormPrevia({ onCerrar }: { onCerrar: () => void }) {
  const navigate = useNavigate()
  const { datos: equipos } = useDatos(repo.listarEquipos, [])
  const [rival, setRival] = useState('')
  const [partido, setPartido] = useState('')
  const [propio, setPropio] = useState('')
  const [fecha, setFecha] = useState('')
  const [hora, setHora] = useState('')
  const [lugar, setLugar] = useState('')
  const { ejecutar, ocupado, error } = useAccion()
  const proximos = rival ? proximosPartidos(rival) : []
  const elegido = proximos.find((p) => p.id === partido)
  const activos = (equipos ?? []).filter((e) => !e.archivado)

  return (
    <ModalFormulario
      titulo="Nuevo análisis previo"
      abierto
      onCerrar={onCerrar}
      ocupado={ocupado}
      error={error}
      textoGuardar="Crear"
      onGuardar={async () => {
        const id = await ejecutar(() =>
          crearPrevia({
            rival_id: rival,
            partido_id: partido || null,
            propio_id: elegido?.propio_id ?? (propio || null),
            fecha: fecha || elegido?.fecha || null,
            hora,
            lugar,
          }),
        )
        if (id) navigate(`/previas/${id}`)
      }}
    >
      <Campo etiqueta="Rival a analizar">
        {(id) => (
          <Selector
            id={id}
            value={rival}
            onChange={(e) => {
              setRival(e.target.value)
              setPartido('')
            }}
          >
            <option value="">Elegí…</option>
            {activos.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </Selector>
        )}
      </Campo>
      {rival && proximos.length > 0 && (
        <Campo etiqueta="Partido a jugar (opcional)" ayuda="Si ya está en el fixture, se completan solos la fecha y tu equipo.">
          {(id) => (
            <Selector id={id} value={partido} onChange={(e) => setPartido(e.target.value)}>
              <option value="">Ninguno</option>
              {proximos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.texto}
                </option>
              ))}
            </Selector>
          )}
        </Campo>
      )}
      {!elegido && (
        <Campo etiqueta="Tu equipo (opcional)">
          {(id) => (
            <Selector id={id} value={propio} onChange={(e) => setPropio(e.target.value)}>
              <option value="">—</option>
              {activos
                .filter((e) => e.id !== rival)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre}
                  </option>
                ))}
            </Selector>
          )}
        </Campo>
      )}
      <div className="grid grid-cols-3 gap-3">
        <Campo etiqueta="Fecha">
          {(id) => <Entrada id={id} type="date" value={fecha || elegido?.fecha || ''} onChange={(e) => setFecha(e.target.value)} />}
        </Campo>
        <Campo etiqueta="Hora">{(id) => <Entrada id={id} value={hora} onChange={(e) => setHora(e.target.value)} placeholder="19:30" />}</Campo>
        <Campo etiqueta="Estadio">{(id) => <Entrada id={id} value={lugar} onChange={(e) => setLugar(e.target.value)} placeholder="Ej.: Belvedere" />}</Campo>
      </div>
      <p className="text-xs text-slate-500">
        Después elegís qué partidos del rival se toman en cuenta. Para empezar se marcan los últimos 3 que tengan algo registrado.
      </p>
    </ModalFormulario>
  )
}
