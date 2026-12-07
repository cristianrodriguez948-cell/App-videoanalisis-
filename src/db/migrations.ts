/**
 * Migraciones del esquema. Son SQL PostgreSQL estándar: el mismo esquema sirve
 * para la base local (PGlite, en el navegador) y para un PostgreSQL en la nube.
 *
 * Reglas: nunca editar una migración ya publicada; agregar una nueva al final.
 */
export interface Migracion {
  version: number
  descripcion: string
  sql: string
}

export const migraciones: Migracion[] = [
  {
    version: 1,
    descripcion: 'Esquema inicial',
    sql: /* sql */ `
-- ============ Datos maestros ============

CREATE TABLE temporada (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre      text NOT NULL,
  anio        integer NOT NULL CHECK (anio BETWEEN 1900 AND 2200),
  archivado   boolean NOT NULL DEFAULT false,
  creado_en   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT temporada_nombre_unico UNIQUE (nombre)
);

CREATE TABLE equipo (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre       text NOT NULL,
  nombre_corto text,
  color        text,
  archivado    boolean NOT NULL DEFAULT false,
  creado_en    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT equipo_nombre_unico UNIQUE (nombre)
);

CREATE TABLE campeonato (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  temporada_id  uuid NOT NULL REFERENCES temporada(id) ON DELETE RESTRICT,
  nombre        text NOT NULL,
  tipo          text NOT NULL DEFAULT 'liga' CHECK (tipo IN ('liga','copa','amistoso','otro')),
  archivado     boolean NOT NULL DEFAULT false,
  creado_en     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT campeonato_nombre_unico UNIQUE (temporada_id, nombre)
);

-- Equipos participantes de cada campeonato
CREATE TABLE campeonato_equipo (
  campeonato_id uuid NOT NULL REFERENCES campeonato(id) ON DELETE CASCADE,
  equipo_id     uuid NOT NULL REFERENCES equipo(id) ON DELETE RESTRICT,
  PRIMARY KEY (campeonato_id, equipo_id)
);

CREATE TABLE jugador (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre            text NOT NULL,
  apellido          text NOT NULL,
  fecha_nacimiento  date,
  posicion          text,
  pie               text CHECK (pie IN ('derecho','izquierdo','ambidiestro')),
  archivado         boolean NOT NULL DEFAULT false,
  creado_en         timestamptz NOT NULL DEFAULT now()
);

-- Plantilla: un jugador en un equipo durante una temporada, con su número.
CREATE TABLE plantilla (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jugador_id    uuid NOT NULL REFERENCES jugador(id) ON DELETE RESTRICT,
  equipo_id     uuid NOT NULL REFERENCES equipo(id) ON DELETE RESTRICT,
  temporada_id  uuid NOT NULL REFERENCES temporada(id) ON DELETE RESTRICT,
  numero        integer CHECK (numero BETWEEN 0 AND 99),
  posicion      text,
  fecha_alta    date,
  fecha_baja    date,
  creado_en     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT plantilla_jugador_unico UNIQUE (jugador_id, equipo_id, temporada_id),
  CONSTRAINT plantilla_fechas CHECK (fecha_baja IS NULL OR fecha_alta IS NULL OR fecha_baja >= fecha_alta)
);
-- Un número de camiseta no puede repetirse entre los jugadores activos de un equipo en la temporada.
CREATE UNIQUE INDEX plantilla_numero_unico
  ON plantilla (equipo_id, temporada_id, numero)
  WHERE fecha_baja IS NULL AND numero IS NOT NULL;
CREATE INDEX plantilla_equipo_temporada ON plantilla (equipo_id, temporada_id);

CREATE TABLE tecnico (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre     text NOT NULL,
  apellido   text NOT NULL,
  archivado  boolean NOT NULL DEFAULT false,
  creado_en  timestamptz NOT NULL DEFAULT now()
);

-- Qué técnico dirige qué equipo en cada temporada (puede haber cambios: fechas).
CREATE TABLE tecnico_equipo (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tecnico_id    uuid NOT NULL REFERENCES tecnico(id) ON DELETE RESTRICT,
  equipo_id     uuid NOT NULL REFERENCES equipo(id) ON DELETE RESTRICT,
  temporada_id  uuid NOT NULL REFERENCES temporada(id) ON DELETE RESTRICT,
  fecha_desde   date,
  fecha_hasta   date,
  creado_en     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tecnico_equipo_unico UNIQUE (tecnico_id, equipo_id, temporada_id),
  CONSTRAINT tecnico_equipo_fechas CHECK (fecha_hasta IS NULL OR fecha_desde IS NULL OR fecha_hasta >= fecha_desde)
);

-- Origen de la jugada: lista única configurable (remates, situaciones claras, goles).
CREATE TABLE origen_jugada (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre     text NOT NULL,
  es_sistema boolean NOT NULL DEFAULT false,
  activo     boolean NOT NULL DEFAULT true,
  orden      integer NOT NULL DEFAULT 0,
  CONSTRAINT origen_nombre_unico UNIQUE (nombre)
);

INSERT INTO origen_jugada (nombre, es_sistema, orden) VALUES
  ('Pelota parada', true, 1),
  ('Penal', true, 2),
  ('Transición', true, 3),
  ('Ataque organizado', true, 4),
  ('Contraataque', true, 5);

-- ============ Partidos ============

CREATE TABLE partido (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campeonato_id         uuid NOT NULL REFERENCES campeonato(id) ON DELETE RESTRICT,
  fecha                 date NOT NULL,
  jornada               text,
  equipo_local_id       uuid NOT NULL REFERENCES equipo(id) ON DELETE RESTRICT,
  equipo_visitante_id   uuid NOT NULL REFERENCES equipo(id) ON DELETE RESTRICT,
  goles_local           integer CHECK (goles_local >= 0),
  goles_visitante       integer CHECK (goles_visitante >= 0),
  tecnico_local_id      uuid REFERENCES tecnico(id) ON DELETE RESTRICT,
  tecnico_visitante_id  uuid REFERENCES tecnico(id) ON DELETE RESTRICT,
  sistema_local         text,
  sistema_visitante     text,
  estado                text NOT NULL DEFAULT 'programado' CHECK (estado IN ('programado','en_analisis','cerrado')),
  notas                 text,
  creado_en             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT partido_equipos_distintos CHECK (equipo_local_id <> equipo_visitante_id)
);
CREATE INDEX partido_campeonato ON partido (campeonato_id);
CREATE INDEX partido_local ON partido (equipo_local_id);
CREATE INDEX partido_visitante ON partido (equipo_visitante_id);

-- Alineación de cada equipo en el partido. El número se guarda como estaba ese día.
-- pos_x / pos_y: ubicación del titular en la cancha (0-100).
CREATE TABLE alineacion (
  partido_id  uuid NOT NULL REFERENCES partido(id) ON DELETE CASCADE,
  equipo_id   uuid NOT NULL REFERENCES equipo(id) ON DELETE RESTRICT,
  jugador_id  uuid NOT NULL REFERENCES jugador(id) ON DELETE RESTRICT,
  numero      integer CHECK (numero BETWEEN 0 AND 99),
  titular     boolean NOT NULL DEFAULT true,
  posicion    text,
  pos_x       numeric(5,2) CHECK (pos_x BETWEEN 0 AND 100),
  pos_y       numeric(5,2) CHECK (pos_y BETWEEN 0 AND 100),
  PRIMARY KEY (partido_id, jugador_id)
);

-- ============ Eventos ============
-- Un evento se registra una sola vez, en el equipo que lo protagoniza.
-- "En contra" del rival se obtiene en las consultas.
--
-- tipo:
--   situacion_clara  jugador?, x/y?, origen?
--   remate           (al arco) jugador, x_inicio/y_inicio = recuperación, x/y = remate,
--                    origen?, resultado: gol | atajada | desviada.  Un gol ES un remate con resultado 'gol'.
--                    jugador_secundario_id = asistente (si es gol).
--   gol_en_contra    equipo_id = equipo beneficiado, jugador_id = jugador rival que lo hizo.
--                    No cuenta como remate ni como gol del jugador.
--   pelota_parada    subtipo: corner | falta_lateral | falta_frontal | falta_lejana,
--                    jugador? (ejecutor), resultado: nada | remate | gol
--   tarjeta          subtipo: amarilla | roja | doble_amarilla, jugador
--   cambio           jugador_id = sale, jugador_secundario_id = entra
-- Coordenadas normalizadas 0-100, siempre con el equipo atacando hacia la derecha.
CREATE TABLE evento (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partido_id             uuid NOT NULL REFERENCES partido(id) ON DELETE CASCADE,
  equipo_id              uuid NOT NULL REFERENCES equipo(id) ON DELETE RESTRICT,
  tipo                   text NOT NULL CHECK (tipo IN ('situacion_clara','remate','gol_en_contra','pelota_parada','tarjeta','cambio')),
  subtipo                text,
  resultado              text,
  periodo                smallint NOT NULL CHECK (periodo BETWEEN 1 AND 4),
  minuto                 smallint CHECK (minuto BETWEEN 0 AND 130),
  minuto_adicional       smallint NOT NULL DEFAULT 0 CHECK (minuto_adicional BETWEEN 0 AND 30),
  jugador_id             uuid REFERENCES jugador(id) ON DELETE RESTRICT,
  jugador_secundario_id  uuid REFERENCES jugador(id) ON DELETE RESTRICT,
  origen_id              uuid REFERENCES origen_jugada(id) ON DELETE RESTRICT,
  x                      numeric(5,2) CHECK (x BETWEEN 0 AND 100),
  y                      numeric(5,2) CHECK (y BETWEEN 0 AND 100),
  x_inicio               numeric(5,2) CHECK (x_inicio BETWEEN 0 AND 100),
  y_inicio               numeric(5,2) CHECK (y_inicio BETWEEN 0 AND 100),
  notas                  text,
  creado_en              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT evento_subtipo_valido CHECK (
    (tipo = 'pelota_parada' AND subtipo IN ('corner','falta_lateral','falta_frontal','falta_lejana')) OR
    (tipo = 'tarjeta'       AND subtipo IN ('amarilla','roja','doble_amarilla')) OR
    (tipo NOT IN ('pelota_parada','tarjeta') AND subtipo IS NULL)
  ),
  CONSTRAINT evento_resultado_valido CHECK (
    (tipo = 'remate'        AND resultado IN ('gol','atajada','desviada')) OR
    (tipo = 'pelota_parada' AND (resultado IS NULL OR resultado IN ('nada','remate','gol'))) OR
    (tipo NOT IN ('remate','pelota_parada') AND resultado IS NULL)
  ),
  CONSTRAINT evento_jugador_requerido CHECK (
    tipo NOT IN ('tarjeta','cambio','gol_en_contra') OR jugador_id IS NOT NULL
  ),
  CONSTRAINT evento_cambio_completo CHECK (
    tipo <> 'cambio' OR (jugador_secundario_id IS NOT NULL AND jugador_secundario_id <> jugador_id)
  )
);
CREATE INDEX evento_partido ON evento (partido_id);
CREATE INDEX evento_equipo_tipo ON evento (equipo_id, tipo);
CREATE INDEX evento_jugador ON evento (jugador_id);
`,
  },
]
