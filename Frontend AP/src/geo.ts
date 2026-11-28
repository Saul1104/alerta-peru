// Geolocalización: GPS del dispositivo, distritos de Lima y dirección aproximada (OpenStreetMap).

export interface LatLng {
  lat: number;
  lng: number;
}

/** Centro aproximado de cada distrito (para elegir el distrito y ubicar reportes sin coordenadas). */
export const DISTRICT_CENTERS: Record<string, LatLng> = {
  'Miraflores, Lima': { lat: -12.1211, lng: -77.0297 },
  'San Isidro, Lima': { lat: -12.0977, lng: -77.0365 },
  'Santiago de Surco, Lima': { lat: -12.1453, lng: -76.991 },
  'Barranco, Lima': { lat: -12.1497, lng: -77.0216 },
  'Surquillo, Lima': { lat: -12.1128, lng: -77.0167 },
  'San Borja, Lima': { lat: -12.1008, lng: -76.9986 },
  'Lince, Lima': { lat: -12.0847, lng: -77.035 },
  'Jesús María, Lima': { lat: -12.0773, lng: -77.0481 },
  'Magdalena del Mar, Lima': { lat: -12.0911, lng: -77.0699 },
  'San Miguel, Lima': { lat: -12.0773, lng: -77.0914 },
  'Pueblo Libre, Lima': { lat: -12.0742, lng: -77.0627 },
  'La Victoria, Lima': { lat: -12.0652, lng: -77.0201 },
  'Breña, Lima': { lat: -12.0597, lng: -77.0503 },
  'Cercado de Lima': { lat: -12.0464, lng: -77.0428 },
  'Rímac, Lima': { lat: -12.0293, lng: -77.0322 },
  'Chorrillos, Lima': { lat: -12.1732, lng: -77.0195 },
  'La Molina, Lima': { lat: -12.0867, lng: -76.9353 },
  'San Juan de Lurigancho, Lima': { lat: -11.98, lng: -77.0 },
  'Los Olivos, Lima': { lat: -11.9925, lng: -77.0706 },
  'Callao': { lat: -12.0566, lng: -77.1181 },
};

export const DISTRICTS = Object.keys(DISTRICT_CENTERS);
export const LIMA_CENTER: LatLng = { lat: -12.0864, lng: -77.0281 };

const distanceKm = (a: LatLng, b: LatLng) => {
  const r = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
};

/** Distrito conocido más cercano (a menos de 6 km), o null si el punto está lejos de todos. */
export function nearestDistrict(p: LatLng): string | null {
  let best: string | null = null;
  let bestKm = 6;
  for (const [name, c] of Object.entries(DISTRICT_CENTERS)) {
    const d = distanceKm(p, c);
    if (d < bestKm) {
      best = name;
      bestKm = d;
    }
  }
  return best;
}

/** Busca un distrito de la lista a partir de un texto ("Miraflores", "miraflores, lima"…). */
export function matchDistrict(text: string | undefined | null): string | null {
  if (!text) return null;
  const norm = (t: string) =>
    t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(',')[0].trim();
  const n = norm(text);
  return DISTRICTS.find((d) => norm(d) === n) ?? null;
}

/** Centro del distrito más un pequeño desplazamiento estable (para reportes sin coordenadas). */
export function approxPosition(district: string, seed: string): LatLng | null {
  const c = DISTRICT_CENTERS[district] ?? DISTRICT_CENTERS[matchDistrict(district) ?? ''];
  if (!c) return null;
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const dx = ((h % 1000) / 1000 - 0.5) * 0.012;
  const dy = (((h >>> 10) % 1000) / 1000 - 0.5) * 0.012;
  return { lat: c.lat + dy, lng: c.lng + dx };
}

/** Pide la ubicación al GPS del dispositivo (el navegador muestra su propio permiso). */
export function getCurrentPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Tu dispositivo no permite obtener la ubicación.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => {
        const msg =
          err.code === err.PERMISSION_DENIED
            ? 'Permiso de ubicación denegado. Actívalo en tu navegador o elige el punto en el mapa.'
            : err.code === err.TIMEOUT
              ? 'La ubicación tardó demasiado. Inténtalo de nuevo o elige el punto en el mapa.'
              : 'No se pudo obtener tu ubicación. Elige el punto en el mapa.';
        reject(new Error(msg));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  });
}

/** Dirección aproximada del punto (OpenStreetMap Nominatim). Devuelve null si no se pudo. */
export async function reverseGeocode(p: LatLng): Promise<{ direccion: string; distrito: string | null } | null> {
  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=es` +
      `&lat=${p.lat.toFixed(6)}&lon=${p.lng.toFixed(6)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    const a = data.address ?? {};
    const street = [a.road ?? a.pedestrian ?? a.footway, a.house_number].filter(Boolean).join(' ');
    const place = a.neighbourhood ?? a.suburb ?? a.quarter;
    const direccion = [street, place].filter(Boolean).join(', ') || (data.display_name ?? '').split(',').slice(0, 2).join(',');
    const distrito =
      matchDistrict(a.city_district) ?? matchDistrict(a.suburb) ?? matchDistrict(a.town) ?? matchDistrict(a.city) ?? null;
    return { direccion: direccion.slice(0, 240), distrito };
  } catch {
    return null;
  }
}
