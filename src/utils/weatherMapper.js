/**
 * Mapeo de códigos WMO (World Meteorological Organization)
 * https://open-meteo.com/en/docs
 *
 * Agrupación de condiciones climáticas basada en la tabla WMO:
 *   0        → Clear
 *   1–3      → Cloudy
 *   45, 48   → Foggy
 *   51–55    → Drizzle
 *   56–57    → Freezing Drizzle
 *   61–65    → Rainy
 *   66–67    → Freezing Rain
 *   71–77    → Snowy
 *   80–82    → Showers
 *   85–86    → Snow Showers
 *   95–99    → Stormy
 */

/**
 * Descripción individual de cada código WMO (sin agrupar).
 */
export function mapWeatherCode(code) {
  const codes = {
    0: "Despejado",
    1: "Mayormente despejado",
    2: "Parcialmente nublado",
    3: "Nublado",
    45: "Niebla",
    48: "Niebla con escarcha",
    51: "Llovizna ligera",
    53: "Llovizna moderada",
    55: "Llovizna densa",
    56: "Llovizna helada ligera",
    57: "Llovizna helada densa",
    61: "Lluvia ligera",
    63: "Lluvia moderada",
    65: "Lluvia fuerte",
    66: "Lluvia helada ligera",
    67: "Lluvia helada fuerte",
    71: "Nieve ligera",
    73: "Nieve moderada",
    75: "Nieve fuerte",
    77: "Granos de nieve",
    80: "Chubascos ligeros",
    81: "Chubascos moderados",
    82: "Chubascos violentos",
    85: "Chubascos de nieve ligeros",
    86: "Chubascos de nieve fuertes",
    95: "Tormenta",
    96: "Tormenta con granizo ligero",
    99: "Tormenta con granizo fuerte"
  };

  return codes[code] || "Condición desconocida";
}

/**
 * Agrupa un código WMO en una condición general (condition).
 * Los rangos se definen según la tabla WMO de Open-Meteo:
 *
 * | Rango    | Grupo            |
 * |----------|------------------|
 * | 0        | Clear            |
 * | 1–3      | Cloudy           |
 * | 45, 48   | Foggy            |
 * | 51–55    | Drizzle          |
 * | 56–57    | Freezing Drizzle |
 * | 61–65    | Rainy            |
 * | 66–67    | Freezing Rain    |
 * | 71–77    | Snowy            |
 * | 80–82    | Showers          |
 * | 85–86    | Snow Showers     |
 * | 95–99    | Stormy           |
 */
export function mapWeatherCondition(code) {
  if (code === 0) return "Clear";
  if (code >= 1 && code <= 3) return "Cloudy";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 55) return "Drizzle";
  if (code >= 56 && code <= 57) return "Freezing Drizzle";
  if (code >= 61 && code <= 65) return "Rainy";
  if (code >= 66 && code <= 67) return "Freezing Rain";
  if (code >= 71 && code <= 77) return "Snowy";
  if (code >= 80 && code <= 82) return "Showers";
  if (code >= 85 && code <= 86) return "Snow Showers";
  if (code >= 95 && code <= 99) return "Stormy";

  return "Unknown";
}
