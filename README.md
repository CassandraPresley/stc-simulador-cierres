# Simulador de Cierres Parciales y Tramos Fuera de Servicio — STC Metro CDMX

## Para que es el proyecto

Aplicacion web interactiva para simular cierres parciales, mantenimientos, incidencias operativas o tramos fuera de servicio en el **Sistema de Transporte Colectivo (STC) Metro de la Ciudad de Mexico**.

Incluye:
- Seleccion de las **12 lineas** (`L1`, `L2`, `L3`, `L4`, `L5`, `L6`, `L7`, `L8`, `L9`, `L12`, `LA` y `LB`) y definicion de estacion inicial y final.
- Visualizacion estacion por estacion con su estado operativo, correspondencias y **alcaldia o municipio**.
- Configuracion de fechas de inicio y fin, escenario operativo (`hora-pico`, `lluvia`, `valle`, `fin-de-semana`), tipo de contingencia (`mantenimiento`, `incidencia`, `obras-parciales`) y porcentaje de capacidad operativa.
- Calculo en tiempo real del flujo estimado de pasajeros por hora, nivel de alerta (`moderado`, `alto`, `critico`) y presion en correspondencias.
- Rutas alternas clasificadas en **Mismo sistema (STC Metro)** y **Transporte externo** (RTP, Metrobus, Trolebus, Cablebus, Mexibus, Tren Suburbano o CETRAM), con filtros y seleccion de alternativa.
- Descarga de resumen detallado en **Word (`.doc`)**, **PDF** y **Markdown (`.md`)**, copiado al portapapeles y alternancia entre modo oscuro y claro.

## Lenguaje y tecnologias usadas

- **Lenguaje principal:** **TypeScript** para tipado de modelos, estados reactivos y calculos.
- **Interfaz y estilos:** **HTML5** y **CSS3** (variables para modo oscuro y claro, diseno responsivo y numeros tabulares).
- **Framework:** **Nuxt 3** y **Vue 3** (`<script setup lang="ts">`, propiedades computadas y observadores).
- **Control de versiones:** **Git** y **GitHub**.

## Explicacion del codigo

- **`app/types/simulador.ts`**: Define los tipos en TypeScript (`EstacionLinea`, `LineaRed`, `ImpactoCorrespondencia`, `RutaAlterna`, escenarios, tipos de cierre, alertas y filtros).
- **`app/data/contingencias.ts`**: Contiene las 12 lineas con sus estaciones, alcaldias o municipios y correspondencias, ademas de los multiplicadores, alertas en transbordos y rutas alternas por linea.
- **`app/app.vue`**: Maneja los controles interactivos, el calculo en tiempo real del impacto, el reloj de CDMX, los temas claro/oscuro y la generacion/descarga de reportes en `.doc`, PDF y `.md`.
- **`public/images/logo-stc.png`**: Logotipo mostrado en el encabezado del simulador.
