# Especificación funcional

## Uso
- Aplicación web, en español. El registro se hace después del partido, mirando el video (no en vivo).
- Fuera de alcance por ahora: integración de video, separación por clientes, categorías.

## Organización
Temporada → Campeonatos (equipos participantes) → Equipos → Plantillas por temporada (jugador, número, posición) → Partidos → Eventos.
- Equipo y jugador son entidades permanentes; la plantilla relaciona jugador–equipo–temporada con su número.
- Técnicos: relación técnico–equipo con fechas; cada partido guarda el técnico de cada equipo.
- Datos maestros se archivan en lugar de borrarse cuando tienen datos asociados.

## Partido
Campeonato, fecha, jornada, local, visitante, resultado final, técnico de cada equipo.
Alineaciones: sistema táctico, titulares ubicados en cancha, suplentes (copiable del partido anterior).
Aviso si el resultado no coincide con los goles registrados.

## Eventos (todos con equipo, tiempo 1T/2T, minuto y adicionado)
| Evento | Datos |
|---|---|
| Situación clara | Jugador (opc.), ubicación (opc.), origen (opc.) |
| Remate al arco | Jugador, punto de recuperación, punto de remate, origen (opc.), resultado: Gol / Atajada / Desviada |
| Pelota parada | Tipo: Corner / Falta lateral / Falta frontal / Falta lejana; ejecutor (opc.); terminó en: Nada / Remate / Gol |
| Gol | Inicio de la jugada (recuperación), definición, asistente, goleador, origen |
| Tarjeta | Jugador, amarilla o roja (doble amarilla genera roja) |
| Cambio | Sale X, entra Y |

Si el origen es pelota parada, en lugar del punto de recuperación se elige el tipo de pelota parada.

### Origen de la jugada (lista única, configurable, opcional en todos los eventos)
Pelota parada, Penal, Transición, Ataque organizado, Contraataque, + personalizados.

## Reglas de conteo
- El gol siempre cuenta como remate al arco (se registra una sola vez: remate con resultado Gol).
- Gol en contra: suma al equipo rival, no al jugador, y no cuenta como remate al arco.
- El corner es pelota parada. El penal no es pelota parada.
- Cada evento se carga una vez; se muestra "a favor" del equipo que lo hizo y "en contra" del rival.
- Coordenadas normalizadas 0–100, siempre atacando hacia la derecha.

## Estadísticas
Filtros combinables: temporada, campeonato, equipo(s) (comparación de 2 o más), jugador, partido, técnico, tiempo (1T/2T).
Interruptor Totales / Promedio por partido. A favor y en contra. Minutos jugados.
Goles, remates al arco y su resultado, situaciones claras, pelota parada por tipo y efectividad, goles/remates por origen, participación en goles, asistencias, tarjetas, mapas de remates y goles.

## Informes
Solo PDF, muy gráficos, para entrenadores: partido, equipo y jugador.

## Importación
Pantalla "Importar" (plantillas, alineaciones) con vista previa y detección de jugadores existentes. Los datos pueden obtenerse de internet a pedido.

## Etapas
1. Base y datos maestros (temporadas, campeonatos, equipos, jugadores, plantillas, técnicos).
2. Partidos, alineaciones y registro de eventos (línea de tiempo, deshacer).
3. Goles en cancha.
4. Estadísticas.
5. Informes PDF.
6. Futuro: video, clientes, categorías.
