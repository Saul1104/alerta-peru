import React, { useEffect, useState } from 'react';
import { ScreenId } from '../../types';
import { api, ApiError, appSession, displayDate, ReportSummary } from '../../api';

interface Props {
  onNavigate: (s: ScreenId) => void;
}

export const ReportHistoryPage: React.FC<Props> = ({ onNavigate }) => {
  const [items, setItems] = useState<ReportSummary[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .listReports()
      .then((r) => {
        if (!active) return;
        setItems(r.items);
        setTotal(r.total);
      })
      .catch((e) => active && setError(e instanceof ApiError ? e.message : 'No se pudo cargar el historial.'));
    return () => {
      active = false;
    };
  }, []);

  return (
  <div className="page-container">
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <button
        onClick={() => onNavigate('perfil')}
        style={{ width: 48, height: 48, background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <img src="/assets/chevron-left.svg" alt="Atrás" width={28} height={28} />
      </button>
      <h1 className="t-24" style={{ fontWeight: 700 }}>Historial de reportes</h1>
    </div>

    <p className="t-15" style={{ color: 'var(--text2)' }}>
      Consulta el estado de cada reporte que has creado.
    </p>

    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span className="t-17" style={{ fontWeight: 700 }}>Tus reportes ({total})</span>
    </div>

    {error && (
      <div className="alert-box alert-error" role="alert">
        <img src="/assets/alert-error.svg" alt="" width={24} height={24} />
        <p className="t-14">{error}</p>
      </div>
    )}

    {items === null && !error && <p className="t-14" style={{ color: 'var(--text2)' }}>Cargando…</p>}

    {items !== null && items.length === 0 && (
      <div className="card-surface" style={{ textAlign: 'center', padding: 28, color: 'var(--text2)' }}>
        <p className="t-14">Aún no has enviado reportes.</p>
      </div>
    )}

    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {(items ?? []).map((r) => {
        const done = r.status === 'ATENDIDO';
        return (
          <div key={r.code} className="card-bordered" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="t-17" style={{ fontWeight: 700 }}>{r.tipo}</span>
              <span
                className="t-12"
                style={{
                  background: done ? 'var(--successsoft)' : 'var(--warnsoft)',
                  border: `1px solid ${done ? 'var(--success)' : 'var(--warn)'}`,
                  color: done ? 'var(--success)' : undefined,
                  borderRadius: 14,
                  padding: '4px 10px',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <img src={done ? '/assets/alert-check.svg' : '/assets/clock.svg'} alt="" width={14} height={14} />
                {done ? 'Reporte atendido' : 'En revisión'}
              </span>
            </div>
            <p className="t-13" style={{ color: 'var(--text2)' }}>{r.code} · {displayDate(r.fecha)}</p>
            <p className="t-13" style={{ color: 'var(--text2)' }}>Lugar: {r.distrito}</p>
            <button
              type="button"
              onClick={() => {
                appSession.selectedReportCode = r.code;
                onNavigate(done ? 'estado-robo-atendido' : 'estado-en-revision');
              }}
              style={{
                alignSelf: 'flex-start',
                background: 'transparent',
                border: 'none',
                color: 'var(--secondary)',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '6px 0',
                cursor: 'pointer',
              }}
              className="t-15"
            >
              Ver estado <img src="/assets/chevron-right.svg" alt="" width={18} height={18} />
            </button>
          </div>
        );
      })}
    </div>
  </div>
  );
};
