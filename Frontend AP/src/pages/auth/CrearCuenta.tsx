import React, { useState } from 'react';
import { ScreenId } from '../../types';
import { api, ApiError, appSession } from '../../api';

interface Props {
  onNavigate: (s: ScreenId) => void;
}

export const RegisterPage: React.FC<Props> = ({ onNavigate }) => {
  const [regName, setRegName] = useState('');
  const [regDni, setRegDni] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regPass2, setRegPass2] = useState('');
  const [acceptPolicy, setAcceptPolicy] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    if (!regName.trim()) return setError('Escribe tu nombre completo.');
    if (!/^\d{8}$/.test(regDni)) return setError('El DNI debe tener 8 dígitos.');
    if (regPass.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    if (regPass !== regPass2) return setError('Las contraseñas no coinciden.');
    if (!acceptPolicy) return setError('Debes aceptar la Política de privacidad.');
    setLoading(true);
    try {
      const r = await api.register({
        name: regName.trim(),
        dni: regDni,
        email: regEmail.trim(),
        password: regPass,
        acceptPolicy,
      });
      appSession.pending = { email: regEmail.trim(), password: regPass, localCode: r.localCode };
      onNavigate('verificar-codigo');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo crear la cuenta.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container auth-container">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          onClick={() => onNavigate('bienvenida')}
          style={{ width: 48, height: 48, background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <img src="/assets/chevron-left.svg" alt="Atrás" width={28} height={28} />
        </button>
        <h1 className="t-24" style={{ fontWeight: 700 }}>
          Crear cuenta
        </h1>
      </div>

      <div className="field-group">
        <label className="field-label">Nombre completo</label>
        <div className="field-box">
          <input className="field-input" value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="Tu nombre y apellidos" />
        </div>
      </div>

      <div className="field-group">
        <label className="field-label">DNI (obligatorio)</label>
        <div className="field-box">
          <input className="field-input" value={regDni} onChange={(e) => setRegDni(e.target.value)} placeholder="8 dígitos" maxLength={8} />
        </div>
        <span className="field-help">Verificamos tu identidad con RENIEC para evitar denuncias falsas.</span>
      </div>

      <div className="field-group">
        <label className="field-label">Correo electrónico</label>
        <div className="field-box">
          <input type="email" className="field-input" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="tucorreo@ejemplo.com" />
        </div>
      </div>

      <div className="field-group">
        <label className="field-label">Contraseña</label>
        <div className="field-box">
          <input type="password" className="field-input" value={regPass} onChange={(e) => setRegPass(e.target.value)} placeholder="Escribe tu contraseña" />
        </div>
        <span className="field-help">Usa letras y números.</span>
      </div>

      <div className="field-group">
        <label className="field-label">Confirmar contraseña</label>
        <div className="field-box">
          <input type="password" className="field-input" value={regPass2} onChange={(e) => setRegPass2(e.target.value)} placeholder="Repite tu contraseña" />
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, paddingTop: 4 }}>
        <button
          type="button"
          onClick={() => setAcceptPolicy(!acceptPolicy)}
          style={{
            width: 24,
            height: 24,
            borderRadius: 6,
            background: acceptPolicy ? 'var(--primary)' : 'var(--surface)',
            border: '2px solid var(--primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          {acceptPolicy && <img src="/assets/check-white.svg" alt="" width={16} height={16} />}
        </button>
        <p className="t-14">
          Acepto la{' '}
          <span
            onClick={() => onNavigate('politica-privacidad')}
            style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'underline', cursor: 'pointer' }}
          >
            Política de privacidad
          </span>{' '}
          y el tratamiento de mis datos personales (Ley 29733).
        </p>
      </div>

      {error && (
        <div className="alert-box alert-error" role="alert">
          <img src="/assets/alert-error.svg" alt="" width={24} height={24} />
          <p className="t-14">{error}</p>
        </div>
      )}

      <button className="btn-primary" onClick={submit} disabled={loading}>
        {loading ? 'Creando cuenta…' : 'Crear cuenta'}
      </button>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 6 }} className="t-15">
        <span style={{ color: 'var(--text2)' }}>¿Ya tienes cuenta?</span>
        <button
          onClick={() => onNavigate('login')}
          style={{ background: 'transparent', border: 'none', color: 'var(--secondary)', fontWeight: 700, cursor: 'pointer' }}
          className="t-15"
        >
          Iniciar sesión
        </button>
      </div>
    </div>
  );
};
