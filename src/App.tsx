import { useEffect, useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Layout } from './components/Layout'
import { iniciarAlmacen, persistenciaClaude, persistenciaLocal } from './db/almacen'
import { invalidarDatos } from './lib/datos'
import { esperarClaude, usarCapacidad } from './lib/claude'
import { CampeonatoDetalle } from './pages/CampeonatoDetalle'
import { Campeonatos } from './pages/Campeonatos'
import { Configuracion } from './pages/Configuracion'
import { EquipoDetalle } from './pages/EquipoDetalle'
import { Equipos } from './pages/Equipos'
import { Estadisticas } from './pages/Estadisticas'
import { Etiquetado } from './pages/Etiquetado'
import { AnalisisDetalle } from './pages/AnalisisDetalle'
import { Inicio } from './pages/Inicio'
import { JugadorDetalle } from './pages/JugadorDetalle'
import { Jugadores } from './pages/Jugadores'
import { PartidoDetalle } from './pages/PartidoDetalle'
import { Partidos } from './pages/Partidos'
import { Tecnicos } from './pages/Tecnicos'
import { Temporadas } from './pages/Temporadas'

const router = createMemoryRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Inicio /> },
      { path: 'temporadas', element: <Temporadas /> },
      { path: 'campeonatos', element: <Campeonatos /> },
      { path: 'campeonatos/:id', element: <CampeonatoDetalle /> },
      { path: 'partidos', element: <Partidos /> },
      { path: 'partidos/:id', element: <PartidoDetalle /> },
      { path: 'estadisticas', element: <Estadisticas /> },
      { path: 'etiquetado', element: <Etiquetado /> },
      { path: 'etiquetado/:id', element: <AnalisisDetalle /> },
      { path: 'equipos', element: <Equipos /> },
      { path: 'equipos/:id', element: <EquipoDetalle /> },
      { path: 'jugadores', element: <Jugadores /> },
      { path: 'jugadores/:id', element: <JugadorDetalle /> },
      { path: 'tecnicos', element: <Tecnicos /> },
      { path: 'configuracion', element: <Configuracion /> },
    ],
  },
])

async function abrir() {
  if (await esperarClaude()) {
    const db = await usarCapacidad<Parameters<typeof persistenciaClaude>[0]>('db')
    if (!db) throw new Error('No se pudo acceder a los datos. Verificá que hayas iniciado sesión en Claude y volvé a abrir la app.')
    return iniciarAlmacen(persistenciaClaude(db))
  }
  return iniciarAlmacen(persistenciaLocal())
}

export function App() {
  const [estado, setEstado] = useState<'cargando' | 'listo' | string>('cargando')

  useEffect(() => {
    let quitar = () => {}
    abrir().then(
      (a) => {
        // Cambios hechos desde otro dispositivo: la pantalla se actualiza sola.
        quitar = a.alCambiar(invalidarDatos)
        setEstado('listo')
      },
      (e: Error) => setEstado(e.message || 'Error desconocido'),
    )
    return () => quitar()
  }, [])

  if (estado === 'cargando') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-slate-500">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-cancha-600" />
        Cargando tus datos…
      </div>
    )
  }
  if (estado !== 'listo') {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-sm">
          <p className="font-semibold text-red-700">No se pudieron cargar los datos.</p>
          <p className="mt-2 text-slate-600">{estado}</p>
        </div>
      </div>
    )
  }
  return <RouterProvider router={router} />
}
