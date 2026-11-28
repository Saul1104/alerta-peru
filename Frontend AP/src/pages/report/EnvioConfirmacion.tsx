import React, { useEffect, useState } from 'react';
import { emptyDraft, ReportDraft, ScreenId } from '../../types';
import { api, ApiError, appSession, normalizeDate, normalizeTime } from '../../api';

interface Props {
  screen: 'enviando-denuncia' | 'confirmacion';
  draft: ReportDraft;
  setDraft: React.Dispatch<React.SetStateAction<ReportDraft>>;
  onNavigate: (s: ScreenId) => void;
}

// Evita enviar dos veces la misma denuncia (React StrictMode ejecuta los efectos dos veces en desarrollo).
let inFlight: Promise<string> | null = null;

async function submitReport(draft: ReportDraft): Promise<string> {
  const body = {
    tipo: draft.tipo,
    descripcion: draft.descripcion.trim(),
    fecha: normalizeDate(draft.fecha),
    hora: normalizeTime(draft.hora),
    distrito: draft.distrito,
    direccion: draft.direccion,
    identidad: draft.identidad,
    telefono: draft.identidad === 'compartir' ? draft.telefono : undefined,
    correo: draft.identidad === 'compartir' && draft.correo ? draft.correo : undefined,
    confirmado: draft.confirmado,
    latitud: draft.latitud,
    longitud: draft.longitud,
  };
  const report = appSession.editingCode
    ? await api.updateReport(appSession.editingCode, body)
    : await api.createReport(body);
  appSession.editingCode = report.code;
  appSession.selectedReportCode = report.code;
  for (const f of draft.archivos) {
    if (!f.file || appSession.uploadedFiles.has(f.id)) continue;
    await api.uploadEvidence(report.code, f.file);
    appSession.uploadedFiles.add(f.id);
  }
  return report.code;
}

export const ReportSubmissionPage: React.FC<Props> = ({ screen, draft, setDraft, onNavigate }) => {
  const [error, setError] = useState('');

  useEffect(() => {
    if (screen !== 'enviando-denuncia') return;
    setError('');
    if (!inFlight) {
      inFlight = submitReport(draft).finally(() => {
        inFlight = null;
      });
    }
    let active = true;
    inFlight
      .then(() => active && onNavigate('confirmacion'))
      .catch((e) => {
        if (!active) return;
        setError(e instanceof ApiError ? e.message : 'No se pudo enviar la denuncia.');
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  const finish = (target: ScreenId) => {
    appSession.editingCode = null;
    appSession.uploadedFiles = new Set();
    setDraft({ ...emptyDraft });
    onNavigate(target);
  };

  if (screen === 'enviando-denuncia') {
    return (
      <div className="page-container auth-container" style={{ alignItems: 'center', textAlign: 'center' }}>
        <h1 className="t-24" style={{ fontWeight: 700, alignSelf: 'flex-start' }}>Enviando</h1>
        <div style={{ margin: '36px 0 12px' }}>
          <img src="/assets/spinner-lg.svg" alt="Cargando" width={88} height={88} className="spin-icon" />
        </div>
        <h2 className="t-24" style={{ fontWeight: 700 }}>Enviando tu denuncia…</h2>
        <p className="t-16" style={{ color: 'var(--text2)' }}>
          Estamos cifrando y registrando tu reporte. No cierres la aplicación.
        </p>
        <div className="alert-box alert-info" style={{ textAlign: 'left', marginTop: 12 }}>
          <img src="/assets/alert-info.svg" alt="" width={24} height={24} />
          <p className="t-14">Tu denuncia se guarda como borrador si se pierde la conexión.</p>
        </div>
        {error && (
          <>
            <div className="alert-box alert-error" role="alert" style={{ textAlign: 'left' }}>
              <img src="/assets/alert-error.svg" alt="" width={24} height={24} />
              <p className="t-14">{error}</p>
            </div>
            <button className="btn-primary" style={{ marginTop: 8 }} onClick={() => onNavigate('denuncia-paso-6')}>
              Volver a revisar
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="page-container auth-container" style={{ alignItems: 'center', textAlign: 'center' }}>
      <h1 className="t-24" style={{ fontWeight: 700, alignSelf: 'flex-start' }}>Confirmación</h1>

      <div style={{ width: 80, height: 80, borderRadius: 40, background: 'var(--successsoft)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 12 }}>
        <img src="/assets/check-success-lg.svg" alt="" width={44} height={44} />
      </div>

      <h2 className="t-24" style={{ fontWeight: 700 }}>Denuncia enviada</h2>
      <p className="t-15" style={{ color: 'var(--text2)' }}>Tu reporte fue registrado correctamente.</p>

      <div className="card-surface" style={{ width: '100%', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span className="t-13" style={{ color: 'var(--text2)' }}>Código de seguimiento</span>
        <span className="t-28" style={{ fontWeight: 700 }}>{appSession.selectedReportCode ?? '—'}</span>
      </div>

      <div className="alert-box alert-info" style={{ textAlign: 'left' }}>
        <img src="/assets/alert-info.svg" alt="" width={24} height={24} />
        <p className="t-14">
          Guarda este código para consultar el estado de tu reporte en cualquier momento.
        </p>
      </div>

      <button className="btn-primary" onClick={() => { appSession.editingCode = null; appSession.uploadedFiles = new Set(); setDraft({ ...emptyDraft }); onNavigate('estado-en-revision'); }}>
        Ver estado del reporte
      </button>
      <button className="btn-secondary" onClick={() => finish('inicio')}>
        Volver al inicio
      </button>
      <button
        type="button"
        onClick={() => onNavigate('denuncia-paso-6')}
        style={{ background: 'transparent', border: 'none', color: 'var(--secondary)', fontWeight: 600, height: 44, cursor: 'pointer' }}
        className="t-15"
      >
        ¿Te equivocaste? Corregir reporte
      </button>
    </div>
  );
};
