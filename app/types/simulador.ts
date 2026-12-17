export type TipoEscenario = 'hora-pico' | 'valle' | 'lluvia' | 'fin-de-semana';

export type TipoCierre = 'mantenimiento' | 'incidencia' | 'obras-parciales';

export type NivelAlerta = 'moderado' | 'alto' | 'critico';

export type CriterioRuta = 'todas' | 'mismo-sistema' | 'externo' | 'rapida' | 'pocos-trasbordos';

export type OrigenRuta = 'Mismo sistema (STC Metro)' | 'Transporte externo';

export interface EstacionLinea {
  nombre: string;
  demarcacion: string;
  esCorrespondencia?: boolean;
  enlaces?: string[];
}

export interface LineaRed {
  id: string;
  linea: string;
  codigoLinea: string;
  colorHex: string;
  terminales: string;
  alcaldias: string[];
  estaciones: EstacionLinea[];
  demandaBasePorHora: number;
}

export interface ImpactoCorrespondencia {
  estacion: string;
  lineasEnlace: string[];
  incrementoPorcentaje: number;
  nivelAlerta: NivelAlerta;
  notaOperativa: string;
}

export interface RutaAlterna {
  id: string;
  nombre: string;
  origenRed: OrigenRuta;
  enfoque: 'Linea paralela' | 'Desvio anticipado' | 'Apoyo superficial';
  corredoresExternos?: string[];
  tiempoBaseMin: number;
  trasbordos: number;
  apoyoCetram?: string;
  pasos: string[];
}
