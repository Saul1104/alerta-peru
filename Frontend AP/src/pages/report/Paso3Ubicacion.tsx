import React, { useMemo, useState } from 'react';
import { ModalType, ReportDraft, ScreenId } from '../../types';
import { ReportProgress } from './ProgresoDenuncia';
import { LeafletMap } from '../../components/LeafletMap';
import {
  DISTRICT_CENTERS,
  DISTRICTS,
  getCurrentPosition,
  LatLng,
  nearestDistrict,
  reverseGeocode,
} from '../../geo';

interface Props {
  draft: ReportDraft;
  setDraft: React.Dispatch<React.SetStateAction<ReportDraft>>;
  onNavigate: (s: ScreenId) => void;
  onOpenModal: (m: ModalType) => void;
}

export const Step3LocationPage: React.FC<Props> = ({ draft, setDraft, onNavigate }) => {
  const [locating, setLocating] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const point: LatLng | null =
    draft.latitud != null && draft.longitud != null ? { lat: draft.latitud, lng: draft.longitud } : null;
  const center = point ?? DISTRICT_CENTERS[draft.distrito] ?? undefined;

  const markers = useMemo(
    () =>
      point
        ? [{ id: 'punto', lat: point.lat, lng: point.lng, label: '●', color: '#a3263f', title: 'Lugar del incidente', selected: true }]
        : [],
    [point?.lat, point?.lng],
  );

  // Coloca el punto, elige el distrito más cercano y busca la dirección aproximada.
  const placePoint = async (p: LatLng, source: 'gps' | 'mapa') => {
    setError('');
    const near = nearestDistrict(p);
    setDraft((prev) => ({ ...prev, latitud: p.lat, longitud: p.lng, distrito: near ?? prev.distrito }));
    setStatus(source === 'gps' ? 'Ubicación encontrada. Buscando la dirección…' : 'Punto marcado. Buscando la dirección…');
    const found = await reverseGeocode(p);
    if (found) {
      setDraft((prev) => ({
        ...prev,
        direccion: found.direccion || prev.direccion,
        distrito: found.distrito ?? prev.distrito,
      }));
      setStatus('Revisa la dirección y corrígela si hace falta.');
    } else {
      setStatus('No encontramos la dirección: escríbela tú.');
    }
    if (!near) setError('El punto está fuera de los distritos de la lista: elige el distrito más cercano.');
  };

  const useGps = async () => {
    setLocating(true);
    setStatus('Buscando tu ubicación…');
    setError('');
    try {
      const p = await getCurrentPosition();
      await placePoint(p, 'gps');
    } catch (e) {
      setStatus('');
      setError((e as Error).message);
    } finally {
      setLocating(false);
    }
  };

  return (
    <div className="page-container">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          onClick={() => onNavigate('denuncia-paso-2')}
          style={{ width: 48, height: 48, background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <img src="/assets/chevron-left.svg" alt="Atrás" width={28} height={28} />
        </button>
        <h1 className="t-24" style={{ fontWeight: 700 }}>Nueva denuncia</h1>
      </div>

      <ReportProgress step={3} pct={50} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h2 className="t-22" style={{ fontWeight: 700 }}>Ubicación</h2>
        <p className="t-15" style={{ color: 'var(--text2)' }}>
          Indica dónde ocurrió el hecho.
        </p>
      </div>

      <button type="button" className="btn-secondary" onClick={useGps} disabled={locating}>
        <img src="/assets/map-pin.svg" alt="" width={20} height={20} />
        {locating ? 'Buscando tu ubicación…' : 'Usar mi ubicación actual'}
      </button>

      <div className="field-group">
        <label className="field-label">Punto en el mapa (opcional)</label>
        <LeafletMap
          markers={markers}
          height={240}
          center={center}
          zoom={point ? 16 : 14}
          onMapClick={(p) => placePoint(p, 'mapa')}
          ariaLabel="Mapa para marcar el lugar del incidente. Toca el mapa para mover el punto."
        />
        <span className="field-help">
          {point ? 'Toca otra parte del mapa para mover el punto.' : 'Toca el mapa para marcar dónde ocurrió.'}
        </span>
        {status && (
          <span className="t-13" style={{ color: 'var(--primary)', fontWeight: 600 }} aria-live="polite">
            {status}
          </span>
        )}
        {error && (
          <span className="t-13" style={{ color: 'var(--danger)', fontWeight: 600 }} role="alert">
            {error}
          </span>
        )}
      </div>

      <div className="field-group">
        <label className="field-label">Distrito (obligatorio)</label>
        <div className="field-box">
          <select
            className="field-input"
            value={draft.distrito}
            onChange={(e) => setDraft((prev) => ({ ...prev, distrito: e.target.value }))}
            style={{ background: 'transparent', color: draft.distrito ? 'var(--text)' : 'var(--text2)' }}
          >
            <option value="" disabled style={{ background: 'var(--surface)', color: 'var(--text2)' }}>
              Selecciona un distrito
            </option>
            {DISTRICTS.map((d) => (
              <option key={d} value={d} style={{ background: 'var(--surface)', color: 'var(--text)' }}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="field-group">
        <label className="field-label">Dirección o referencia (obligatorio)</label>
        <div className="field-box">
          <input
            className="field-input"
            value={draft.direccion}
            onChange={(e) => setDraft((prev) => ({ ...prev, direccion: e.target.value }))}
            placeholder="Calle, número o referencia"
          />
        </div>
        <span className="field-help">Se completa sola al usar el GPS o el mapa; puedes editarla.</span>
      </div>

      <button className="btn-primary" onClick={() => onNavigate('denuncia-paso-4')}>
        Continuar
      </button>
    </div>
  );
};
