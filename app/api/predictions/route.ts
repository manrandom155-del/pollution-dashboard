// app/api/predictions/route.ts
import { NextResponse } from "next/server";

const CITY_ZONES = [
  { id: "1", name: "Kanpur", lat: 26.449301, lng: 80.3273 },
  { id: "2", name: "Connaught Place", lat: 28.6289, lng: 77.2065 },
  { id: "3", name: "Karol Bagh", lat: 28.6514, lng: 77.1907 },
  { id: "4", name: "Dwarka", lat: 28.5921, lng: 77.046 },
];

export async function GET() {
  const API_KEY = process.env.OPENWEATHER_API_KEY;

  // Check if API key is missing
  if (!API_KEY) {
    return NextResponse.json(
      { error: "API Key is missing. Please check your .env.local file." },
      { status: 500 },
    );
  }

  try {
    // Fetch data for all zones in parallel
    const zonePromises = CITY_ZONES.map(async (zone) => {
      const url = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${zone.lat}&lon=${zone.lng}&appid=${API_KEY}`;

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(
          `Failed to fetch data for ${zone.name}: ${response.statusText}`,
        );
      }

      const data = await response.json();

      // We use PM2.5 as the AQI value for better granularity than the 1-5 index
      const pm25 = data.list?.[0]?.components?.pm2_5 || 0;

      // Simulate prediction (random fluctuation)
      const predictedPm25 = pm25 * (1 + (Math.random() * 0.4 - 0.1));

      return {
        id: zone.id,
        name: zone.name,
        lat: zone.lat,
        lng: zone.lng,
        currentAQI: Math.round(pm25),
        predictedAQI: Math.round(predictedPm25),
        peakTime: "18:00", // Mock peak time
      };
    });

    const zones = await Promise.all(zonePromises);

    // Generate diversions based on the fetched data
    const diversions = zones
      .filter((z) => z.predictedAQI > 150)
      .map((z) => ({
        id: `div-${z.id}`,
        action: z.predictedAQI > 250 ? "Close Roads" : "Limit Heavy Vehicles",
        zone: z.name,
        timeWindow: "16:00 - 20:00",
        priority: (z.predictedAQI > 250 ? "high" : "medium") as
          | "high"
          | "medium"
          | "low",
      }));

    return NextResponse.json({
      zones,
      diversions,
      lastUpdated: new Date().toISOString(),
    });
  } catch (error) {
    console.error("API Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch pollution data" },
      { status: 500 },
    );
  }
}
