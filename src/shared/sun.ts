/** Posição do sol (algoritmo simplificado da NOAA; erro bem abaixo de 1° para dia/noite). */

const RAD = Math.PI / 180;
const mod360 = (v: number) => ((v % 360) + 360) % 360;

/** Elevação do sol em graus acima do horizonte (negativa à noite). */
export function solarElevation(date: Date, latitude: number, longitude: number): number {
  const n = date.getTime() / 86_400_000 + 2440587.5 - 2451545.0; // dias desde J2000
  const meanLongitude = mod360(280.46 + 0.9856474 * n);
  const meanAnomaly = mod360(357.528 + 0.9856003 * n) * RAD;
  const eclipticLongitude =
    (meanLongitude + 1.915 * Math.sin(meanAnomaly) + 0.02 * Math.sin(2 * meanAnomaly)) * RAD;
  const obliquity = (23.439 - 0.0000004 * n) * RAD;
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLongitude));
  const rightAscension = Math.atan2(
    Math.cos(obliquity) * Math.sin(eclipticLongitude),
    Math.cos(eclipticLongitude),
  );
  const siderealTime = mod360(280.46061837 + 360.98564736629 * n + longitude) * RAD;
  const hourAngle = siderealTime - rightAscension;
  const lat = latitude * RAD;
  return (
    Math.asin(
      Math.sin(lat) * Math.sin(declination) +
        Math.cos(lat) * Math.cos(declination) * Math.cos(hourAngle),
    ) / RAD
  );
}

/** Altura do sol no nascer/pôr (refração e raio do disco). */
export const SUNRISE_ELEVATION = -0.833;
