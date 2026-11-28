import React, { useEffect, useMemo, useState } from 'react';
import { ScreenId } from '../../types';
import { api, ApiError, displayDate, MapIncident, ReportStatus } from '../../api';
import { LeafletMap, MapMarker } from '../../components/LeafletMap';
import { approxPosition } from '../../geo';

// Tipos de incidente: letra del pin, color y nombre corto del filtro.
const TYPES: { tipo: string; short: string; color: string }[] = [
  { tipo: 'Robo o asalto', short: 'Robos', color: '#b3261e' },
  { tipo: 'Violencia o agresión', short: 'Violencia', color: '#8e2b4a' },
  { tipo: 'Accidente de tránsito', short: 'Accidentes', color: '#b45309' },
  { tipo: 'Incendio', short: 'Incendios', color: '#c2410c' },
  { tipo: 'Peligro en la vía pública', short: 'Peligros', color: '#4d5b00' },
  { tipo: 'Emergencia médica', short: 'Emergencias', color: '#1d4ed8' },
  { tipo: 'Otro', short: 'Otros', color: '#242f49' },
];
const typeInfo = (tipo: string) => TYPES.find((t) => t.tipo === tipo) ?? TYPES[TYPES.length - 1];
const statusLabel = (s: ReportStatus) => (s === 'ATENDIDO' ? 'Reporte atendido' : 'En revisión');

interface Props {
  dual?: boolean;
  onNavigate: (s: ScreenId) => void;
}

export const MapPage: React.FC<Props> = ({ dual = false, onNavigate }) => {
  const [mapFilter, setMapFilter] = useState<string>('Todos');
  const [selected, setSelected] = useState<string | null>(null);
  const [mapSearch, setMapSearch] = useState('');
  const [incidents, setIncidents] = useState<MapIncident[] | null>(null);
  const [error, setError] = useState('');
  const [showMapDetailSheet, setShowMapDetailSheet] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setError('');
      api
        .incidents(mapSearch, mapFilter === 'Todos' ? undefined : mapFilter)
        .then((r) => {
          if (!active) return;
          setIncidents(r);
          setSelected((cur) => (cur && r.some((i) => i.code === cur) ? cur : (r[0]?.code ?? null)));
        })
        .catch((e) => active && setError(e instanceof ApiError ? e.message : 'No se pudo cargar el mapa.'));
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [mapSearch, mapFilter]);

  // Posición de cada incidente: la del reporte (redondeada por el servidor a ~100 m) o,
  // si es un reporte antiguo sin coordenadas, una aproximada dentro de su distrito.
  const positioned = useMemo(
    () =>
      (incidents ?? [])
        .map((i) => {
          const exact = i.latitud != null && i.longitud != null;
          const p = exact ? { lat: i.latitud as number, lng: i.longitud as number } : approxPosition(i.distrito, i.code);
          return p ? { ...i, lat: p.lat, lng: p.lng, exact } : null;
        })
        .filter((x): x is MapIncident & { lat: number; lng: number; exact: boolean } => x !== null),
    [incidents],
  );
  const markers: MapMarker[] = useMemo(
    () =>
      positioned.map((i) => ({
        id: i.code,
        lat: i.lat,
        lng: i.lng,
        label: i.tipo.charAt(0).toUpperCase(),
        color: typeInfo(i.tipo).color,
        title: `${i.tipo} en ${i.distrito}`,
        selected: i.code === selected,
      })),
    [positioned, selected],
  );
  const [fitKey, setFitKey] = useState(0);
  useEffect(() => setFitKey((k) => k + 1), [incidents]);

  const active = (incidents ?? []).find((i) => i.code === selected) ?? null;
  const activePos = positioned.find((i) => i.code === selected);
  const activeIncident = active
    ? {
        title: active.tipo,
        status: statusLabel(active.status),
        zoneLabel: `${active.distrito} · ${activePos?.exact ? 'ubicación aproximada (~100 m)' : 'zona del distrito'}`,
        dateLabel: `${displayDate(active.fecha)} · ${active.code}`,
      }
    : incidents === null && !error
      ? { title: 'Cargando incidentes…', status: '—', zoneLabel: 'Un momento, por favor.', dateLabel: '' }
      : { title: 'Sin incidentes', status: '—', zoneLabel: error || 'No hay incidentes para este filtro.', dateLabel: '' };

  return (
    <div className="page-container dual-page">
      <h1 className="t-24" style={{ fontWeight: 700 }}>Mapa de incidencias</h1>

      <div className="dual-pane">
      <div className="dual-side">

      <div className="field-box" style={{ minHeight: 48 }}>
        <img src="/assets/search.svg" alt="" width={20} height={20} />
        <input
          className="field-input"
          value={mapSearch}
          onChange={(e) => setMapSearch(e.target.value)}
          placeholder="Buscar distrito o zona…"
        />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {[{ tipo: 'Todos', short: 'Todos' }, ...TYPES].map(({ tipo: f, short }) => {
          const active = mapFilter === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => {
                setMapFilter(f);
              }}
              style={{
                height: 40,
                padding: '0 14px',
                borderRadius: 22,
                border: active ? '1.5px solid var(--primary)' : '1.5px solid var(--border)',
                background: active ? 'var(--primary)' : 'var(--surface)',
                color: active ? 'var(--onprimary)' : 'var(--text)',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
              className="t-14"
            >
              {active && <img src="/assets/check-white.svg" alt="" width={16} height={16} />}
              {short}
            </button>
          );
        })}
      </div>

      <div className="alert-box alert-info">
        <img src="/assets/alert-info.svg" alt="" width={24} height={24} />
        <p className="t-14">
          Mapa real de OpenStreetMap. Las ubicaciones se redondean a unos 100 m y solo se muestran datos resumidos y anónimos.
        </p>
      </div>

      <LeafletMap
        markers={markers}
        height={dual ? 420 : 340}
        zoom={12}
        fitKey={fitKey}
        onMarkerClick={(code) => {
          setSelected(code);
          setShowMapDetailSheet(true);
        }}
        ariaLabel="Mapa de incidencias de Lima. Toca un marcador para ver su detalle."
      />

      {/* Leyenda */}
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        {TYPES.filter((t) => positioned.some((i) => i.tipo === t.tipo)).map((t) => (
          <div key={t.tipo} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 22, height: 22, borderRadius: 11, background: t.color, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>
              {t.tipo.charAt(0)}
            </div>
            <span className="t-13" style={{ fontWeight: 500 }}>{t.tipo}</span>
          </div>
        ))}
      </div>
      <span className="t-13" style={{ color: 'var(--text2)' }}>
        Toca un marcador para ver el detalle. Arrastra o pellizca para moverte por el mapa.
      </span>
      </div>
      <div className="dual-hinge" aria-hidden="true" />
      <div className="dual-side">
      {dual && (
        <p className="t-13" style={{ color: 'var(--text2)', fontWeight: 600 }}>
          Pantalla 2 · Detalle del incidente seleccionado
        </p>
      )}
      {/* Tarjeta de incidencia seleccionada / Detalle de incidente */}
      <div
        className="card-surface"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          border: showMapDetailSheet || dual ? '2px solid var(--primary)' : '1.5px solid var(--divider)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <p className="t-16" style={{ fontWeight: 700 }}>{activeIncident.title}</p>
          <span
            className="t-12"
            style={{
              background: 'var(--warnsoft)',
              border: '1px solid var(--warn)',
              padding: '2px 10px',
              borderRadius: 12,
              fontWeight: 600,
            }}
          >
            {activeIncident.status}
          </span>
        </div>
        <p className="t-13" style={{ color: 'var(--text2)' }}>{activeIncident.zoneLabel}</p>
        <p className="t-13" style={{ color: 'var(--text2)' }}>{activeIncident.dateLabel}</p>
        <p className="t-13" style={{ color: 'var(--text2)' }}>
          Sin datos personales ni direcciones exactas.
        </p>

        {!showMapDetailSheet && !dual && (
          <button
            type="button"
            className="btn-secondary"
            style={{ marginTop: 6, minHeight: 42, padding: '8px 16px' }}
            onClick={() => setShowMapDetailSheet(true)}
          >
            Ver detalle ampliado
          </button>
        )}

        {(showMapDetailSheet || dual) && (
          <div style={{ marginTop: 8, paddingTop: 10, borderTop: '1px solid var(--divider)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p className="t-14">
              <strong>Resumen del reporte ciudadano:</strong> Reporte registrado de forma anónima. Ubicación redondeada a nivel de manzana para proteger la privacidad conforme a la Ley 29733.
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-primary" onClick={() => onNavigate('denuncia-paso-1')}>
                Reportar incidente similar
              </button>
              {!dual && (
                <button className="btn-secondary" onClick={() => setShowMapDetailSheet(false)}>
                  Cerrar detalle
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      </div>
      </div>
    </div>
  );
};
