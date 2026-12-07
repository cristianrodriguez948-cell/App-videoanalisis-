# Arquitectura

## Tecnologías

- **React + TypeScript + Vite**, estilos con **Tailwind CSS**, íconos **lucide-react**, rutas con **react-router** (hash, para funcionar en cualquier hosting estático).
- **Base de datos: PostgreSQL.** Hoy corre dentro del navegador con **PGlite** (PostgreSQL compilado a WebAssembly) y se guarda en IndexedDB.
  El esquema es SQL estándar de PostgreSQL, así que el mismo esquema y las mismas consultas sirven para pasar más adelante a una base en la nube
  (Supabase u otro PostgreSQL) sin rediseñar nada.
- **Copia de seguridad**: exportación/importación de todos los datos en JSON (Configuración).

## Estructura

```
src/
  db/migrations.ts   Esquema (migraciones SQL numeradas; nunca editar una ya publicada)
  db/client.ts       Conexión y aplicación de migraciones
  data/repo.ts       Todas las consultas y validaciones (única puerta de acceso a la base)
  data/respaldo.ts   Exportar / importar copia de seguridad
  data/errores.ts    Traducción de errores de la base a mensajes en español
  lib/datos.ts       useDatos / useAccion: las pantallas se recargan solas cuando cambia un dato
  lib/cargaRapida.ts Lectura de listas pegadas de jugadores
  components/        Interfaz común (botones, tablas, modales) y menú
  pages/             Pantallas
```

## Modelo de datos

```
temporada ─< campeonato >─< campeonato_equipo >─ equipo ─< plantilla >─ jugador
     │                                              │  (jugador + equipo + temporada + número)
     └──────────────< tecnico_equipo >──────────────┘── tecnico
campeonato ─< partido ─< alineacion
                   └──< evento >── origen_jugada
```

- **Equipo, jugador y técnico** son permanentes; lo que cambia por temporada vive en `plantilla` y `tecnico_equipo`.
- **Número de camiseta**: único entre los jugadores activos (sin fecha de baja) de un equipo en una temporada.
- **Archivar vs. eliminar**: lo que tiene datos asociados no se elimina (la base lo impide); se archiva.
- **evento**: una sola tabla para todos los acontecimientos (`tipo`: situacion_clara, remate, gol_en_contra, pelota_parada, tarjeta, cambio).
  Un gol es un remate con `resultado = 'gol'`. Cada evento se guarda una vez en el equipo que lo protagoniza; "en contra" se calcula.
  Coordenadas 0–100 normalizadas, atacando siempre hacia la derecha.

## Publicación

GitHub Actions (`.github/workflows/publicar.yml`) corre las pruebas y publica `main` en GitHub Pages.
