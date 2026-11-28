// Interfaces por voz: reconocimiento (SpeechRecognition) y respuesta hablada (speechSynthesis)
// usando la Web Speech API del navegador. Funciona en Chrome/Edge (escritorio y Android) y en
// Safari de iPhone (iOS 14.5+). Requiere HTTPS y permiso de micrófono.

import { ModalType, ScreenId } from './types';

// Tipos mínimos: la Web Speech API no viene en lib.dom de TypeScript.
interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

const RecognitionCtor: (new () => Recognition) | undefined =
  typeof window !== 'undefined'
    ? ((window as unknown as Record<string, unknown>).SpeechRecognition as new () => Recognition) ??
      ((window as unknown as Record<string, unknown>).webkitSpeechRecognition as new () => Recognition)
    : undefined;

export const voiceSupported = () => !!RecognitionCtor;

export function speak(text: string) {
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'es-PE';
    u.rate = 1.05;
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('es'));
    if (voice) u.voice = voice;
    window.speechSynthesis.speak(u);
  } catch {
    /* síntesis no disponible */
  }
}

export interface ListenHandle {
  stop(): void;
}

/**
 * Escucha una frase. onPartial recibe el texto mientras se habla; onFinal el texto final.
 * Con continuous=true sigue escuchando hasta llamar a stop() (útil para dictado).
 */
export function listen(opts: {
  continuous?: boolean;
  onPartial?: (text: string) => void;
  onFinal: (text: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}): ListenHandle | null {
  if (!RecognitionCtor) {
    opts.onError?.('Tu navegador no admite comandos de voz. Usa Chrome, Edge o Safari en iPhone.');
    opts.onEnd?.();
    return null;
  }
  const rec = new RecognitionCtor();
  rec.lang = 'es-PE';
  rec.interimResults = true;
  rec.continuous = !!opts.continuous;
  rec.maxAlternatives = 1;
  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      const text = r[0].transcript;
      if (r.isFinal) opts.onFinal(text.trim());
      else interim += text;
    }
    if (interim) opts.onPartial?.(interim.trim());
  };
  rec.onerror = (e) => {
    const map: Record<string, string> = {
      'not-allowed': 'Permite el acceso al micrófono para usar la voz.',
      'service-not-allowed': 'Permite el acceso al micrófono para usar la voz.',
      'no-speech': 'No te escuché. Toca el micrófono e intenta de nuevo.',
      'audio-capture': 'No se encontró un micrófono.',
      network: 'Sin conexión: el reconocimiento de voz necesita internet.',
      aborted: '',
    };
    const msg = map[e.error] ?? 'No se pudo reconocer la voz.';
    if (msg) opts.onError?.(msg);
  };
  rec.onend = () => opts.onEnd?.();
  try {
    rec.start();
  } catch {
    opts.onError?.('No se pudo iniciar el micrófono.');
    opts.onEnd?.();
    return null;
  }
  return { stop: () => rec.stop() };
}

// ---------- Comandos ----------

export type VoiceAction =
  | { kind: 'navigate'; screen: ScreenId; say: string }
  | { kind: 'modal'; modal: ModalType; say: string }
  | { kind: 'toggle'; setting: 'darkMode' | 'highContrast'; value?: boolean; say: string }
  | { kind: 'fontSize'; value: 'normal' | 'grande' | 'muy-grande'; say: string }
  | { kind: 'help'; say: string }
  | { kind: 'unknown'; say: string };

export const VOICE_EXAMPLES = [
  '"Nueva denuncia"',
  '"Llamar a la policía" · "ambulancia" · "bomberos"',
  '"Abrir mapa" · "Mis reportes" · "Inicio" · "Perfil"',
  '"Modo oscuro" · "Letra grande" · "Alto contraste"',
  '"Ayuda"',
];

const norm = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[¿?¡!.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const has = (t: string, ...words: string[]) => words.some((w) => t.includes(w));

export function parseCommand(raw: string): VoiceAction {
  const t = norm(raw);

  // "Quiero denunciar un robo" es una denuncia, no una llamada.
  if (has(t, 'nueva denuncia', 'denunciar', 'reportar', 'nuevo reporte', 'hacer una denuncia'))
    return { kind: 'navigate', screen: 'denuncia-paso-1', say: 'Empecemos tu denuncia. Elige el tipo de incidente.' };

  // Emergencias: siempre abren la confirmación antes de llamar.
  if (has(t, 'policia', '105', 'me estan robando', 'auxilio'))
    return { kind: 'modal', modal: 'llamar-105', say: 'Te muestro la llamada a la Policía Nacional, ciento cinco.' };
  if (has(t, 'samu', 'ambulancia', '106', 'emergencia medica', 'herido'))
    return { kind: 'modal', modal: 'llamar-106', say: 'Te muestro la llamada al SAMU, ciento seis.' };
  if (has(t, 'bombero', 'incendio', 'fuego', '116'))
    return { kind: 'modal', modal: 'llamar-116', say: 'Te muestro la llamada a los Bomberos, ciento dieciséis.' };
  if (has(t, 'defensa civil', '115', 'sismo', 'terremoto', 'huaico'))
    return { kind: 'modal', modal: 'llamar-115', say: 'Te muestro la llamada a Defensa Civil, ciento quince.' };

  if (has(t, 'historial', 'mis reportes', 'mis denuncias', 'estado de mi'))
    return { kind: 'navigate', screen: 'historial', say: 'Abriendo tus reportes.' };
  if (has(t, 'mapa', 'incidentes cerca'))
    return { kind: 'navigate', screen: 'mapa', say: 'Abriendo el mapa de incidencias.' };
  if (has(t, 'accesibilidad'))
    return { kind: 'navigate', screen: 'accesibilidad', say: 'Abriendo accesibilidad.' };
  if (has(t, 'datos personales', 'mis datos'))
    return { kind: 'navigate', screen: 'datos-personales', say: 'Abriendo tus datos personales.' };
  if (has(t, 'perfil', 'mi cuenta'))
    return { kind: 'navigate', screen: 'perfil', say: 'Abriendo tu perfil.' };
  if (has(t, 'inicio', 'pantalla principal', 'volver'))
    return { kind: 'navigate', screen: 'inicio', say: 'Volviendo al inicio.' };
  if (has(t, 'cerrar sesion', 'salir de la cuenta'))
    return { kind: 'modal', modal: 'cerrar-sesion', say: '¿Quieres cerrar sesión? Confirma en pantalla.' };

  if (has(t, 'modo oscuro', 'tema oscuro'))
    return { kind: 'toggle', setting: 'darkMode', value: true, say: 'Modo oscuro activado.' };
  if (has(t, 'modo claro', 'tema claro'))
    return { kind: 'toggle', setting: 'darkMode', value: false, say: 'Modo claro activado.' };
  if (has(t, 'alto contraste', 'mas contraste'))
    return { kind: 'toggle', setting: 'highContrast', say: 'Cambié el alto contraste.' };
  if (has(t, 'muy grande'))
    return { kind: 'fontSize', value: 'muy-grande', say: 'Letra muy grande.' };
  if (has(t, 'letra grande', 'agrandar', 'texto grande', 'mas grande'))
    return { kind: 'fontSize', value: 'grande', say: 'Letra grande.' };
  if (has(t, 'letra normal', 'texto normal'))
    return { kind: 'fontSize', value: 'normal', say: 'Letra normal.' };

  if (has(t, 'ayuda', 'que puedo decir', 'comandos'))
    return {
      kind: 'help',
      say: 'Puedes decir: nueva denuncia, llamar a la policía, abrir mapa, mis reportes o modo oscuro.',
    };

  return { kind: 'unknown', say: 'No entendí. Di "ayuda" para escuchar los comandos.' };
}
