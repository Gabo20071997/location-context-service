/**
 * Calcula el Outdoor Score (1-10) y genera un contexto para el Agente IA.
 *
 * Metodología de puntuación (sistema sustractivo):
 *   Se parte de 10 (condiciones perfectas) y se restan puntos según:
 *
 *   1. Temperatura (ideal: 15°C – 26°C)
 *      - < 0°C  → -4 | < 10°C → -2 | > 35°C → -4 | > 30°C → -2
 *
 *   2. Viento (ideal: < 15 km/h)
 *      - > 50 km/h → -4 | > 30 km/h → -2
 *
 *   3. Condición climática (usa la agrupación WMO del punto 3.3)
 *      - Clear / Cloudy         → 0  (sin penalización)
 *      - Foggy                  → -1 (visibilidad reducida)
 *      - Drizzle                → -2 (llovizna leve)
 *      - Freezing Drizzle       → -3 (llovizna + hielo)
 *      - Rainy                  → -4 (lluvia significativa)
 *      - Freezing Rain          → -5 (lluvia + hielo peligroso)
 *      - Snowy                  → -3 (nieve)
 *      - Showers                → -4 (chubascos intensos)
 *      - Snow Showers           → -4 (chubascos de nieve)
 *      - Stormy                 → -5 (tormentas eléctricas)
 *
 *   4. Calidad del Aire (AQI US EPA)
 *      - > 300 → -8 | > 200 → -5 | > 150 → -3 | > 100 → -1
 *
 *   El resultado se acota a [1, 10].
 */
export function calculateOutdoorContext(tempC, windKmh, condition, aqi, cityName, stateName) {
  let score = 10;
  let deductions = [];

  // 1. Temperatura (Ideal: 15C - 26C)
  if (tempC < 0) {
    score -= 4;
    deductions.push("mucho frío");
  } else if (tempC < 10) {
    score -= 2;
    deductions.push("clima fresco");
  } else if (tempC > 35) {
    score -= 4;
    deductions.push("calor extremo");
  } else if (tempC > 30) {
    score -= 2;
    deductions.push("calor fuerte");
  }

  // 2. Viento (Ideal < 15 km/h)
  if (windKmh > 50) {
    score -= 4;
    deductions.push("viento muy fuerte");
  } else if (windKmh > 30) {
    score -= 2;
    deductions.push("viento moderado");
  }

  // 3. Condición climática (usa la agrupación WMO del punto 3.3)
  const conditionPenalties = {
    "Clear":            { penalty: 0,  label: null },
    "Cloudy":           { penalty: 0,  label: null },
    "Foggy":            { penalty: 1,  label: "niebla" },
    "Drizzle":          { penalty: 2,  label: "llovizna" },
    "Freezing Drizzle": { penalty: 3,  label: "llovizna helada" },
    "Rainy":            { penalty: 4,  label: "lluvia" },
    "Freezing Rain":    { penalty: 5,  label: "lluvia helada" },
    "Snowy":            { penalty: 3,  label: "nieve" },
    "Showers":          { penalty: 4,  label: "chubascos" },
    "Snow Showers":     { penalty: 4,  label: "chubascos de nieve" },
    "Stormy":           { penalty: 5,  label: "tormenta" }
  };

  const condInfo = conditionPenalties[condition] || { penalty: 0, label: null };
  if (condInfo.penalty > 0) {
    score -= condInfo.penalty;
    deductions.push(condInfo.label);
  }

  // 4. Calidad del Aire (AQI US)
  let aqiLevel = "Buena";
  if (aqi > 300) {
    score -= 8;
    aqiLevel = "Peligrosa";
    deductions.push("calidad del aire peligrosa");
  } else if (aqi > 200) {
    score -= 5;
    aqiLevel = "Muy perjudicial";
    deductions.push("mala calidad del aire");
  } else if (aqi > 150) {
    score -= 3;
    aqiLevel = "Perjudicial";
    deductions.push("aire poco saludable");
  } else if (aqi > 100) {
    score -= 1;
    aqiLevel = "Moderada";
  }

  // Asegurar que el score esté entre 1 y 10
  score = Math.max(1, Math.min(10, score));

  // Generar contexto en lenguaje natural
  let contextParts = [
    `Estás en ${cityName}, ${stateName}.`,
    `La temperatura es de ${tempC.toFixed(1)}°C con viento a ${windKmh.toFixed(1)} km/h.`
  ];

  if (score >= 8) {
    contextParts.push(`Las condiciones son ideales para actividades al aire libre.`);
  } else if (score >= 5) {
    contextParts.push(`Las condiciones son aceptables para salir, pero ten en cuenta: ${deductions.join(", ")}.`);
  } else {
    contextParts.push(`No se recomienda realizar actividades al aire libre debido a: ${deductions.join(", ")}.`);
  }

  if (aqiLevel !== "Buena" && aqiLevel !== "Moderada") {
    contextParts.push(`¡Alerta! La calidad del aire es ${aqiLevel}.`);
  } else {
    contextParts.push(`La calidad del aire es ${aqiLevel.toLowerCase()}.`);
  }

  return {
    score,
    agent_context: contextParts.join(" "),
    aqi_level: aqiLevel
  };
}

