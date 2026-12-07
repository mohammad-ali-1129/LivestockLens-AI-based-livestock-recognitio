/**
 * Calculates distance in meters between two WGS84 coordinates using the Haversine formula.
 */
export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Projects lat/lon relative to farm center and geofence radius onto 2D aerial farm map percentages (10..90%).
 */
export function projectCoordinatesToMapPercent(
  lat: number,
  lon: number,
  farmLat: number,
  farmLon: number,
  radiusMeters: number
): { xPercentage: number; yPercentage: number } {
  const metersPerDegLat = 111320;
  const metersPerDegLon = 111320 * Math.cos((farmLat * Math.PI) / 180);

  const dxMeters = (lon - farmLon) * metersPerDegLon;
  const dyMeters = (farmLat - lat) * metersPerDegLat; // north is up (smaller y%)

  const scale = Math.max(radiusMeters, 100);
  const xPct = 50 + (dxMeters / scale) * 35;
  const yPct = 50 + (dyMeters / scale) * 35;

  return {
    xPercentage: Math.max(8, Math.min(92, Math.round(xPct * 10) / 10)),
    yPercentage: Math.max(8, Math.min(92, Math.round(yPct * 10) / 10)),
  };
}
