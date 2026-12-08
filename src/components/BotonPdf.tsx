import { FileDown } from 'lucide-react'
import { useState } from 'react'
import type { ArchivoPdf } from '../data/informes'
import { descargarArchivo } from '../lib/claude'
import { Boton } from './ui'

/** Botón que arma un informe en PDF y lo ofrece para descargar. */
export function BotonPdf({ crear, texto = 'Informe PDF', chico }: { crear: () => Promise<ArchivoPdf>; texto?: string; chico?: boolean }) {
  const [estado, setEstado] = useState<'listo' | 'armando' | 'error'>('listo')
  async function descargar() {
    setEstado('armando')
    try {
      const a = await crear()
      setEstado((await descargarArchivo(a.nombre, a.blob)) ? 'listo' : 'error')
    } catch {
      setEstado('error')
    }
  }
  return (
    <span className="inline-flex items-center gap-2">
      <Boton onClick={descargar} disabled={estado === 'armando'} chico={chico} title="Descargar un informe para imprimir o mandar">
        <FileDown size={chico ? 13 : 15} /> {estado === 'armando' ? 'Armando…' : texto}
      </Boton>
      {estado === 'error' && <span className="text-xs text-red-600">No se pudo descargar.</span>}
    </span>
  )
}
