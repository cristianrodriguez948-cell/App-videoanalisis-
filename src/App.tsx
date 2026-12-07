import { useEffect, useState } from 'react'
import { createHashRouter, RouterProvider } from 'react-router'
import { Layout } from './components/Layout'
import { getDb } from './db/client'
import { Campeonatos } from './pages/Campeonatos'
import { Configuracion } from './pages/Configuracion'
import { EquipoDetalle } from './pages/EquipoDetalle'
import { Equipos } from './pages/Equipos'
import { Inicio } from './pages/Inicio'
import { JugadorDetalle } from './pages/JugadorDetalle'
import { Jugadores } from './pages/Jugadores'
import { Tecnicos } from './pages/Tecnicos'
import { Temporadas } from './pages/Temporadas'

const router = createHashRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Inicio /> },
      { path: 'temporadas', element: <Temporadas /> },
      { path: 'campeonatos', element: <Campeonatos /> },
      { path: 'equipos', element: <Equipos /> },
      { path: 'equipos/:id', element: <EquipoDetalle /> },
      { path: 'jugadores', element: <Jugadores /> },
      { path: 'jugadores/:id', element: <JugadorDetalle /> },
      { path: 'tecnicos', element: <Tecnicos /> },
      { path: 'configuracion', element: <Configuracion /> },
    ],
  },
])

export function App() {
  const [estado, setEstado] = useState<'cargando' | 'listo' | string>('cargando')

  useEffect(() => {
    getDb().then(
      () => setEstado('listo'),
      (e: Error) => setEstado(e.message || 'Error desconocido'),
    )
  }, [])

  if (estado === 'cargando') {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">Abriendo base de datos…</div>
    )
  }
  if (estado !== 'listo') {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-sm">
          <p className="font-semibold text-red-700">No se pudo abrir la base de datos.</p>
          <p className="mt-2 text-slate-600">{estado}</p>
        </div>
      </div>
    )
  }
  return <RouterProvider router={router} />
}
