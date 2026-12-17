# Simulador de Cierres Parciales y Tramos Fuera de Servicio — STC Metro CDMX

## Para que es el proyecto

Este proyecto es una aplicacion web interactiva para simular cierres parciales, mantenimientos, incidencias operativas o tramos fuera de servicio en el **Sistema de Transporte Colectivo (STC) Metro de la Ciudad de Mexico**.

Permite analizar el impacto de un cierre en un tramo y periodo especificos mediante:
- Seleccion de cualquiera de las **12 lineas** (`L1`, `L2`, `L3`, `L4`, `L5`, `L6`, `L7`, `L8`, `L9`, `L12`, `LA` y `LB`) y definicion de estacion inicial y final.
- Visualizacion estacion por estacion del corredor, indicando cuales estan cerradas o operativas, sus correspondencias y la **alcaldia o municipio** correspondiente.
- Configuracion de fechas de inicio y fin, escenario operativo (`hora-pico`, `lluvia`, `valle`, `fin-de-semana`), tipo de contingencia (`mantenimiento`, `incidencia`, `obras-parciales`) y porcentaje de capacidad operativa en el tramo.
- Estimacion en tiempo real del flujo de pasajeros impactado por hora, nivel de alerta (`moderado`, `alto`, `critico`) y presion en estaciones de correspondencia.
- Consulta y seleccion de rutas alternas clasificadas entre **Mismo sistema (STC Metro)** y **Transporte externo** (RTP, Metrobus, Trolebus, Cablebus, Mexibus, Tren Suburbano o CETRAM), con filtros por tipo de red, menor tiempo o menos trasbordos.
- Generacion y descarga de reportes detallados en **Word (`.doc`)**, **PDF** (via vista de impresion) y **Markdown (`.md`)**, ademas de copiado rapido y alternancia entre modo oscuro y modo claro.

## Lenguaje y tecnologias usadas

- **Lenguaje principal:** **TypeScript** (tipado estatico para modelos de datos, estados reactivos y calculos de simulacion).
- **Marcado y estilos:** **HTML5** y **CSS3** (variables CSS para modo oscuro y claro, diseno responsivo y numeros tabulares).
- **Framework frontend:** **Nuxt 3** y **Vue 3** (Composition API con `<script setup lang="ts">`, propiedades computadas y observadores).
- **Entorno y control de versiones:** **Node.js / npm**, **Git** y **GitHub**.

## Explicacion del codigo

El proyecto esta organizado de forma modular dentro de la carpeta `app/`:

- **`app/types/simulador.ts`**: Define los tipos y contratos de datos en TypeScript, como `TipoEscenario`, `TipoCierre`, `NivelAlerta`, `CriterioRuta`, `OrigenRuta`, `EstacionLinea`, `LineaRed`, `ImpactoCorrespondencia` y `RutaAlterna`.
- **`app/data/contingencias.ts`**: Contiene el catalogo base de las 12 lineas con sus estaciones, alcaldias o municipios y correspondencias, asi como los multiplicadores por escenario y tipo de contingencia, las alertas en nodos de enlace y las rutas alternas por linea (distinguiendo entre rutas del mismo sistema STC y transporte externo).
- **`app/app.vue`**: Implementa la interfaz y la logica principal del simulador:
  - Gestiona el estado reactivo de linea, rango de estaciones, fechas, escenario, tipo de cierre, capacidad operativa, filtro y seleccion de ruta alterna, tema visual y reloj en zona horaria `America/Mexico_City`.
  - Calcula de forma reactiva las estaciones cerradas, duracion en dias, flujo estimado por hora, nivel de alerta global, incremento porcentual en correspondencias y tiempos estimados de rutas alternas.
  - Construye el reporte en Markdown (`resumenMarkdown`) y el documento detallado (`construirHtmlDetallado`) para descargarlo en `.doc`, exportarlo a PDF o copiarlo al portapapeles.
- **`public/images/logo-stc.png`**: Logotipo institucional utilizado en el encabezado de la aplicacion.
