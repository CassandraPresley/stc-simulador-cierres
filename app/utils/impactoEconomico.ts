export interface ParametrosImpacto {
  flujoHoraBase: number
  porcentajeCierre: number
  horasCierre: number
  retrasoPromedioMin: number
  capacidadUnidadRtp: number
  cicloRtpMin: number
  factorOcupacionRtp: number
  costoHoraUnidadRtpMxn: number
  valorHoraPersonaMxn: number
  consumoTraccionKwhPorHora: number
  equivalenteRtpKwhPorUnidadHora: number
}

export interface ResultadoImpacto {
  pasajerosAfectados: number
  horasPersonaPerdidas: number
  unidadesRtpRequeridas: number
  costoOperativoRtpMxn: number
  costoTiempoSocialMxn: number
  impactoTotalMxn: number
  deltaEnergiaKwh: number
}

export const SUPUESTOS_IMPACT_DEFAULT: ParametrosImpacto = {
  flujoHoraBase: 14000,
  porcentajeCierre: 1,
  horasCierre: 2,
  retrasoPromedioMin: 25,
  capacidadUnidadRtp: 80,
  cicloRtpMin: 40,
  factorOcupacionRtp: 0.85,
  costoHoraUnidadRtpMxn: 800,
  valorHoraPersonaMxn: 65,
  consumoTraccionKwhPorHora: 1200,
  equivalenteRtpKwhPorUnidadHora: 95,
}

export function calcularImpactoEconomico(
  params: ParametrosImpacto,
): ResultadoImpacto {
  const horas = Math.max(0, params.horasCierre)
  const cierre = Math.min(1, Math.max(0, params.porcentajeCierre))
  const flujoBase = Math.max(0, params.flujoHoraBase)

  const pasajerosAfectados = Math.round(flujoBase * cierre * horas)
  const horasPersonaPerdidas = Number(
    ((pasajerosAfectados * Math.max(0, params.retrasoPromedioMin)) / 60).toFixed(1),
  )

  const viajesPorHora = Math.max(0.1, 60 / Math.max(1, params.cicloRtpMin))
  const capacidadEfectivaHora = Math.max(
    1,
    params.capacidadUnidadRtp * Math.min(1, Math.max(0.1, params.factorOcupacionRtp)) * viajesPorHora,
  )
  const unidadesRtpRequeridas =
    pasajerosAfectados === 0
      ? 0
      : Math.ceil((flujoBase * cierre) / capacidadEfectivaHora)

  const costoOperativoRtpMxn = Math.round(
    unidadesRtpRequeridas * horas * Math.max(0, params.costoHoraUnidadRtpMxn),
  )
  const costoTiempoSocialMxn = Math.round(
    horasPersonaPerdidas * Math.max(0, params.valorHoraPersonaMxn),
  )
  const impactoTotalMxn = costoOperativoRtpMxn + costoTiempoSocialMxn

  const energiaTraccionEvitada = params.consumoTraccionKwhPorHora * horas * cierre
  const energiaRtpDesvio =
    unidadesRtpRequeridas * horas * params.equivalenteRtpKwhPorUnidadHora
  const deltaEnergiaKwh = Math.round(energiaRtpDesvio - energiaTraccionEvitada)

  return {
    pasajerosAfectados,
    horasPersonaPerdidas,
    unidadesRtpRequeridas,
    costoOperativoRtpMxn,
    costoTiempoSocialMxn,
    impactoTotalMxn,
    deltaEnergiaKwh,
  }
}
