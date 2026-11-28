import React, { useEffect, useRef, useState } from 'react';
import { ReportDraft, ScreenId } from '../../types';
import { ReportProgress } from './ProgresoDenuncia';
import { listen, ListenHandle } from '../../voice';
import { MicIcon } from '../../components/VoiceAssistant';

interface Props {
  isValidationScreen: boolean;
  draft: ReportDraft;
  setDraft: React.Dispatch<React.SetStateAction<ReportDraft>>;
  onNavigate: (s: ScreenId) => void;
}

export const Step2DescriptionPage: React.FC<Props> = ({
  isValidationScreen,
  draft,
  setDraft,
  onNavigate,
}) => {
  // El borrador guarda la fecha como dd/mm/aaaa (formato de la API); los selectores nativos
  // de fecha y hora usan aaaa-mm-dd y hh:mm.
  const toIso = (f: string) => {
    const m = f.replace(/\s+/g, '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
  };
  const fromIso = (v: string) => {
    const [y, mo, d] = v.split('-');
    return v ? `${d}/${mo}/${y}` : '';
  };
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const isValidationErr = isValidationScreen || (draft.descripcion.length > 0 && draft.descripcion.length < 10);

  // Dictado por voz: lo que el usuario dice se agrega a la descripción.
  const [dictating, setDictating] = useState(false);
  const [interim, setInterim] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const handle = useRef<ListenHandle | null>(null);
  useEffect(() => () => handle.current?.stop(), []);

  const toggleDictation = () => {
    if (dictating) {
      handle.current?.stop();
      return;
    }
    setVoiceError('');
    setDictating(true);
    handle.current = listen({
      continuous: true,
      onPartial: setInterim,
      onFinal: (text) => {
        setInterim('');
        setDraft((prev) => {
          const sep = prev.descripcion && !prev.descripcion.endsWith(' ') ? ' ' : '';
          const piece = prev.descripcion ? text : text.charAt(0).toUpperCase() + text.slice(1);
          return { ...prev, descripcion: (prev.descripcion + sep + piece).slice(0, 500) };
        });
      },
      onError: setVoiceError,
      onEnd: () => {
        setDictating(false);
        setInterim('');
        handle.current = null;
      },
    });
  };

  return (
    <div className="page-container">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          onClick={() => onNavigate('denuncia-paso-1')}
          style={{ width: 48, height: 48, background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <img src="/assets/chevron-left.svg" alt="Atrás" width={28} height={28} />
        </button>
        <h1 className="t-24" style={{ fontWeight: 700 }}>Nueva denuncia</h1>
      </div>

      <ReportProgress step={2} pct={33} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h2 className="t-22" style={{ fontWeight: 700 }}>Describe lo ocurrido</h2>
        <p className="t-15" style={{ color: 'var(--text2)' }}>
          Incluye los datos que recuerdes.
        </p>
      </div>

      <div className="field-group">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <label className="field-label">Descripción (obligatorio)</label>
          <button
            type="button"
            className={`mic-inline t-14 ${dictating ? 'listening' : ''}`}
            onClick={toggleDictation}
            aria-pressed={dictating}
            aria-label={dictating ? 'Detener dictado' : 'Dictar la descripción por voz'}
          >
            <MicIcon size={18} />
            {dictating ? 'Detener' : 'Dictar'}
          </button>
        </div>
        {dictating && (
          <span className="t-13" style={{ color: 'var(--primary)', fontWeight: 600 }} aria-live="polite">
            Escuchando… {interim && `«${interim}»`}
          </span>
        )}
        {voiceError && (
          <span className="t-13" style={{ color: 'var(--danger)', fontWeight: 600 }}>{voiceError}</span>
        )}
        <textarea
          className={`field-textarea ${isValidationErr ? 'error' : ''}`}
          value={isValidationScreen && draft.descripcion.length >= 10 ? 'Robo' : draft.descripcion}
          onChange={(e) => setDraft((prev) => ({ ...prev, descripcion: e.target.value.slice(0, 500) }))}
          placeholder="Cuenta qué ocurrió con tus palabras…"
        />
        {isValidationErr ? (
          <span className="t-13" style={{ color: 'var(--danger)', fontWeight: 600 }}>
            Error: escribe al menos 10 caracteres para describir lo ocurrido.
          </span>
        ) : (
          <span className="field-help">
            {draft.descripcion.length} de 500 caracteres. Puedes escribir hasta 500.
          </span>
        )}
      </div>

      <div className="responsive-grid-2">
        <div className="field-group">
          <label className="field-label">Fecha (obligatorio)</label>
          <div className="field-box">
            <input
              type="date"
              className="field-input"
              value={toIso(draft.fecha)}
              max={todayIso}
              onChange={(e) => setDraft((prev) => ({ ...prev, fecha: fromIso(e.target.value) }))}
              aria-label="Fecha del incidente"
            />
          </div>
          <span className="field-help">Toca para elegir la fecha en el calendario.</span>
        </div>

        <div className="field-group">
          <label className="field-label">Hora (obligatorio)</label>
          <div className="field-box">
            <input
              type="time"
              className="field-input"
              value={draft.hora}
              onChange={(e) => setDraft((prev) => ({ ...prev, hora: e.target.value }))}
              aria-label="Hora del incidente"
            />
          </div>
          <span className="field-help">Toca para elegir la hora (formato 24 h).</span>
        </div>
      </div>

      <button className="btn-primary" onClick={() => onNavigate('denuncia-paso-3')}>
        Continuar
      </button>
    </div>
  );
};
