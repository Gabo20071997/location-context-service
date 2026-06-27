# Location Context Service

Microservicio que enriquece un código postal (ZIP) de EE.UU. con datos de ubicación, clima actual, calidad del aire y un **Outdoor Score** que indica qué tan favorable es salir al aire libre.

---

## Requisitos previos

- **Node.js** v18 o superior (usa `fetch` nativo y ES Modules)
- **npm** (incluido con Node.js)

---

## Instalación

```bash
npm install
```

Esto instala la única dependencia del proyecto: **express** (para el modo servidor HTTP).

---

## Ejecución

### Modo CLI

```bash
# Un solo ZIP
node index.js 80203

# Múltiples ZIPs separados por coma
node index.js 90210,10001,60601

# Sin ZIP → usa fallback por IP automáticamente
node index.js
```

### Modo servidor HTTP

```bash
node index.js server
```

El servidor se levanta en `http://localhost:3000`. Endpoints disponibles:

```bash
# Un solo ZIP
curl http://localhost:3000/context?zip=80203

# Múltiples ZIPs
curl http://localhost:3000/context?zip=90210,10001,60601

# Sin ZIP (fallback por IP)
curl http://localhost:3000/context
```

También se puede probar desde **Postman** con las mismas URLs.

---

## Dependencias

| Paquete | Versión | Uso |
|---------|---------|-----|
| express | ^4.19.2 | Servidor HTTP para el endpoint GET /context |

> **Nota:** No se necesitan otras dependencias. Se usa `fetch` nativo de Node.js 18+ para las llamadas a APIs externas.

---

## Arquitectura del proyecto

```
location-context-service/
├── index.js                         → Punto de entrada (CLI / Server)
├── package.json                     → Dependencias y scripts
├── README.md                        → Este archivo
└── src/
    ├── server.js                    → Express server (GET /context)
    ├── controllers/
    │   └── contextController.js     → Orquestación principal y handler HTTP
    ├── services/
    │   └── apiService.js            → Llamadas a APIs externas (zippopotam, ip-api, Open-Meteo)
    └── utils/
        ├── weatherMapper.js         → Mapeo individual y agrupación de códigos WMO
        ├── outdoorScore.js          → Cálculo del Outdoor Score (1-10)
        └── cache.js                 → Cache en memoria con TTL
```

---

## APIs externas utilizadas

| API | Propósito | Ejemplo de URL |
|-----|-----------|----------------|
| [zippopotam.us](http://api.zippopotam.us) | Resolver ZIP → ciudad, estado, país, coordenadas | `http://api.zippopotam.us/us/80203` |
| [ip-api.com](http://ip-api.com) | Fallback de ubicación por IP del cliente | `http://ip-api.com/json/` |
| [Open-Meteo Forecast](https://api.open-meteo.com) | Clima actual (temperatura, viento, código WMO) | `https://api.open-meteo.com/v1/forecast?latitude=39.73&longitude=-104.98&current=temperature_2m,wind_speed_10m,weather_code` |
| [Open-Meteo Air Quality](https://air-quality-api.open-meteo.com) | Calidad del aire (AQI US, PM2.5, PM10) | `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=39.73&longitude=-104.98&current=us_aqi,pm2_5,pm10` |

Las consultas de clima y calidad del aire se ejecutan **en paralelo** con `Promise.all` para minimizar la latencia total.

---

## Fallback de ubicación

1. Se intenta resolver el ZIP con `zippopotam.us`.
2. Si falla (ZIP inválido o error de red), se usa `ip-api.com` como fallback automático.
3. El campo `input.source` en la respuesta indica el origen: `"zip"` o `"ip_fallback"`.
4. Si **ambas** fuentes fallan, se devuelve un objeto de error estructurado en JSON (sin crash del proceso):
   ```json
   {
     "status": "error",
     "zip": "99999",
     "message": "No se pudo obtener la ubicación (Zippopotam e IP fallaron)."
   }
   ```

---

## Caché en memoria

- Se implementa un cache en memoria (`Map` con TTL) para evitar llamadas repetidas a la misma ubicación dentro de la misma sesión.
- **TTL:** 10 minutos (600 segundos).
- **Clave:** El código ZIP, o `"ip_fallback"` si no se proporcionó ZIP.
- Si se consulta el mismo ZIP dos veces seguidas, la segunda llamada retorna instantáneamente desde cache.

---

## Agrupación de condiciones climáticas (WMO)

Los códigos WMO ([tabla oficial de Open-Meteo](https://open-meteo.com/en/docs)) se agrupan en **11 categorías** para el campo `condition` del JSON de salida:

| Código WMO | Grupo (`condition`) | Descripción |
|------------|---------------------|-------------|
| 0 | Clear | Cielo despejado |
| 1–3 | Cloudy | Parcial a totalmente nublado |
| 45, 48 | Foggy | Niebla o niebla con escarcha |
| 51–55 | Drizzle | Llovizna de ligera a densa |
| 56–57 | Freezing Drizzle | Llovizna helada |
| 61–65 | Rainy | Lluvia de ligera a fuerte |
| 66–67 | Freezing Rain | Lluvia helada |
| 71–77 | Snowy | Nieve o granos de nieve |
| 80–82 | Showers | Chubascos |
| 85–86 | Snow Showers | Chubascos de nieve |
| 95–99 | Stormy | Tormentas eléctricas (con o sin granizo) |

**Criterio de agrupación:** Se agruparon por tipo de precipitación y nivel de severidad. Las condiciones "heladas" (Freezing) se separaron de sus equivalentes normales porque representan un riesgo adicional de superficies resbaladizas. Los chubascos (Showers) se separaron de la lluvia estable (Rainy) porque son más intensos e impredecibles.

---

## Outdoor Score — Lógica y justificación

El **Outdoor Score** es un valor del **1** (peor) al **10** (mejor) que representa qué tan favorables son las condiciones para actividades al aire libre.

### Metodología: Sistema sustractivo

Se parte de **10** (condiciones perfectas) y se restan puntos por cada factor adverso. Los factores son **acumulativos**: un día con calor extremo + tormenta + mala calidad del aire acumula todas las penalizaciones.

### Factor 1: Temperatura (ideal: 15°C – 26°C)

| Rango | Penalización | Justificación |
|-------|-------------|---------------|
| < 0°C | **-4** | Riesgo de hipotermia, hielo en superficies |
| 0°C – 10°C | **-2** | Incomodidad por frío, necesidad de abrigo pesado |
| 15°C – 26°C | 0 | Rango ideal para actividad al aire libre |
| 30°C – 35°C | **-2** | Calor fuerte, riesgo de deshidratación |
| > 35°C | **-4** | Calor extremo, riesgo de golpe de calor |

### Factor 2: Velocidad del viento (ideal: < 15 km/h)

| Rango | Penalización | Justificación |
|-------|-------------|---------------|
| < 30 km/h | 0 | Brisa tolerable |
| 30 – 50 km/h | **-2** | Viento incómodo, dificulta caminar |
| > 50 km/h | **-4** | Peligroso, riesgo de objetos volantes y caídas |

### Factor 3: Condición climática (usa la agrupación WMO del punto anterior)

| Condition | Penalización | Justificación |
|-----------|-------------|---------------|
| Clear, Cloudy | 0 | Sin impacto en actividades |
| Foggy | **-1** | Visibilidad reducida, precaución al conducir |
| Drizzle | **-2** | Llovizna leve, incomodidad menor |
| Freezing Drizzle | **-3** | Llovizna + riesgo de superficies resbaladizas |
| Rainy | **-4** | Lluvia significativa, empapa ropa/equipo |
| Freezing Rain | **-5** | Lluvia + hielo, peligro alto de caídas |
| Snowy | **-3** | Nieve, movilidad reducida |
| Showers | **-4** | Chubascos intensos e impredecibles |
| Snow Showers | **-4** | Chubascos de nieve, visibilidad reducida |
| Stormy | **-5** | Tormentas eléctricas, riesgo máximo (rayos) |

### Factor 4: Calidad del aire — AQI US EPA

| AQI | Penalización | Nivel | Justificación |
|-----|-------------|-------|---------------|
| 0–100 | 0 | Buena | Sin riesgo para la salud |
| 101–150 | **-1** | Moderada | Personas sensibles pueden notar efectos |
| 151–200 | **-3** | Perjudicial | Efectos en salud para grupos vulnerables |
| 201–300 | **-5** | Muy perjudicial | Toda la población puede verse afectada |
| > 300 | **-8** | Peligrosa | Alerta sanitaria, no salir |

### Cálculo final

El score resultante se acota al rango **[1, 10]** con:
```js
score = Math.max(1, Math.min(10, score));
```

### Interpretación del score (campo `agent_context`)

| Score | Interpretación | Ejemplo de mensaje |
|-------|---------------|-------------------|
| 8–10 | **Excelente** | "Las condiciones son ideales para actividades al aire libre." |
| 5–7 | **Aceptable** | "Las condiciones son aceptables para salir, pero ten en cuenta: calor fuerte." |
| 1–4 | **No recomendado** | "No se recomienda realizar actividades al aire libre debido a: tormenta, mala calidad del aire." |

---

## Estructura del JSON de respuesta

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `input.zip` | string \| null | ZIP proporcionado (null si se usó fallback) |
| `input.source` | string | `"zip"` o `"ip_fallback"` |
| `location.city` | string | Nombre de la ciudad |
| `location.state` | string | Nombre del estado |
| `location.country` | string | Código de país (ej: `"US"`) |
| `location.lat` | number | Latitud |
| `location.lon` | number | Longitud |
| `weather.temperature_c` | number | Temperatura actual en °C |
| `weather.windspeed_kmh` | number | Velocidad del viento en km/h |
| `weather.condition` | string | Grupo de condición WMO (ej: `"Clear"`, `"Rainy"`, `"Stormy"`) |
| `weather.description` | string | Descripción detallada en español (ej: `"Lluvia moderada"`) |
| `air_quality.aqi_us` | number | Índice de calidad del aire (US EPA) |
| `air_quality.level` | string | Nivel textual del AQI |
| `air_quality.dominant_pollutant` | string | Contaminante dominante (`"pm2_5"` o `"pm10"`) |
| `outdoor_score` | number | Score del 1 al 10 |
| `agent_context` | string | Resumen en lenguaje natural para un agente IA |

---

## Ejemplo de respuesta completa

```json
{
  "input": {
    "zip": "80203",
    "source": "zip"
  },
  "location": {
    "city": "Denver",
    "state": "Colorado",
    "country": "US",
    "lat": 39.7313,
    "lon": -104.9811
  },
  "weather": {
    "temperature_c": 32.0,
    "windspeed_kmh": 26.7,
    "condition": "Clear",
    "description": "Despejado"
  },
  "air_quality": {
    "aqi_us": 31,
    "level": "Buena",
    "dominant_pollutant": "pm10"
  },
  "outdoor_score": 8,
  "agent_context": "Estás en Denver, Colorado. La temperatura es de 32.0°C con viento a 26.7 km/h. Las condiciones son ideales para actividades al aire libre. La calidad del aire es buena."
}
```

---

## Soporte para múltiples ZIPs

Al enviar varios ZIPs separados por coma, se retorna un **array** de contextos. Si algún ZIP falla, su entrada en el array contiene un objeto de error sin afectar a los demás:

```bash
node index.js 90210,00000,10001
```

```json
[
  { "input": { "zip": "90210", "source": "zip" }, "location": { "..." }, "..." },
  { "status": "error", "zip": "00000", "message": "..." },
  { "input": { "zip": "10001", "source": "zip" }, "location": { "..." }, "..." }
]
```
