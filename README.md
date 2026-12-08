# App de videoanálisis futbolístico

Aplicación web para registrar acontecimientos de partidos de fútbol y generar estadísticas e informes.

- Especificación funcional: [docs/ESPECIFICACION.md](docs/ESPECIFICACION.md)
- Arquitectura y base de datos: [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md)
- La app se usa como página de Claude: https://claude.ai/artifact/6CQmsNPCQb9seyTXwkwXcr

## Estado

| Etapa | Contenido | Estado |
|---|---|---|
| 1 | Temporadas, campeonatos, equipos, jugadores, plantillas, técnicos, orígenes, copia de seguridad | ✅ |
| 2 | Partidos, alineaciones, registro de eventos | ✅ |
| 3 | Goles en cancha (jugada dibujada, 18 zonas) | ✅ |
| 4 | Estadísticas y patrones: equipo, campeonato, jugador (minutos), comparar equipos, filtro 1T/2T, patrones habituales, etiquetado en vivo | ✅ |
| 5 | Informes PDF: partido, equipo (con filtros), jugador y campeonato | ✅ |
| 6 | Análisis previo del rival: partidos elegidos a mano, calendario, once probable, alineaciones, fases, pelota parada, notas y PDF | ✅ |
| — | Etiquetado con botoneras y video (quitado por ahora; está en el historial, commit cd55a4b) | Para más adelante |

## Desarrollo

```bash
npm install
npm run dev        # servidor local
npm test           # pruebas
npm run build      # genera dist/index.html (una sola página) para publicar en Claude
```
