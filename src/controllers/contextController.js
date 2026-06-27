import { getZippopotam, getIpApi, getOpenMeteoData } from '../services/apiService.js';
import { mapWeatherCode, mapWeatherCondition } from '../utils/weatherMapper.js';
import { calculateOutdoorContext } from '../utils/outdoorScore.js';
import { memoryCache } from '../utils/cache.js';

/**
 * Procesa un único código postal (o usa fallback si no se provee un ZIP válido)
 */
async function processLocationContext(zipCode) {
  const cacheKey = zipCode || 'ip_fallback';
  const cachedData = memoryCache.get(cacheKey);
  if (cachedData) {
    return cachedData;
  }

  let location;
  let source = 'zip';

  try {
    if (!zipCode) {
      throw new Error("No zip provided");
    }
    // Intentar buscar el ZIP
    location = await getZippopotam(zipCode);
  } catch (error) {
    // Si falla el ZIP o no se proporciona, usamos el fallback
    try {
      location = await getIpApi();
      source = 'ip_fallback';
    } catch (fallbackError) {
      throw new Error("No se pudo obtener la ubicación (Zippopotam e IP fallaron).");
    }
  }

  // Obtener datos de clima y AQI en paralelo
  const { weather, air_quality } = await getOpenMeteoData(location.lat, location.lon);

  const conditionText = mapWeatherCode(weather.code);
  const conditionGroup = mapWeatherCondition(weather.code);
  const contextData = calculateOutdoorContext(
    weather.temperature_c,
    weather.windspeed_kmh,
    conditionGroup,
    air_quality.aqi_us,
    location.city,
    location.state
  );

  const response = {
    input: {
      zip: zipCode || null,
      source: source
    },
    location: {
      city: location.city,
      state: location.state,
      country: location.country,
      lat: location.lat,
      lon: location.lon
    },
    weather: {
      temperature_c: weather.temperature_c,
      windspeed_kmh: weather.windspeed_kmh,
      condition: conditionGroup,
      description: conditionText
    },
    air_quality: {
      aqi_us: air_quality.aqi_us,
      level: contextData.aqi_level,
      dominant_pollutant: air_quality.dominant_pollutant
    },
    outdoor_score: contextData.score,
    agent_context: contextData.agent_context
  };

  memoryCache.set(cacheKey, response);
  return response;
}

/**
 * Controlador principal para HTTP
 */
export async function getContext(req, res) {
  try {
    const zipQuery = req.query.zip;
    
    // Si hay multiples zips separados por coma
    if (zipQuery && zipQuery.includes(',')) {
      const zips = zipQuery.split(',').map(z => z.trim()).filter(Boolean);
      const results = await Promise.all(zips.map(z => processLocationContext(z).catch(err => ({
        status: "error",
        zip: z,
        message: err.message
      }))));
      return res.json(results);
    }
    
    // Single zip o fallback
    const result = await processLocationContext(zipQuery);
    return res.json(result);

  } catch (error) {
    return res.status(500).json({
      status: "error",
      message: error.message
    });
  }
}

/**
 * Exportar función principal para CLI o uso interno
 */
export { processLocationContext };
