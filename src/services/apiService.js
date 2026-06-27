/**
 * Servicios para interactuar con APIs externas
 */

/**
 * Obtiene latitud, longitud, ciudad y estado usando un ZIP de EE.UU.
 */
export async function getZippopotam(zip) {
  try {
    const res = await fetch(`http://api.zippopotam.us/us/${zip}`);
    if (!res.ok) {
      throw new Error("ZIP_NOT_FOUND");
    }
    const data = await res.json();
    const place = data.places[0];
    
    return {
      city: place["place name"],
      state: place["state"],
      country: "US",
      lat: parseFloat(place["latitude"]),
      lon: parseFloat(place["longitude"])
    };
  } catch (error) {
    throw new Error(`Zippopotam falló para el ZIP ${zip}`);
  }
}

/**
 * Obtiene ubicación aproximada usando IP (Fallback)
 */
export async function getIpApi() {
  try {
    const res = await fetch("http://ip-api.com/json/");
    if (!res.ok) throw new Error("API_ERROR");
    
    const data = await res.json();
    if (data.status !== "success") throw new Error("IP_LOOKUP_FAILED");
    
    return {
      city: data.city,
      state: data.regionName,
      country: data.countryCode,
      lat: parseFloat(data.lat),
      lon: parseFloat(data.lon)
    };
  } catch (error) {
    throw new Error("El fallback de IP falló.");
  }
}

/**
 * Obtiene datos de clima y calidad del aire en paralelo usando Open-Meteo
 */
export async function getOpenMeteoData(lat, lon) {
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m,weather_code`;
  const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10`;

  const [weatherRes, aqiRes] = await Promise.all([
    fetch(weatherUrl),
    fetch(aqiUrl)
  ]);

  if (!weatherRes.ok || !aqiRes.ok) {
    throw new Error("Fallo al obtener datos de Open-Meteo");
  }

  const weatherData = await weatherRes.json();
  const aqiData = await aqiRes.json();

  // Determinar contaminante principal basado en qué valor existe y es mayor relativo a su impacto
  const pm25 = aqiData.current.pm2_5 || 0;
  const pm10 = aqiData.current.pm10 || 0;
  const dominantPollutant = pm25 >= pm10 ? "pm2_5" : "pm10";

  return {
    weather: {
      temperature_c: weatherData.current.temperature_2m,
      windspeed_kmh: weatherData.current.wind_speed_10m,
      code: weatherData.current.weather_code
    },
    air_quality: {
      aqi_us: aqiData.current.us_aqi,
      dominant_pollutant: dominantPollutant
    }
  };
}
