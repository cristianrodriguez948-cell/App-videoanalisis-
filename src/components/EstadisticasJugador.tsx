import { BotonPdf } from "./BotonPdf";
import { informeJugador } from "../data/informes";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { almacen } from "../db/almacen";
import {
  cada90,
  partidosDeJugador,
  sumarStats,
  type PartidoDeJugador,
} from "../data/jugadoresStats";
import { NOMBRE_RESULTADO_REMATE } from "../data/partidos";
import { TRAMOS } from "../data/patrones";
import type { Id } from "../data/tipos";
import { useDatos } from "../lib/datos";
import { formatoFecha } from "../lib/futbol";
import { conteoZonas, zonaDe } from "../lib/zonas";
import { Cancha } from "./Cancha";
import { Resultado, porcentaje } from "./EstadisticasEquipo";
import { Celda, Escudo, Selector, Tabla, Tarjeta, TituloSeccion } from "./ui";

const COLOR_RESULTADO = {
  gol: "#16a34a",
  atajada: "#f59e0b",
  desviada: "#94a3b8",
  afuera: "#e2e8f0",
};

const nombreDe = (t: "equipos" | "temporadas" | "campeonatos", id: Id | null) =>
  almacen().fila<{ nombre: string; color?: string | null }>(t, id);

/** Lo que hizo un jugador en los partidos registrados: números, mapa de remates y partido por partido. */
export function EstadisticasJugador({ jugadorId }: { jugadorId: Id }) {
  const { datos: todos } = useDatos(
    () => partidosDeJugador(jugadorId),
    [jugadorId],
  );
  const [temporada, setTemporada] = useState("");
  const [equipo, setEquipo] = useState("");

  const temporadas = useMemo(
    () => [
      ...new Set(
        (todos ?? []).map((p) => p.temporada_id).filter(Boolean) as Id[],
      ),
    ],
    [todos],
  );
  const equipos = useMemo(
    () => [...new Set((todos ?? []).map((p) => p.equipo_id))],
    [todos],
  );
  const lista = (todos ?? []).filter(
    (p) =>
      (!temporada || p.temporada_id === temporada) &&
      (!equipo || p.equipo_id === equipo),
  );
  const t = sumarStats(
    jugadorId,
    lista.map((p) => p.stats),
  );

  if (!todos) return null;
  if (!todos.length)
    return (
      <p className="mt-6 text-sm text-slate-400">
        Sus estadísticas aparecen acá cuando figure en una alineación o en un
        evento de algún partido.
      </p>
    );

  const ga90 = cada90(t.goles + t.asistencias, t.minutos);
  const tiles = [
    { texto: "Partidos", valor: t.pj, detalle: `${t.titular} de titular` },
    {
      texto: "Minutos",
      valor: t.pj_con_minutos ? t.minutos : "–",
      detalle: t.pj_con_minutos
        ? `${Math.round(t.minutos / t.pj_con_minutos)}' por partido`
        : "sin alineaciones",
    },
    {
      texto: "Goles",
      valor: t.goles,
      detalle: t.goles_penal
        ? `${t.goles_penal} de penal`
        : t.goles_cabeza
          ? `${t.goles_cabeza} de cabeza`
          : "",
    },
    { texto: "Asistencias", valor: t.asistencias, detalle: "" },
    {
      texto: "G+A cada 90'",
      valor: ga90 === null ? "–" : ga90.toFixed(2).replace(".", ","),
      detalle: "",
    },
    {
      texto: "Remates",
      valor: t.remates,
      detalle: t.remates ? `${porcentaje(t.al_arco, t.remates)} al arco` : "",
    },
    { texto: "Situaciones claras", valor: t.situaciones, detalle: "" },
    { texto: "En jugadas dibujadas", valor: t.participaciones, detalle: "" },
    {
      texto: "Tarjetas",
      valor: t.amarillas + t.rojas,
      detalle: `${t.amarillas} amarillas · ${t.rojas} rojas`,
    },
  ];
  const zonas = conteoZonas();
  for (const l of t.lugares) {
    const z = zonaDe(l.punto);
    if (z) zonas[z]++;
  }
  const maxMin = Math.max(90, ...lista.map((p) => p.presencia?.minutos ?? 0));

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Estadísticas</h2>
        <div className="flex flex-wrap gap-3">
          <BotonPdf crear={() => informeJugador(jugadorId, { temporada_id: temporada, equipo_id: equipo })} />
          {temporadas.length > 1 && (
            <Selector
              value={temporada}
              onChange={(e) => setTemporada(e.target.value)}
              className="w-44"
            >
              <option value="">Todas las temporadas</option>
              {temporadas.map((id) => (
                <option key={id} value={id}>
                  {nombreDe("temporadas", id)?.nombre}
                </option>
              ))}
            </Selector>
          )}
          {equipos.length > 1 && (
            <Selector
              value={equipo}
              onChange={(e) => setEquipo(e.target.value)}
              className="w-44"
            >
              <option value="">Todos los equipos</option>
              {equipos.map((id) => (
                <option key={id} value={id}>
                  {nombreDe("equipos", id)?.nombre}
                </option>
              ))}
            </Selector>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
        {tiles.map((i) => (
          <div
            key={i.texto}
            className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
          >
            <div className="text-xl font-semibold tabular-nums text-slate-900">
              {i.valor}
            </div>
            <div className="text-[11px] leading-tight text-slate-500">
              {i.texto}
            </div>
            {i.detalle && (
              <div className="mt-0.5 text-[11px] leading-tight text-slate-400">
                {i.detalle}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta>
          <TituloSeccion>Desde dónde remata</TituloSeccion>
          <div className="p-4">
            {t.lugares.length ? (
              <>
                <Cancha
                  zonas={{ numeros: true }}
                  marcas={t.lugares.map((l) => ({
                    punto: l.punto,
                    color: COLOR_RESULTADO[l.resultado],
                    radio: l.resultado === "gol" ? 1.8 : 1.3,
                    titulo: NOMBRE_RESULTADO_REMATE[l.resultado],
                  }))}
                />
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  {Object.entries(COLOR_RESULTADO).map(([r, c]) => (
                    <span key={r} className="flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-slate-300"
                        style={{ background: c }}
                      />
                      {
                        NOMBRE_RESULTADO_REMATE[
                          r as keyof typeof COLOR_RESULTADO
                        ]
                      }
                    </span>
                  ))}
                  <span className="ml-auto">Ataca hacia la derecha →</span>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-400">
                No tiene remates marcados en la cancha.
              </p>
            )}
          </div>
        </Tarjeta>

        <CuandoRemata lista={lista} zonas={zonas} />
      </div>

      <Tarjeta>
        <TituloSeccion>Partido por partido</TituloSeccion>
        <Tabla
          columnas={[
            "Fecha",
            "Rival",
            "Resultado",
            "Minutos",
            { texto: "Goles", clase: "text-right" },
            { texto: "Asist.", clase: "text-right" },
            { texto: "Remates", clase: "text-right" },
            { texto: "Tarj.", clase: "text-right" },
          ]}
        >
          {lista.map((p) => (
            <FilaPartido
              key={p.partido_id + p.equipo_id}
              p={p}
              maxMin={maxMin}
            />
          ))}
        </Tabla>
      </Tarjeta>
    </div>
  );
}

/** Remates y goles por tramo de 15 minutos, y las zonas desde donde más remata. */
function CuandoRemata({
  lista,
  zonas,
}: {
  lista: PartidoDeJugador[];
  zonas: number[];
}) {
  const remates = Array(6).fill(0);
  const goles = Array(6).fill(0);
  for (const p of lista) {
    for (const x of p.stats.tramos) {
      remates[x.tramo]++;
      if (x.gol) goles[x.tramo]++;
    }
  }
  const max = Math.max(1, ...remates);
  const topZonas = zonas
    .map((v, z) => ({ z, v }))
    .filter((x) => x.z > 0 && x.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, 3);
  const total = zonas.reduce((a, b) => a + b, 0);
  return (
    <Tarjeta>
      <TituloSeccion>Cuándo remata</TituloSeccion>
      <div className="space-y-2 px-5 py-4">
        <div className="flex gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-200" /> Remates
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#16a34a]" /> Goles
          </span>
        </div>
        {TRAMOS.map((t, i) => (
          <div key={t} className="flex items-center gap-3 text-sm">
            <span className="w-16 shrink-0 text-xs text-slate-500 tabular-nums">
              {t}
            </span>
            <span className="relative h-5 flex-1 rounded bg-slate-50">
              <span
                className="absolute inset-y-0 left-0 rounded bg-sky-200"
                style={{ width: `${(remates[i] / max) * 100}%` }}
              />
              <span
                className="absolute inset-y-0 left-0 rounded bg-[#16a34a]"
                style={{ width: `${(goles[i] / max) * 100}%` }}
              />
            </span>
            <span className="w-20 shrink-0 text-right text-xs tabular-nums text-slate-600">
              {remates[i]}{" "}
              {goles[i] > 0 && (
                <b className="text-slate-900">
                  · {goles[i]} gol{goles[i] > 1 ? "es" : ""}
                </b>
              )}
            </span>
          </div>
        ))}
        {topZonas.length > 0 && (
          <p className="pt-3 text-sm text-slate-600">
            Remata más desde{" "}
            {topZonas.map((x, k) => (
              <span key={x.z}>
                {k > 0 && (k === topZonas.length - 1 ? " y " : ", ")}
                <b>la zona {x.z}</b> ({porcentaje(x.v, total)})
              </span>
            ))}
            .
          </p>
        )}
      </div>
    </Tarjeta>
  );
}

function FilaPartido({ p, maxMin }: { p: PartidoDeJugador; maxMin: number }) {
  const rival = nombreDe("equipos", p.rival_id);
  const s = p.stats;
  const pr = p.presencia;
  return (
    <tr>
      <Celda className="whitespace-nowrap tabular-nums">
        <Link to={`/partidos/${p.partido_id}`} className="hover:underline">
          {p.fecha ? formatoFecha(p.fecha) : "—"}
        </Link>
      </Celda>
      <Celda>
        <span className="flex items-center gap-2 whitespace-nowrap">
          <Escudo nombre={rival?.nombre ?? "?"} color={rival?.color ?? null} />
          {p.local ? "" : "@ "}
          {rival?.nombre}
        </span>
      </Celda>
      <Celda>
        <Resultado
          r={p.gf > p.gc ? "G" : p.gf === p.gc ? "E" : "P"}
          gf={p.gf}
          gc={p.gc}
        />
      </Celda>
      <Celda>
        {pr ? (
          <span
            className="flex items-center gap-2"
            title={pr.titular ? "Titular" : `Entró en el ${pr.desde}'`}
          >
            {/* Barra del partido: la parte verde es lo que estuvo en cancha */}
            <span className="relative h-2 w-20 rounded-full bg-slate-100">
              <span
                className={`absolute inset-y-0 rounded-full ${pr.titular ? "bg-cancha-600" : "bg-sky-500"}`}
                style={{
                  left: `${(pr.desde / maxMin) * 100}%`,
                  width: `${((pr.minutos ?? 0) / maxMin) * 100}%`,
                }}
              />
            </span>
            <span className="tabular-nums">{pr.minutos}'</span>
          </span>
        ) : (
          <span className="text-xs text-slate-400">sin alineación</span>
        )}
      </Celda>
      <Celda className="text-right font-semibold tabular-nums">
        {s.goles || ""}
      </Celda>
      <Celda className="text-right tabular-nums">{s.asistencias || ""}</Celda>
      <Celda className="text-right tabular-nums">{s.remates || ""}</Celda>
      <Celda className="text-right">
        {s.amarillas > 0 && (
          <span className="ml-0.5 inline-block h-3 w-2 rounded-[2px] bg-amber-400" />
        )}
        {s.amarillas > 1 && (
          <span className="ml-0.5 inline-block h-3 w-2 rounded-[2px] bg-amber-400" />
        )}
        {s.rojas > 0 && (
          <span className="ml-0.5 inline-block h-3 w-2 rounded-[2px] bg-red-600" />
        )}
      </Celda>
    </tr>
  );
}
