import React, { useRef, useState } from 'react';
import { AccessibilityState, ModalType, ScreenId } from '../types';
import { listen, ListenHandle, parseCommand, speak, VOICE_EXAMPLES, voiceSupported } from '../voice';

interface Props {
  onNavigate: (s: ScreenId) => void;
  onOpenModal: (m: ModalType) => void;
  setAcc: React.Dispatch<React.SetStateAction<AccessibilityState>>;
}

/** Botón flotante de micrófono: ejecuta acciones de la app con comandos de voz. */
export const VoiceAssistant: React.FC<Props> = ({ onNavigate, onOpenModal, setAcc }) => {
  const [listening, setListening] = useState(false);
  const [open, setOpen] = useState(false);
  const [heard, setHeard] = useState('');
  const [reply, setReply] = useState('');
  const handle = useRef<ListenHandle | null>(null);

  const run = (text: string) => {
    const action = parseCommand(text);
    setReply(action.say);
    speak(action.say);
    switch (action.kind) {
      case 'navigate':
        onNavigate(action.screen);
        setTimeout(() => setOpen(false), 1800);
        break;
      case 'modal':
        onOpenModal(action.modal);
        setOpen(false);
        break;
      case 'toggle':
        setAcc((p) => ({ ...p, [action.setting]: action.value ?? !p[action.setting] }));
        break;
      case 'fontSize':
        setAcc((p) => ({ ...p, fontSize: action.value }));
        break;
      default:
        break;
    }
  };

  const toggle = () => {
    if (listening) {
      handle.current?.stop();
      return;
    }
    setOpen(true);
    setHeard('');
    setReply('');
    if (!voiceSupported()) {
      setReply('Tu navegador no admite comandos de voz. Usa Chrome, Edge o Safari en iPhone.');
      return;
    }
    setListening(true);
    handle.current = listen({
      onPartial: setHeard,
      onFinal: (t) => {
        setHeard(t);
        run(t);
      },
      onError: (m) => setReply(m),
      onEnd: () => {
        setListening(false);
        handle.current = null;
      },
    });
  };

  return (
    <>
      {open && (
        <div className="voice-panel" role="dialog" aria-live="polite" aria-label="Asistente de voz">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong className="t-15">{listening ? 'Te escucho…' : 'Asistente de voz'}</strong>
            <button
              type="button"
              onClick={() => {
                handle.current?.stop();
                setOpen(false);
              }}
              style={{ background: 'transparent', border: 'none', color: 'var(--text2)', fontWeight: 700, cursor: 'pointer', fontSize: 18 }}
              aria-label="Cerrar asistente de voz"
            >
              ×
            </button>
          </div>
          {heard && <p className="t-16" style={{ fontWeight: 600 }}>«{heard}»</p>}
          {reply && <p className="t-14" style={{ color: 'var(--text2)' }}>{reply}</p>}
          {!heard && !reply && (
            <>
              <p className="t-14" style={{ color: 'var(--text2)' }}>Prueba diciendo:</p>
              <ul className="t-14">
                {VOICE_EXAMPLES.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      <button
        type="button"
        className={`voice-fab ${listening ? 'listening' : ''}`}
        onClick={toggle}
        aria-label={listening ? 'Dejar de escuchar' : 'Hablar: usar comandos de voz'}
        aria-pressed={listening}
        title="Comandos de voz"
      >
        <MicIcon />
      </button>
    </>
  );
};

export const MicIcon: React.FC<{ size?: number }> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M5 10a7 7 0 0 0 14 0" />
    <line x1="12" y1="17" x2="12" y2="22" />
  </svg>
);
