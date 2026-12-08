import {
  BarChart3,
  CalendarDays,
  Clapperboard,
  ClipboardList,
  Home,
  Settings,
  Shield,
  Trophy,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { NavLink, Outlet } from 'react-router'

interface ItemMenu {
  a: string
  texto: string
  icono: LucideIcon
  proximamente?: boolean
}

const GRUPOS: { titulo?: string; items: ItemMenu[] }[] = [
  { items: [{ a: '/', texto: 'Inicio', icono: Home }] },
  {
    titulo: 'Análisis',
    items: [
      { a: '/partidos', texto: 'Partidos', icono: ClipboardList },
      { a: '/estadisticas', texto: 'Estadísticas', icono: BarChart3 },
      { a: '/etiquetado', texto: 'Etiquetado', icono: Clapperboard },
    ],
  },
  {
    titulo: 'Datos',
    items: [
      { a: '/temporadas', texto: 'Temporadas', icono: CalendarDays },
      { a: '/campeonatos', texto: 'Campeonatos', icono: Trophy },
      { a: '/equipos', texto: 'Equipos', icono: Shield },
      { a: '/jugadores', texto: 'Jugadores', icono: Users },
      { a: '/tecnicos', texto: 'Técnicos', icono: UserRound },
    ],
  },
  { items: [{ a: '/configuracion', texto: 'Configuración', icono: Settings }] },
]

export function Layout() {
  return (
    <div className="flex h-full">
      <aside className="flex w-16 shrink-0 flex-col bg-tinta-950 text-slate-300 lg:w-60">
        <div className="flex items-center justify-center gap-2.5 px-3 py-5 lg:justify-start lg:px-5">
          <Logo />
          <div className="hidden leading-tight lg:block">
            <div className="text-sm font-semibold text-white">Videoanálisis</div>
            <div className="text-[11px] text-slate-500">Estadísticas de fútbol</div>
          </div>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-2 pb-6 lg:px-3">
          {GRUPOS.map((g, i) => (
            <div key={i}>
              {g.titulo && (
                <div className="hidden px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500 lg:block">{g.titulo}</div>
              )}
              <ul className="space-y-0.5">
                {g.items.map((it) => (
                  <li key={it.a}>
                    {it.proximamente ? (
                      <span
                        className="flex cursor-default items-center justify-center gap-2.5 rounded-lg px-2 py-2 text-sm text-slate-600 lg:justify-start lg:py-1.5"
                        title={`${it.texto}: disponible en la próxima etapa`}
                      >
                        <it.icono size={18} className="shrink-0" />
                        <span className="hidden lg:inline">{it.texto}</span>
                        <span className="ml-auto hidden rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-500 lg:inline">Pronto</span>
                      </span>
                    ) : (
                      <NavLink
                        to={it.a}
                        end={it.a === '/'}
                        title={it.texto}
                        className={({ isActive }) =>
                          `flex items-center justify-center gap-2.5 rounded-lg px-2 py-2 text-sm transition-colors lg:justify-start lg:py-1.5 ${
                            isActive ? 'bg-cancha-700/40 font-medium text-white' : 'hover:bg-white/5 hover:text-white'
                          }`
                        }
                      >
                        <it.icono size={18} className="shrink-0" />
                        <span className="hidden lg:inline">{it.texto}</span>
                      </NavLink>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
      <rect width="32" height="32" rx="7" fill="#17633b" />
      <rect x="5" y="8" width="22" height="16" rx="1.5" fill="none" stroke="#fff" strokeWidth="1.6" />
      <line x1="16" y1="8" x2="16" y2="24" stroke="#fff" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="3.2" fill="none" stroke="#fff" strokeWidth="1.6" />
    </svg>
  )
}
