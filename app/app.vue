<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import {
  CORRESPONDENCIAS_POR_LINEA,
  LINEAS_RED,
  MULTIPLICADORES_CIERRE,
  MULTIPLICADORES_ESCENARIO,
  RUTAS_ALTERNAS_POR_LINEA,
} from './data/contingencias';
import type { CriterioRuta, NivelAlerta, TipoCierre, TipoEscenario } from './types/simulador';

const lineaSeleccionadaId = ref<string>(LINEAS_RED[0].id);
const indiceInicio = ref<number>(11);
const indiceFin = ref<number>(19);

const hoyIso = new Date().toISOString().slice(0, 10);
const finIso = new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10);

const fechaInicio = ref<string>(hoyIso);
const fechaFin = ref<string>(finIso);

const escenarioSeleccionado = ref<TipoEscenario>('hora-pico');
const tipoCierreSeleccionado = ref<TipoCierre>('mantenimiento');
const capacidadOperativaPct = ref<number>(0);
const criterioRuta = ref<CriterioRuta>('todas');
const rutaElegidaId = ref<string>('');
const temaOscuro = ref<boolean>(true);
const mensajeCopia = ref<string>('');
const horaCdmx = ref<string>('');
const logoDisponible = ref<boolean>(true);

let intervaloReloj: ReturnType<typeof setInterval> | null = null;

function actualizarHoraCdmx() {
  try {
    horaCdmx.value = new Intl.DateTimeFormat('es-MX', {
      timeZone: 'America/Mexico_City',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    horaCdmx.value = '';
  }
}

onMounted(() => {
  actualizarHoraCdmx();
  intervaloReloj = setInterval(actualizarHoraCdmx, 1000);
});

onUnmounted(() => {
  if (intervaloReloj) clearInterval(intervaloReloj);
});

const lineaActual = computed(() => {
  return LINEAS_RED.find((item) => item.id === lineaSeleccionadaId.value) ?? LINEAS_RED[0];
});

watch(lineaSeleccionadaId, () => {
  const maxIdx = lineaActual.value.estaciones.length - 1;
  indiceInicio.value = 0;
  indiceFin.value = Math.min(3, maxIdx);
});

const rangoIndices = computed(() => {
  const maxIdx = lineaActual.value.estaciones.length - 1;
  const a = Math.max(0, Math.min(indiceInicio.value, maxIdx));
  const b = Math.max(0, Math.min(indiceFin.value, maxIdx));
  return {
    min: Math.min(a, b),
    max: Math.max(a, b),
  };
});

const estacionesConEstado = computed(() => {
  const { min, max } = rangoIndices.value;
  return lineaActual.value.estaciones.map((est, idx) => ({
    ...est,
    indice: idx,
    cerrada: idx >= min && idx <= max,
  }));
});

const estacionesCerradas = computed(() => {
  return estacionesConEstado.value.filter((e) => e.cerrada);
});

const tituloTramoPersonalizado = computed(() => {
  const ests = lineaActual.value.estaciones;
  const primera = ests[rangoIndices.value.min]?.nombre ?? '';
  const ultima = ests[rangoIndices.value.max]?.nombre ?? '';
  if (primera === ultima) return `Estacion ${primera}`;
  return `Tramo ${primera} - ${ultima}`;
});

const duracionDiasCierre = computed(() => {
  if (!fechaInicio.value || !fechaFin.value) return 1;
  const d1 = new Date(`${fechaInicio.value}T00:00:00`).getTime();
  const d2 = new Date(`${fechaFin.value}T00:00:00`).getTime();
  if (Number.isNaN(d1) || Number.isNaN(d2)) return 1;
  if (d2 < d1) return 1;
  return Math.floor((d2 - d1) / 86400000) + 1;
});

const factorLongitudTramo = computed(() => {
  const totalEstaciones = Math.max(1, lineaActual.value.estaciones.length);
  const proporcionTramo = estacionesCerradas.value.length / totalEstaciones;
  return 0.55 + proporcionTramo * 0.85;
});

const factorCapacidad = computed(() => {
  const proporcionCerrada = (100 - capacidadOperativaPct.value) / 100;
  return 0.45 + proporcionCerrada * 0.55;
});

const flujoEstimadoHora = computed(() => {
  const multEsc = MULTIPLICADORES_ESCENARIO[escenarioSeleccionado.value];
  const multCie = MULTIPLICADORES_CIERRE[tipoCierreSeleccionado.value];
  return Math.round(
    lineaActual.value.demandaBasePorHora *
      multEsc *
      multCie *
      factorLongitudTramo.value *
      factorCapacidad.value
  );
});

const nivelAfectacionGlobal = computed<NivelAlerta>(() => {
  if (
    flujoEstimadoHora.value >= 21000 ||
    (tipoCierreSeleccionado.value === 'incidencia' && escenarioSeleccionado.value === 'lluvia')
  ) {
    return 'critico';
  }
  if (flujoEstimadoHora.value >= 13500) {
    return 'alto';
  }
  return 'moderado';
});

const correspondenciasImpactadas = computed(() => {
  const base = CORRESPONDENCIAS_POR_LINEA[lineaActual.value.id] ?? [];
  const ajusteEscenario =
    escenarioSeleccionado.value === 'lluvia'
      ? 12
      : escenarioSeleccionado.value === 'hora-pico'
        ? 6
        : escenarioSeleccionado.value === 'valle'
          ? -8
          : -3;

  const ajusteCierre =
    tipoCierreSeleccionado.value === 'incidencia'
      ? 8
      : tipoCierreSeleccionado.value === 'obras-parciales'
        ? 4
        : 0;

  return base.map((item) => {
    const incrementoAjustado = Math.max(8, item.incrementoPorcentaje + ajusteEscenario + ajusteCierre);
    let nivelAlerta: NivelAlerta = 'moderado';
    if (incrementoAjustado >= 48) {
      nivelAlerta = 'critico';
    } else if (incrementoAjustado >= 33) {
      nivelAlerta = 'alto';
    }

    return {
      ...item,
      incrementoAjustado,
      nivelAlerta,
    };
  });
});

const rutasAlternasFiltradas = computed(() => {
  const base = RUTAS_ALTERNAS_POR_LINEA[lineaActual.value.id] ?? [];
  const factorTiempo =
    escenarioSeleccionado.value === 'lluvia'
      ? 1.25
      : escenarioSeleccionado.value === 'hora-pico'
        ? 1.15
        : escenarioSeleccionado.value === 'valle'
          ? 0.92
          : 1.0;

  const conTiempoAjustado = base.map((ruta) => ({
    ...ruta,
    tiempoAjustadoMin: Math.round(ruta.tiempoBaseMin * factorTiempo),
  }));

  if (criterioRuta.value === 'mismo-sistema') {
    return conTiempoAjustado.filter((r) => r.origenRed === 'Mismo sistema (STC Metro)');
  }
  if (criterioRuta.value === 'externo') {
    return conTiempoAjustado.filter((r) => r.origenRed === 'Transporte externo');
  }
  if (criterioRuta.value === 'rapida') {
    return [...conTiempoAjustado].sort((a, b) => a.tiempoAjustadoMin - b.tiempoAjustadoMin);
  }
  if (criterioRuta.value === 'pocos-trasbordos') {
    return [...conTiempoAjustado].sort(
      (a, b) => a.trasbordos - b.trasbordos || a.tiempoAjustadoMin - b.tiempoAjustadoMin
    );
  }
  return conTiempoAjustado;
});

watch(
  rutasAlternasFiltradas,
  (lista) => {
    if (lista.length === 0) {
      rutaElegidaId.value = '';
      return;
    }
    if (!lista.some((r) => r.id === rutaElegidaId.value)) {
      rutaElegidaId.value = lista[0].id;
    }
  },
  { immediate: true }
);

const rutaAlternaSeleccionada = computed(() => {
  const todas = RUTAS_ALTERNAS_POR_LINEA[lineaActual.value.id] ?? [];
  return (
    rutasAlternasFiltradas.value.find((r) => r.id === rutaElegidaId.value) ??
    todas.find((r) => r.id === rutaElegidaId.value) ??
    rutasAlternasFiltradas.value[0] ??
    null
  );
});

const resumenMarkdown = computed(() => {
  const nombresCerradas = estacionesCerradas.value
    .map((e) => `${e.nombre} (${e.demarcacion})`)
    .join(', ');
  const lineasCorr = correspondenciasImpactadas.value
    .map(
      (corr) =>
        `- **${corr.estacion}** (+${corr.incrementoAjustado}% · ${corr.nivelAlerta.toUpperCase()}): ${corr.notaOperativa}`
    )
    .join('\n');

  const alt = rutaAlternaSeleccionada.value;
  const bloqueAlternativaElegida = alt
    ? [
        `## Alternativa seleccionada para tomar`,
        `- **Ruta:** ${alt.nombre}`,
        `- **Tipo de red:** ${alt.origenRed} (${alt.enfoque})`,
        ...(alt.corredoresExternos?.length
          ? [`- **Rutas / medios externos:** ${alt.corredoresExternos.join(', ')}`]
          : []),
        `- **Trasbordos:** ${alt.trasbordos}${alt.apoyoCetram ? ` · **Apoyo:** ${alt.apoyoCetram}` : ''}`,
        `- **Pasos:**`,
        ...alt.pasos.map((p) => `  - ${p}`),
      ].join('\n')
    : '## Alternativa seleccionada para tomar\n- Ninguna alternativa seleccionada.';

  return [
    `# Reporte Operativo — Simulador de Cierres STC Metro CDMX`,
    ``,
    `- **Hora de referencia (CDMX):** ${horaCdmx.value || 'N/D'}`,
    `- **Linea y tramo:** ${lineaActual.value.linea} (${lineaActual.value.codigoLinea}) — ${tituloTramoPersonalizado.value}`,
    `- **Periodo del cierre:** del **${fechaInicio.value}** al **${fechaFin.value}** (${duracionDiasCierre.value} dia(s))`,
    `- **Escenario:** ${escenarioSeleccionado.value} · **Tipo de cierre:** ${tipoCierreSeleccionado.value}`,
    `- **Capacidad operativa en tramo:** ${capacidadOperativaPct.value}%`,
    `- **Flujo estimado impactado:** ${flujoEstimadoHora.toLocaleString('es-MX')} pasajeros/hora (Alerta: ${nivelAfectacionGlobal.value.toUpperCase()})`,
    `- **Estaciones cerradas (${estacionesCerradas.value.length}):** ${nombresCerradas || 'Ninguna'}`,
    ``,
    bloqueAlternativaElegida,
    ``,
    `## Correspondencias con mayor presion`,
    lineasCorr || '- Sin correspondencias registradas.',
  ].join('\n');
});

function escapaHtml(texto: string) {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function construirHtmlDetallado() {
  const nombresCerradas =
    estacionesCerradas.value.map((e) => `${e.nombre} (${e.demarcacion})`).join(', ') || 'Ninguna';
  const alt = rutaAlternaSeleccionada.value;

  const filasCorr = correspondenciasImpactadas.value
    .map(
      (corr) => `
      <tr>
        <td><strong>${escapaHtml(corr.estacion)}</strong></td>
        <td>${escapaHtml(corr.lineasEnlace.join(', '))}</td>
        <td>+${corr.incrementoAjustado}% (${escapaHtml(corr.nivelAlerta.toUpperCase())})</td>
        <td>${escapaHtml(corr.notaOperativa)}</td>
      </tr>`
    )
    .join('');

  const pasosHtml = alt
    ? alt.pasos.map((p) => `<li>${escapaHtml(p)}</li>`).join('')
    : '<li>Sin alternativa seleccionada.</li>';

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Resumen Detallado — Simulador de Cierres STC Metro CDMX</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #182028; margin: 28px; line-height: 1.45; }
  .encabezado { border-left: 6px solid #ff6b00; padding-left: 14px; margin-bottom: 20px; }
  .eyebrow { color: #d94e00; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; }
  h1 { margin: 4px 0; font-size: 20px; }
  h2 { font-size: 14px; color: #d94e00; border-bottom: 1px solid #dde3ea; padding-bottom: 4px; margin-top: 20px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 18px; background: #f6f8fb; padding: 12px 16px; border-radius: 8px; border: 1px solid #dde3ea; }
  .fila { font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12.5px; }
  th, td { border: 1px solid #dde3ea; padding: 8px; text-align: left; }
  th { background: #f6f8fb; }
  ol { margin: 6px 0; padding-left: 20px; font-size: 13px; }
</style>
</head>
<body>
  <div class="encabezado">
    <div class="eyebrow">SISTEMA DE TRANSPORTE COLECTIVO · CDMX</div>
    <h1>Resumen Detallado de Simulacion de Cierre Operativo</h1>
    <div>Generado: ${escapaHtml(horaCdmx.value || new Date().toLocaleString('es-MX'))}</div>
  </div>

  <h2>1. Parametros del tramo y periodo</h2>
  <div class="grid">
    <div class="fila"><strong>Linea:</strong> ${escapaHtml(lineaActual.value.linea)} (${escapaHtml(lineaActual.value.codigoLinea)})</div>
    <div class="fila"><strong>Tramo:</strong> ${escapaHtml(tituloTramoPersonalizado.value)}</div>
    <div class="fila"><strong>Periodo:</strong> Del ${escapaHtml(fechaInicio.value)} al ${escapaHtml(fechaFin.value)} (${duracionDiasCierre.value} dia(s))</div>
    <div class="fila"><strong>Alcaldias / municipios:</strong> ${escapaHtml(lineaActual.value.alcaldias.join(', '))}</div>
    <div class="fila"><strong>Escenario:</strong> ${escapaHtml(escenarioSeleccionado.value)}</div>
    <div class="fila"><strong>Tipo de cierre:</strong> ${escapaHtml(tipoCierreSeleccionado.value)}</div>
    <div class="fila"><strong>Capacidad en tramo:</strong> ${capacidadOperativaPct.value}%</div>
    <div class="fila"><strong>Flujo estimado impactado:</strong> ${flujoEstimadoHora.toLocaleString('es-MX')} pas./hora (${escapaHtml(nivelAfectacionGlobal.value.toUpperCase())})</div>
  </div>
  <p style="font-size: 13px;"><strong>Estaciones cerradas (${estacionesCerradas.value.length}):</strong> ${escapaHtml(nombresCerradas)}</p>

  <h2>2. Alternativa seleccionada para tomar</h2>
  ${
    alt
      ? `<p style="font-size: 13px;"><strong>Ruta:</strong> ${escapaHtml(alt.nombre)} — <em>${escapaHtml(alt.origenRed)}</em> (${escapaHtml(alt.enfoque)}) · ~${alt.tiempoAjustadoMin} min · ${alt.trasbordos} trasbordo(s)</p>
         ${alt.corredoresExternos?.length ? `<p style="font-size: 13px;"><strong>Rutas / medios externos:</strong> ${escapaHtml(alt.corredoresExternos.join(' · '))}</p>` : ''}
         ${alt.apoyoCetram ? `<p style="font-size: 13px;"><strong>Apoyo CETRAM / enlace:</strong> ${escapaHtml(alt.apoyoCetram)}</p>` : ''}
         <ol>${pasosHtml}</ol>`
      : '<p style="font-size: 13px;">Sin alternativa seleccionada.</p>'
  }

  <h2>3. Correspondencias bajo presion</h2>
  <table>
    <thead>
      <tr>
        <th>Estacion</th>
        <th>Lineas de enlace</th>
        <th>Incremento / Alerta</th>
        <th>Nota operativa</th>
      </tr>
    </thead>
    <tbody>${filasCorr}</tbody>
  </table>
</body>
</html>`;
}

function descargarWord() {
  const htmlDoc = construirHtmlDetallado();
  const blob = new Blob(['\ufeff', htmlDoc], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `resumen-stc-${lineaActual.value.id}-${fechaInicio.value}-a-${fechaFin.value}.doc`;
  enlace.click();
  URL.revokeObjectURL(url);
  mensajeCopia.value = 'Resumen detallado en Word (.doc) descargado.';
}

function descargarPdf() {
  const htmlDoc = construirHtmlDetallado();
  const ventana = window.open('', '_blank', 'width=900,height=700');
  if (!ventana) {
    mensajeCopia.value = 'Permite ventanas emergentes para exportar el PDF.';
    return;
  }
  ventana.document.open();
  ventana.document.write(htmlDoc);
  ventana.document.close();
  ventana.focus();
  setTimeout(() => {
    ventana.print();
  }, 250);
  mensajeCopia.value = 'Vista de impresion/PDF abierta (elige "Guardar como PDF").';
}

async function copiarResumen() {
  try {
    await navigator.clipboard.writeText(resumenMarkdown.value);
    mensajeCopia.value = 'Reporte copiado al portapapeles.';
  } catch {
    mensajeCopia.value = 'No se pudo copiar automaticamente.';
  }
}

function descargarResumenMd() {
  const blob = new Blob([resumenMarkdown.value], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `stc-cierre-${lineaActual.value.id}-${fechaInicio.value}-a-${fechaFin.value}.md`;
  enlace.click();
  URL.revokeObjectURL(url);
  mensajeCopia.value = 'Archivo .md descargado.';
}
</script>

<template>
  <div :class="['shell-stc', temaOscuro ? 'tema-oscuro' : 'tema-claro']">
    <main class="contenedor">
      <header class="topbar">
        <div class="marca">
          <img
            v-if="logoDisponible"
            src="/images/logo-stc.png"
            alt="Logo STC Metro"
            class="logo-stc-img"
            @error="logoDisponible = false"
          />
          <div v-else class="escudo-stc" aria-hidden="true">
            <span class="escudo-codigo">STC</span>
            <span class="escudo-sub">CDMX</span>
          </div>
          <div>
            <div class="eyebrow">SISTEMA DE TRANSPORTE COLECTIVO · CDMX</div>
            <h1>Simulador de Cierres Parciales y Tramos Fuera de Servicio</h1>
            <p class="subtitulo-header">
              Analisis de tramos por linea, periodos de afectacion, correspondencias y rutas alternas
            </p>
          </div>
        </div>

        <div class="estado-barra">
          <span v-if="horaCdmx" class="reloj-cdmx">CDMX {{ horaCdmx }}</span>
          <span :class="['pill-estado', `estado-${nivelAfectacionGlobal}`]">
            Impacto {{ nivelAfectacionGlobal }}
          </span>
          <button type="button" class="btn-tema" @click="temaOscuro = !temaOscuro">
            {{ temaOscuro ? 'Modo claro' : 'Modo oscuro' }}
          </button>
        </div>
      </header>

      <section class="panel-controles">
        <div class="campo">
          <label for="select-linea">1. Linea del Metro</label>
          <select id="select-linea" v-model="lineaSeleccionadaId">
            <option v-for="lineaItem in LINEAS_RED" :key="lineaItem.id" :value="lineaItem.id">
              {{ lineaItem.codigoLinea }} · {{ lineaItem.linea }} ({{ lineaItem.terminales }})
            </option>
          </select>
        </div>

        <div class="campo">
          <label for="select-inicio">2. Estacion inicial del cierre</label>
          <select id="select-inicio" v-model.number="indiceInicio">
            <option
              v-for="(est, idx) in lineaActual.estaciones"
              :key="`ini-${est.nombre}`"
              :value="idx"
            >
              {{ est.nombre }} — {{ est.demarcacion }}
            </option>
          </select>
        </div>

        <div class="campo">
          <label for="select-fin">3. Estacion final del cierre</label>
          <select id="select-fin" v-model.number="indiceFin">
            <option
              v-for="(est, idx) in lineaActual.estaciones"
              :key="`fin-${est.nombre}`"
              :value="idx"
            >
              {{ est.nombre }} — {{ est.demarcacion }}
            </option>
          </select>
        </div>

        <div class="campo">
          <label for="fecha-inicio">4. Del dia (inicio)</label>
          <input id="fecha-inicio" v-model="fechaInicio" type="date" />
        </div>

        <div class="campo">
          <label for="fecha-fin">5. Al dia (fin)</label>
          <input id="fecha-fin" v-model="fechaFin" type="date" />
        </div>

        <div class="campo">
          <label for="select-escenario">6. Escenario operativo</label>
          <select id="select-escenario" v-model="escenarioSeleccionado">
            <option value="hora-pico">Hora pico (x1.35)</option>
            <option value="lluvia">Lluvia intensa (x1.45)</option>
            <option value="valle">Horario valle (x0.85)</option>
            <option value="fin-de-semana">Fin de semana (x0.95)</option>
          </select>
        </div>

        <div class="campo">
          <label for="select-cierre">7. Tipo de contingencia</label>
          <select id="select-cierre" v-model="tipoCierreSeleccionado">
            <option value="mantenimiento">Mantenimiento programado</option>
            <option value="incidencia">Incidencia operativa</option>
            <option value="obras-parciales">Obras / intervencion parcial</option>
          </select>
        </div>

        <div class="campo">
          <div class="label-fila">
            <label for="rango-capacidad">8. Capacidad en tramo</label>
            <strong class="valor-rango">{{ capacidadOperativaPct }}%</strong>
          </div>
          <input
            id="rango-capacidad"
            v-model.number="capacidadOperativaPct"
            type="range"
            min="0"
            max="70"
            step="10"
          />
          <small class="ayuda-rango">0% = cierre total del rango elegido</small>
        </div>
      </section>

      <section class="metricas">
        <article class="tarjeta-metrica">
          <span class="etiqueta">Tramo y periodo seleccionado</span>
          <strong class="valor-texto">{{ tituloTramoPersonalizado }}</strong>
          <small>
            Del {{ fechaInicio }} al {{ fechaFin }} ({{ duracionDiasCierre }} dia(s))
          </small>
        </article>

        <article class="tarjeta-metrica">
          <span class="etiqueta">Flujo estimado impactado</span>
          <strong class="valor tabular">{{ flujoEstimadoHora.toLocaleString('es-MX') }}</strong>
          <small>pasajeros/hora · {{ estacionesCerradas.length }} estacion(es) cerrada(s)</small>
        </article>

        <article class="tarjeta-metrica">
          <span class="etiqueta">Alternativa elegida para tomar</span>
          <strong class="valor-texto">
            {{ rutaAlternaSeleccionada ? rutaAlternaSeleccionada.nombre : 'Sin seleccionar' }}
          </strong>
          <small v-if="rutaAlternaSeleccionada">
            {{ rutaAlternaSeleccionada.origenRed }} · ~{{ rutaAlternaSeleccionada.tiempoAjustadoMin }} min
          </small>
        </article>
      </section>

      <section class="bloque">
        <div class="cabecera-seccion">
          <div class="titulo-con-linea">
            <span class="badge-linea" :style="{ backgroundColor: lineaActual.colorHex }">
              {{ lineaActual.codigoLinea }}
            </span>
            <div>
              <h2>Corredor de {{ lineaActual.linea }} — {{ tituloTramoPersonalizado }}</h2>
              <small>Alcaldias / municipios: {{ lineaActual.alcaldias.join(', ') }} · Estaciones resaltadas en cierre</small>
            </div>
          </div>
        </div>

        <div class="corredor-estaciones">
          <div
            v-for="est in estacionesConEstado"
            :key="est.nombre"
            :class="['nodo-estacion', est.cerrada ? 'nodo-cerrado' : 'nodo-abierto']"
          >
            <div class="nodo-top">
              <span class="punto-linea" :style="{ borderColor: lineaActual.colorHex }"></span>
              <strong>{{ est.nombre }}</strong>
            </div>
            <div class="nodo-meta">
              <span class="tag-demarcacion">{{ est.demarcacion }}</span>
              <span :class="est.cerrada ? 'tag-cerrada' : 'tag-abierta'">
                {{ est.cerrada ? 'Cerrada en simulacion' : 'Operativa' }}
              </span>
              <span v-if="est.esCorrespondencia" class="tag-corr">
                Enlace: {{ est.enlaces?.join(', ') }}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section class="grid-dos">
        <article class="bloque">
          <div class="cabecera-seccion filtros-rutas">
            <h2>Elige que alternativa tomar</h2>
            <div class="chips-filtro">
              <button
                type="button"
                :class="['chip', criterioRuta === 'todas' && 'chip-activo']"
                @click="criterioRuta = 'todas'"
              >
                Todas
              </button>
              <button
                type="button"
                :class="['chip', criterioRuta === 'mismo-sistema' && 'chip-activo']"
                @click="criterioRuta = 'mismo-sistema'"
              >
                Mismo sistema (STC)
              </button>
              <button
                type="button"
                :class="['chip', criterioRuta === 'externo' && 'chip-activo']"
                @click="criterioRuta = 'externo'"
              >
                Transporte externo
              </button>
              <button
                type="button"
                :class="['chip', criterioRuta === 'rapida' && 'chip-activo']"
                @click="criterioRuta = 'rapida'"
              >
                Menor tiempo
              </button>
              <button
                type="button"
                :class="['chip', criterioRuta === 'pocos-trasbordos' && 'chip-activo']"
                @click="criterioRuta = 'pocos-trasbordos'"
              >
                Menos trasbordos
              </button>
            </div>
          </div>

          <div v-if="rutasAlternasFiltradas.length === 0" class="vacio">
            No hay rutas que coincidan con este filtro.
          </div>

          <div v-else class="lista-tarjetas">
            <div
              v-for="ruta in rutasAlternasFiltradas"
              :key="ruta.id"
              :class="['item-ruta', rutaElegidaId === ruta.id && 'item-ruta-elegida']"
              @click="rutaElegidaId = ruta.id"
            >
              <div class="item-cabecera">
                <label class="radio-ruta">
                  <input
                    type="radio"
                    name="alternativa-elegida"
                    :value="ruta.id"
                    v-model="rutaElegidaId"
                  />
                  <strong>{{ ruta.nombre }}</strong>
                </label>
                <span class="meta-ruta tabular">
                  ~{{ ruta.tiempoAjustadoMin }} min · {{ ruta.trasbordos }} trasbordo(s)
                </span>
              </div>
              <div class="submeta-ruta">
                <span
                  :class="[
                    'tag-red',
                    ruta.origenRed === 'Transporte externo' ? 'red-externa' : 'red-stc',
                  ]"
                >
                  {{ ruta.origenRed }}
                </span>
                <span class="enfoque">{{ ruta.enfoque }}</span>
                <span v-if="ruta.apoyoCetram" class="tag-cetram">{{ ruta.apoyoCetram }}</span>
                <span v-if="rutaElegidaId === ruta.id" class="tag-elegida">Elegida</span>
              </div>
              <p v-if="ruta.corredoresExternos?.length" class="corredores-externos">
                Rutas / medios externos: {{ ruta.corredoresExternos.join(' · ') }}
              </p>
              <ol class="pasos">
                <li v-for="(paso, i) in ruta.pasos" :key="i">{{ paso }}</li>
              </ol>
            </div>
          </div>
        </article>

        <article class="bloque">
          <div class="cabecera-seccion">
            <h2>Correspondencias bajo presion</h2>
          </div>
          <div class="lista-tarjetas">
            <div
              v-for="corr in correspondenciasImpactadas"
              :key="corr.estacion"
              :class="['item-alerta', `alerta-${corr.nivelAlerta}`]"
            >
              <div class="item-cabecera">
                <strong>{{ corr.estacion }}</strong>
                <span class="badge-alerta tabular">
                  +{{ corr.incrementoAjustado }}% · {{ corr.nivelAlerta }}
                </span>
              </div>
              <p class="enlaces">Lineas de enlace: {{ corr.lineasEnlace.join(' · ') }}</p>
              <p class="descripcion">{{ corr.notaOperativa }}</p>
            </div>
          </div>
        </article>
      </section>

      <section class="bloque exportar">
        <div class="acciones-cabecera">
          <div>
            <h2>Resumen detallado y reportes descargables</h2>
            <small>Descarga el resumen detallado en Word (.doc) o PDF, o exporta en Markdown (.md)</small>
          </div>
          <div class="botones">
            <button type="button" class="btn btn-primario" @click="descargarWord">
              Descargar Word (.doc)
            </button>
            <button type="button" class="btn btn-primario" @click="descargarPdf">
              Descargar PDF
            </button>
            <button type="button" class="btn" @click="copiarResumen">Copiar .md</button>
            <button type="button" class="btn" @click="descargarResumenMd">
              Descargar .md
            </button>
          </div>
        </div>
        <p v-if="mensajeCopia" class="aviso-copia">{{ mensajeCopia }}</p>
        <pre class="preview-md">{{ resumenMarkdown }}</pre>
      </section>
    </main>
  </div>
</template>

<style scoped>
.shell-stc {
  min-height: 100vh;
  font-family: 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.tema-oscuro {
  --bg-app: #0f1317;
  --bg-card: #171c22;
  --bg-soft: #1f262e;
  --border-color: #2d3642;
  --text-main: #f4f6f8;
  --text-muted: #9aa7b6;
  --code-bg: #0b0e11;
  --shadow-card: 0 8px 24px rgba(0, 0, 0, 0.28);
}

.tema-claro {
  --bg-app: #eef2f6;
  --bg-card: #ffffff;
  --bg-soft: #f6f8fb;
  --border-color: #d6dee8;
  --text-main: #141b22;
  --text-muted: #526071;
  --code-bg: #141b22;
  --shadow-card: 0 6px 18px rgba(20, 27, 34, 0.06);
}

.shell-stc {
  background-color: var(--bg-app);
  color: var(--text-main);
}

.tabular {
  font-variant-numeric: tabular-nums;
}

.contenedor {
  max-width: 1180px;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 3.5rem;
}

.topbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1.35rem;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-left: 6px solid #ff6b00;
  border-radius: 16px;
  padding: 1.45rem 1.6rem;
  margin-bottom: 1.25rem;
  box-shadow: var(--shadow-card);
}

.marca {
  display: flex;
  align-items: center;
  gap: 1.4rem;
}

.logo-stc-img {
  width: 132px;
  height: 132px;
  object-fit: contain;
  border-radius: 18px;
  background: var(--bg-soft);
  border: 1px solid var(--border-color);
  padding: 10px;
  flex-shrink: 0;
}

.escudo-stc {
  width: 132px;
  height: 132px;
  border-radius: 18px;
  background: linear-gradient(145deg, #ff791a, #d94e00);
  color: #ffffff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 18px rgba(232, 93, 4, 0.35);
  flex-shrink: 0;
}

.escudo-codigo {
  font-weight: 900;
  font-size: 2.2rem;
  line-height: 1;
  letter-spacing: 0.05em;
}

.escudo-sub {
  font-weight: 700;
  font-size: 0.95rem;
  letter-spacing: 0.14em;
  margin-top: 0.3rem;
  opacity: 0.92;
}

.eyebrow {
  font-size: 0.74rem;
  font-weight: 800;
  letter-spacing: 0.09em;
  color: #ff6b00;
  margin-bottom: 0.25rem;
}

h1 {
  margin: 0;
  font-size: 1.55rem;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.01em;
}

.subtitulo-header {
  margin: 0.32rem 0 0;
  font-size: 0.86rem;
  color: var(--text-muted);
}

.estado-barra {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.reloj-cdmx {
  font-size: 0.82rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  padding: 0.38rem 0.7rem;
  border-radius: 8px;
  background: var(--bg-soft);
  border: 1px solid var(--border-color);
}

.pill-estado {
  font-size: 0.76rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 0.38rem 0.75rem;
  border-radius: 999px;
}

.estado-critico {
  background: rgba(220, 38, 38, 0.16);
  color: #f87171;
  border: 1px solid rgba(220, 38, 38, 0.45);
}

.estado-alto {
  background: rgba(217, 119, 6, 0.16);
  color: #fbbf24;
  border: 1px solid rgba(217, 119, 6, 0.45);
}

.estado-moderado {
  background: rgba(37, 99, 235, 0.16);
  color: #60a5fa;
  border: 1px solid rgba(37, 99, 235, 0.45);
}

.tema-claro .estado-critico {
  color: #b91c1c;
}

.tema-claro .estado-alto {
  color: #b45309;
}

.tema-claro .estado-moderado {
  color: #1d4ed8;
}

.btn-tema {
  padding: 0.44rem 0.88rem;
  border-radius: 8px;
  border: 1px solid #ff6b00;
  background: #ff6b00;
  color: #ffffff;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.1s ease;
}

.btn-tema:hover {
  background: #e85d04;
}

.panel-controles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1rem;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 14px;
  padding: 1.2rem;
  margin-bottom: 1.25rem;
  box-shadow: var(--shadow-card);
}

.campo {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.label-fila {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.valor-rango {
  color: #ff6b00;
  font-size: 0.88rem;
  font-variant-numeric: tabular-nums;
}

label {
  font-size: 0.83rem;
  font-weight: 700;
  color: var(--text-main);
}

select,
input[type='date'] {
  padding: 0.56rem 0.72rem;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-soft);
  color: var(--text-main);
  font-size: 0.88rem;
  outline: none;
}

select:focus,
input[type='date']:focus {
  border-color: #ff6b00;
}

input[type='range'] {
  accent-color: #ff6b00;
  cursor: pointer;
}

.ayuda-rango {
  color: var(--text-muted);
  font-size: 0.75rem;
}

.metricas {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.tarjeta-metrica {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-top: 3px solid #ff6b00;
  border-radius: 14px;
  padding: 1.05rem 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  box-shadow: var(--shadow-card);
}

.etiqueta {
  font-size: 0.78rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-muted);
  font-weight: 700;
}

.valor {
  font-size: 1.8rem;
  font-weight: 800;
  line-height: 1.1;
}

.valor-texto {
  font-size: 1.04rem;
  font-weight: 800;
  line-height: 1.3;
}

small {
  color: var(--text-muted);
  font-size: 0.8rem;
}

.bloque {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 14px;
  padding: 1.25rem;
  margin-bottom: 1.25rem;
  box-shadow: var(--shadow-card);
}

.cabecera-seccion {
  margin-bottom: 0.95rem;
}

.titulo-con-linea {
  display: flex;
  align-items: center;
  gap: 0.8rem;
}

.badge-linea {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  color: #ffffff;
  font-weight: 900;
  font-size: 0.95rem;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.22);
}

h2 {
  margin: 0;
  font-size: 1.12rem;
  font-weight: 800;
}

.corredor-estaciones {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
  gap: 0.65rem;
}

.nodo-estacion {
  background: var(--bg-soft);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 0.72rem 0.82rem;
  transition: transform 0.12s ease, border-color 0.15s ease;
}

.nodo-cerrado {
  border-color: #ff6b00;
  background: rgba(255, 107, 0, 0.08);
}

.nodo-top {
  display: flex;
  align-items: center;
  gap: 0.48rem;
  margin-bottom: 0.35rem;
  font-size: 0.88rem;
}

.punto-linea {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 3px solid #ff6b00;
  background: var(--bg-card);
  flex-shrink: 0;
}

.nodo-meta {
  display: flex;
  flex-direction: column;
  gap: 0.24rem;
}

.tag-demarcacion {
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--text-muted);
}

.tag-cerrada {
  font-size: 0.74rem;
  font-weight: 800;
  color: #ff6b00;
}

.tag-abierta {
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--text-muted);
}

.tag-corr {
  font-size: 0.73rem;
  color: var(--text-muted);
}

.grid-dos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  gap: 1.25rem;
}

.lista-tarjetas {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.item-alerta,
.item-ruta {
  background: var(--bg-soft);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 0.88rem 0.98rem;
}

.item-ruta {
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.item-ruta-elegida {
  border-color: #ff6b00;
  box-shadow: inset 0 0 0 1px rgba(255, 107, 0, 0.45);
}

.radio-ruta {
  display: flex;
  align-items: center;
  gap: 0.48rem;
  cursor: pointer;
}

.radio-ruta input[type='radio'] {
  accent-color: #ff6b00;
  cursor: pointer;
}

.alerta-critico {
  border-left: 4px solid #ef4444;
}

.alerta-alto {
  border-left: 4px solid #f59e0b;
}

.alerta-moderado {
  border-left: 4px solid #3b82f6;
}

.item-cabecera {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.6rem;
  margin-bottom: 0.35rem;
}

.badge-alerta,
.meta-ruta {
  font-size: 0.78rem;
  font-weight: 800;
  color: #ff6b00;
  white-space: nowrap;
}

.enlaces,
.descripcion {
  margin: 0.2rem 0 0;
  font-size: 0.86rem;
  color: var(--text-muted);
}

.descripcion {
  color: var(--text-main);
  margin-top: 0.35rem;
}

.filtros-rutas {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.chips-filtro {
  display: flex;
  flex-wrap: wrap;
  gap: 0.42rem;
}

.chip {
  padding: 0.32rem 0.68rem;
  border-radius: 999px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-muted);
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.chip-activo {
  background: #ff6b00;
  border-color: #ff6b00;
  color: #ffffff;
}

.submeta-ruta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-bottom: 0.42rem;
}

.tag-red,
.enfoque,
.tag-cetram,
.tag-elegida {
  font-size: 0.74rem;
  font-weight: 700;
  padding: 0.18rem 0.52rem;
  border-radius: 6px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  color: var(--text-muted);
}

.red-stc {
  border-color: rgba(255, 107, 0, 0.55);
  color: #ff6b00;
}

.red-externa {
  border-color: rgba(16, 185, 129, 0.55);
  color: #10b981;
}

.tag-elegida {
  border-color: #ff6b00;
  color: #ff6b00;
}

.corredores-externos {
  margin: 0.25rem 0 0.42rem;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-muted);
}

.pasos {
  margin: 0.35rem 0 0;
  padding-left: 1.15rem;
  font-size: 0.87rem;
  line-height: 1.45;
}

.vacio {
  padding: 1rem;
  border-radius: 10px;
  background: var(--bg-soft);
  color: var(--text-muted);
  font-size: 0.88rem;
}

.acciones-cabecera {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.8rem;
}

.botones {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.btn {
  padding: 0.54rem 0.95rem;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-soft);
  color: var(--text-main);
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-primario {
  background: #ff6b00;
  border-color: #ff6b00;
  color: #ffffff;
}

.btn-primario:hover {
  background: #e85d04;
}

.aviso-copia {
  margin: 0 0 0.65rem;
  font-size: 0.85rem;
  font-weight: 700;
  color: #10b981;
}

.preview-md {
  margin: 0;
  padding: 1rem;
  border-radius: 10px;
  background: var(--code-bg);
  color: #f3f5f7;
  border: 1px solid var(--border-color);
  font-size: 0.82rem;
  line-height: 1.48;
  overflow-x: auto;
  white-space: pre-wrap;
}
</style>
