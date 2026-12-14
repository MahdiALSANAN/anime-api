/**
 * US EPA AQI from pollutant concentrations (µg/m³), per the EPA breakpoint tables.
 * Used only when a provider supplies concentrations but not an AQI value.
 */
type Bp = [cLow: number, cHigh: number, iLow: number, iHigh: number];

const PM25: Bp[] = [
  [0, 9.0, 0, 50],
  [9.1, 35.4, 51, 100],
  [35.5, 55.4, 101, 150],
  [55.5, 125.4, 151, 200],
  [125.5, 225.4, 201, 300],
  [225.5, 325.4, 301, 500],
];

const PM10: Bp[] = [
  [0, 54, 0, 50],
  [55, 154, 51, 100],
  [155, 254, 101, 150],
  [255, 354, 151, 200],
  [355, 424, 201, 300],
  [425, 604, 301, 500],
];

function sub(c: number, table: Bp[]): number {
  for (const [cl, ch, il, ih] of table) {
    if (c <= ch) return Math.round(((ih - il) / (ch - cl)) * (Math.max(c, cl) - cl) + il);
  }
  return 500;
}

export function usAqiFromConcentrations(pm25: number | null, pm10: number | null): number | null {
  const values: number[] = [];
  if (pm25 != null && pm25 >= 0) values.push(sub(Math.floor(pm25 * 10) / 10, PM25));
  if (pm10 != null && pm10 >= 0) values.push(sub(Math.floor(pm10), PM10));
  return values.length ? Math.max(...values) : null;
}
