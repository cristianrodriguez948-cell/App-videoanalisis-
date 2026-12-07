# Arquitectura

## Tecnologías

- **React + TypeScript + Vite**, estilos con **Tailwind CSS**, íconos **lucide-react**, rutas con **react-router** (hash, para funcionar en cualquier hosting estático).
- **Dónde corre:** como página (artifact) de Claude. Se abre con un link desde la computadora o la tablet; el build genera un único `dist/index.html`.
- **Datos:** base de datos de documentos del artifact (capacidad `db`), en la cuenta del dueño: los mismos datos en todos sus dispositivos.
  Solo el dueño lee y escribe (`rules: [{path: "", read: "owner", write: "owner"}]`). Fuera de Claude (desarrollo) se usa localStorage.
- La app trabaja sobre una copia en memoria (`src/db/almacen.ts`) y escribe cada cambio, de a uno, en la base.
  Todas las validaciones se hacen antes de escribir, en `src/data/repo.ts`.
- **Copia de seguridad**: exportación/importación de todos los datos en JSON (Configuración, capacidad `downloads`).

## Estructura

```
src/
  db/almacen.ts      Colecciones, copia en memoria y persistencias (Claude, local, memoria)
  data/repo.ts       Todas las consultas y validaciones (única puerta de acceso a los datos)
  data/respaldo.ts   Exportar / importar copia de seguridad
  data/errores.ts    Errores con mensaje para el usuario
  lib/claude.ts      Acceso a las capacidades de Claude (db, downloads)
  lib/datos.ts       useDatos / useAccion: las pantallas se recargan solas cuando cambia un dato
  lib/cargaRapida.ts Lectura de listas pegadas de jugadores
  components/        Interfaz común (botones, tablas, modales) y menú
  pages/             Pantallas
```

## Modelo de datos (colecciones)

| Colección | Un documento por | Contenido |
|---|---|---|
| temporadas | temporada | nombre, año, archivado |
| campeonatos | campeonato | temporada, nombre, tipo, `equipo_ids` (participantes) |
| equipos | equipo | nombre, abreviatura, color |
| jugadores | jugador | nombre, apellido, nacimiento, posición, pie |
| plantillas | equipo + temporada (`<equipo>__<temporada>`) | `items`: jugador, número, posición, alta, baja |
| tecnicos | técnico | nombre, apellido |
| asignaciones | técnico en un equipo y temporada | fechas desde/hasta |
| origenes | origen de jugada | nombre, activo, orden (los 5 predefinidos se cargan al publicar) |
| partidos | partido (Etapa 2) | datos del partido; alineaciones y eventos irán agrupados por partido |

- **Equipo, jugador y técnico** son permanentes; lo que cambia por temporada vive en plantillas y asignaciones.
- **Número de camiseta**: único entre los jugadores activos (sin fecha de baja) de un equipo en una temporada.
- **Archivar vs. eliminar**: lo que tiene datos asociados no se elimina; se archiva.
- Límites de la base: 25.000 documentos y 256 KB por documento. Por eso las plantillas (y en la Etapa 2 los eventos)
  se agrupan en un documento por equipo/temporada y por partido.
- **Eventos (Etapa 2)**: tipos situacion_clara, remate, gol_en_contra, pelota_parada, tarjeta, cambio. Un gol es un remate con
  resultado gol. Cada evento se guarda una vez en el equipo que lo protagoniza; "en contra" se calcula.
  Coordenadas 0–100 normalizadas, atacando siempre hacia la derecha.

## Publicación

`npm run build` genera `dist/index.html`, que se publica como artifact de Claude.
