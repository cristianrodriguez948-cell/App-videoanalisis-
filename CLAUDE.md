# Instrucciones para trabajar en este proyecto

- El usuario es un entrenador de fútbol uruguayo, no programador: explicar todo en español simple, sin términos técnicos.
- La app se publica como página de Claude (artifact): ver README.md para el enlace y cómo se construye.

## Pedido del usuario (2026-12-08)

> "Quiero que la próxima vez que te pida agregar alguna situación de juego la agregues también en las estadísticas."

Cada vez que se agregue un tipo de evento, opción o situación de juego nueva (por ejemplo un resultado de remate,
un origen, una opción de pelota parada, un patrón), también hay que sumarla en las estadísticas:

- `src/data/estadisticas.ts` (contadores, zonas, avisos de "Lo que se repite"), `src/data/jugadoresStats.ts` (si tiene un
  jugador protagonista) y `src/data/patrones.ts` (métricas para
  los gráficos de tramos y bandas);
- las pantallas que las muestran: `src/components/EstadisticasEquipo.tsx`, el Resumen de `src/pages/PartidoDetalle.tsx`
  y la pestaña Estadísticas de `src/pages/CampeonatoDetalle.tsx`;
- con una prueba en `src/data/*.test.ts`.
