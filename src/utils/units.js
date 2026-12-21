export const cmToMm = (cm) => cm * 10
export const mmToCm = (mm) => mm / 10
export const mmToPt = (mm) => mm * 72 / 25.4
export const ptToMm = (pt) => pt * 25.4 / 72
export const formatNumber = (value, digits = 1) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: digits }).format(value)
