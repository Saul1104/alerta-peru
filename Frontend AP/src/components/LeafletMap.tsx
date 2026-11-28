import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LatLng, LIMA_CENTER } from '../geo';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  label: string; // letra dentro del pin
  color: string;
  title: string; // texto accesible
  selected?: boolean;
}

interface Props {
  markers: MapMarker[];
  height: number;
  center?: LatLng;
  zoom?: number;
  /** Al cambiar este número, el mapa encuadra todos los marcadores. */
  fitKey?: number;
  onMarkerClick?: (id: string) => void;
  onMapClick?: (p: LatLng) => void;
  ariaLabel: string;
}

const pinIcon = (m: MapMarker) =>
  L.divIcon({
    className: 'ap-pin-wrap',
    html: `<div class="ap-pin${m.selected ? ' selected' : ''}" style="background:${m.color}">${m.label}</div>`,
    iconSize: m.selected ? [44, 44] : [36, 36],
    iconAnchor: m.selected ? [22, 22] : [18, 18],
  });

/** Mapa real (OpenStreetMap + Leaflet) con marcadores tipo pin. */
export const LeafletMap: React.FC<Props> = ({
  markers,
  height,
  center,
  zoom = 13,
  fitKey,
  onMarkerClick,
  onMapClick,
  ariaLabel,
}) => {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const clickRef = useRef(onMapClick);
  const markerClickRef = useRef(onMarkerClick);
  clickRef.current = onMapClick;
  markerClickRef.current = onMarkerClick;

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { zoomControl: true, attributionControl: true }).setView(
      [(center ?? LIMA_CENTER).lat, (center ?? LIMA_CENTER).lng],
      zoom,
    );
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) => clickRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    // El contenedor puede cambiar de tamaño (pantalla doble, rotación): recalcular.
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Marcadores
  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const mk of markers) {
      const marker = L.marker([mk.lat, mk.lng], {
        icon: pinIcon(mk),
        title: mk.title,
        alt: mk.title,
        keyboard: true,
        zIndexOffset: mk.selected ? 1000 : 0,
      });
      marker.on('click', () => markerClickRef.current?.(mk.id));
      marker.addTo(g);
    }
  }, [markers]);

  useEffect(() => {
    const m = map.current;
    if (!m || fitKey === undefined || markers.length === 0) return;
    const bounds = L.latLngBounds(markers.map((mk) => [mk.lat, mk.lng] as [number, number]));
    m.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, markers.length]);

  // Centro pedido desde fuera (p. ej. al elegir un distrito o usar el GPS)
  useEffect(() => {
    if (center && map.current) map.current.setView([center.lat, center.lng], Math.max(map.current.getZoom(), zoom));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center?.lat, center?.lng]);

  return <div ref={el} className="ap-map" style={{ height }} role="application" aria-label={ariaLabel} />;
};
