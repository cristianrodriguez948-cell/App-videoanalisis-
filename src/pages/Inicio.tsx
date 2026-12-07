import { CalendarDays, Check, ClipboardList, Shield, Trophy, UserRound, Users, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Encabezado, Tarjeta, TituloSeccion } from '../components/ui'
import { obtenerResumen } from '../data/repo'
import { useDatos } from '../lib/datos'

export function Inicio() {
  const { datos: r } = useDatos(obtenerResumen, [])

  const cifras: { texto: string; valor?: number; icono: LucideIcon; a: string }[] = [
    { texto: 'Temporadas', valor: r?.temporadas, icono: CalendarDays, a: '/temporadas' },
    { texto: 'Campeonatos', valor: r?.campeonatos, icono: Trophy, a: '/campeonatos' },
    { texto: 'Equipos', valor: r?.equipos, icono: Shield, a: '/equipos' },
    { texto: 'Jugadores', valor: r?.jugadores, icono: Users, a: '/jugadores' },
    { texto: 'Técnicos', valor: r?.tecnicos, icono: UserRound, a: '/tecnicos' },
    { texto: 'Partidos', valor: r?.partidos, icono: ClipboardList, a: '/partidos' },
  ]

  const pasos = [
    { texto: 'Crear una temporada', hecho: !!r?.temporadas, a: '/temporadas' },
    { texto: 'Cargar los equipos', hecho: !!r?.equipos, a: '/equipos' },
    { texto: 'Crear un campeonato y elegir sus equipos', hecho: !!r?.campeonatos, a: '/campeonatos' },
    { texto: 'Cargar las plantillas de cada equipo', hecho: !!r?.jugadores, a: '/equipos' },
    { texto: 'Cargar los técnicos', hecho: !!r?.tecnicos, a: '/tecnicos' },
  ]

  return (
    <>
      <Encabezado titulo="Inicio" subtitulo="Resumen de la información cargada." />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {cifras.map((c) => (
          <Link
            key={c.texto}
            to={c.a}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-cancha-200"
          >
            <c.icono size={18} className="text-cancha-600" />
            <div className="mt-3 text-2xl font-semibold tabular-nums text-slate-900">{c.valor ?? '–'}</div>
            <div className="text-xs text-slate-500">{c.texto}</div>
          </Link>
        ))}
      </div>

      <Tarjeta className="mt-6 max-w-xl">
        <TituloSeccion>Primeros pasos</TituloSeccion>
        <ol className="divide-y divide-slate-100">
          {pasos.map((p, i) => (
            <li key={p.texto}>
              <Link to={p.a} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-slate-50">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                    p.hecho ? 'bg-cancha-600 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {p.hecho ? <Check size={14} /> : i + 1}
                </span>
                <span className={p.hecho ? 'text-slate-400 line-through' : 'text-slate-700'}>{p.texto}</span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          Después: entrá a <b>Partidos</b> para cargar alineaciones y eventos, y mirá los números en <b>Estadísticas</b> o en cada
          equipo y campeonato.
        </p>
      </Tarjeta>
    </>
  )
}
