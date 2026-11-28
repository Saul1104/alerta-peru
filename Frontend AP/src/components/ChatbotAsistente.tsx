import React, { useEffect, useRef, useState } from 'react';
import { ModalType, ScreenId } from '../types';

// Asistente virtual de Alerta Perú.
// Funciona sin backend ni servicios externos: clasifica la consulta por palabras clave
// y responde con orientación y accesos directos a las pantallas de la app.

type ChatAction =
  | { label: string; kind: 'screen'; target: ScreenId }
  | { label: string; kind: 'modal'; target: ModalType }
  | { label: string; kind: 'ask'; text: string };

interface ChatMessage {
  id: string;
  from: 'bot' | 'user';
  text: string;
  actions?: ChatAction[];
}

interface Reply {
  text: string;
  actions?: ChatAction[];
}

interface Intent {
  id: string;
  keywords: string[];
  reply: Reply;
}

const STORAGE_KEY = 'alerta-peru.chatbot.v1';

const toScreen = (label: string, target: ScreenId): ChatAction => ({ label, kind: 'screen', target });
const toModal = (label: string, target: ModalType): ChatAction => ({ label, kind: 'modal', target });
const ask = (label: string, text: string): ChatAction => ({ label, kind: 'ask', text });

const EMERGENCY_LINES = `• 105 · Policía Nacional (delitos y seguridad)
• 106 · SAMU (emergencias médicas)
• 115 · Defensa Civil (desastres y riesgos)
• 116 · Bomberos (incendios y rescates)

Todas son gratuitas y atienden las 24 horas.`;

const INTENTS: Intent[] = [
  {
    id: 'emergencia',
    keywords: ['emergencia', 'urgente', 'auxilio', 'socorro', 'estoy en peligro', 'peligro ahora', 'necesito ayuda ya'],
    reply: {
      text: `Si estás en peligro ahora mismo:

• Aléjate del lugar si puedes hacerlo sin riesgo.
• No enfrentes a nadie ni entregues tus objetos.
• Llama al 105 (Policía Nacional) o al 106 (SAMU) si hay heridos.

Cuando estés a salvo, registra la denuncia en la app para dejar constancia.`,
      actions: [
        toModal('Llamar al 105', 'llamar-105'),
        toModal('Llamar al 106', 'llamar-106'),
        toScreen('Registrar denuncia', 'denuncia-paso-1'),
      ],
    },
  },
  {
    id: 'numeros',
    keywords: ['numeros de emergencia', 'telefonos de emergencia', 'a quien llamo', 'numero de policia', 'numero de ambulancia', 'lineas de emergencia'],
    reply: {
      text: `Estos son los números de emergencia en Perú:

${EMERGENCY_LINES}`,
      actions: [
        toModal('Llamar al 105', 'llamar-105'),
        toModal('Llamar al 106', 'llamar-106'),
        toModal('Llamar al 115', 'llamar-115'),
        toModal('Llamar al 116', 'llamar-116'),
      ],
    },
  },
  {
    id: 'policia',
    keywords: ['policia', 'policia nacional', '105', 'comisaria', 'serenazgo', 'delito'],
    reply: {
      text: `La Policía Nacional atiende emergencias y delitos en el 105, las 24 horas y de forma gratuita. El serenazgo de tu distrito puede apoyar en la zona; su número depende de tu municipalidad.

Si el hecho ya ocurrió, también puedes registrarlo en la app para dejar constancia.`,
      actions: [toModal('Llamar al 105', 'llamar-105'), toScreen('Registrar denuncia', 'denuncia-paso-1')],
    },
  },
  {
    id: 'samu',
    keywords: ['ambulancia', 'samu', '106', 'herido', 'herida', 'emergencia medica', 'desmayo', 'salud'],
    reply: {
      text: `Para emergencias médicas llama al SAMU 106 (24 horas, gratuito). Si hay riesgo de vida, llama primero y sigue las indicaciones del operador.

Luego puedes reportar el incidente en la app.`,
      actions: [toModal('Llamar al 106', 'llamar-106'), toScreen('Registrar denuncia', 'denuncia-paso-1')],
    },
  },
  {
    id: 'bomberos',
    keywords: ['bombero', 'bomberos', '116', 'incendio', 'fuego', 'humo', 'rescate'],
    reply: {
      text: `Para incendios, fugas de gas o rescates llama a los Bomberos al 116 (24 horas, gratuito). Aléjate del lugar y no intentes apagar un fuego grande por tu cuenta.

Después puedes registrar el incidente en la app.`,
      actions: [toModal('Llamar al 116', 'llamar-116'), toScreen('Registrar denuncia', 'denuncia-paso-1')],
    },
  },
  {
    id: 'defensa',
    keywords: ['defensa civil', '115', 'desastre', 'sismo', 'terremoto', 'huaico', 'inundacion', 'derrumbe', 'evacuacion'],
    reply: {
      text: `Para desastres y riesgos (sismos, huaicos, inundaciones, derrumbes) llama a Defensa Civil al 115. Sigue las indicaciones de las autoridades y evacúa por rutas seguras.`,
      actions: [toModal('Llamar al 115', 'llamar-115'), toScreen('Registrar denuncia', 'denuncia-paso-1')],
    },
  },
  {
    id: 'robo',
    keywords: ['robo', 'robaron', 'robar', 'asalto', 'asaltaron', 'hurto', 'arrebato', 'me quitaron', 'celular', 'cartera', 'billetera', 'moto', 'auto'],
    reply: {
      text: `Para reportar un robo o asalto:

1. Prioriza tu seguridad; no enfrentes al agresor.
2. Anota fecha, hora, distrito y una referencia de la dirección.
3. Describe lo ocurrido y los objetos sustraídos.
4. Adjunta fotos o documentos si los tienes.

Puedes hacerlo en 6 pasos desde la app. Si el delito está ocurriendo, llama al 105.`,
      actions: [
        toScreen('Nueva denuncia', 'denuncia-paso-1'),
        toModal('Llamar al 105', 'llamar-105'),
        ask('¿Qué evidencia adjunto?', 'que evidencia puedo adjuntar'),
      ],
    },
  },
  {
    id: 'violencia',
    keywords: ['violencia', 'agresion', 'agredieron', 'golpearon', 'acoso', 'acosan', 'violencia familiar', 'pareja', 'abusaron', 'me golpean'],
    reply: {
      text: `Si tú o alguien está en riesgo ahora, llama al 105 (Policía Nacional). Si hay heridos, al 106 (SAMU).

Para casos de violencia contra la mujer o violencia familiar puedes llamar gratis a la Línea 100, que atiende las 24 horas y brinda orientación y contención.

Guarda pruebas si es seguro hacerlo y registra el hecho en la app. Puedes denunciar de forma anónima.`,
      actions: [
        toModal('Llamar al 105', 'llamar-105'),
        toScreen('Registrar denuncia', 'denuncia-paso-1'),
        ask('Quiero denunciar anónimamente', 'quiero denunciar de forma anonima'),
      ],
    },
  },
  {
    id: 'accidente',
    keywords: ['accidente', 'choque', 'atropello', 'transito', 'trafico', 'colision'],
    reply: {
      text: `Ante un accidente de tránsito:

• Si hay heridos, llama al 106 (SAMU) y no muevas a las personas lesionadas salvo peligro inminente.
• Si hay riesgo para otros, llama al 105.
• Toma fotos del lugar y anota datos de los vehículos si puedes hacerlo con seguridad.

Luego registra el incidente en la app.`,
      actions: [toModal('Llamar al 106', 'llamar-106'), toModal('Llamar al 105', 'llamar-105'), toScreen('Registrar denuncia', 'denuncia-paso-1')],
    },
  },
  {
    id: 'extorsion',
    keywords: ['extorsion', 'extorcion', 'extorsionan', 'extorcionan', 'extorsionando', 'cupo', 'cobro de cupo', 'vacuna', 'vacunan', 'amenaza', 'amenazan', 'chantaje', 'me piden dinero'],
    reply: {
      text: `Ante una extorsión o amenaza:

• No pagues ni negocies con los extorsionadores.
• No borres mensajes, llamadas ni capturas: son pruebas.
• No compartas datos de tu familia ni tu ubicación.
• Denuncia en la comisaría más cercana o llama al 105.

También puedes registrar el hecho en la app, de forma anónima si lo prefieres.`,
      actions: [
        toScreen('Registrar denuncia', 'denuncia-paso-1'),
        toModal('Llamar al 105', 'llamar-105'),
        ask('Quiero denunciar anónimamente', 'quiero denunciar de forma anonima'),
      ],
    },
  },
  {
    id: 'estafa',
    keywords: ['estafa', 'estafaron', 'fraude', 'ciberdelito', 'hackearon', 'hackeo', 'suplantacion', 'phishing', 'tarjeta', 'transferencia', 'whatsapp', 'correo falso', 'link'],
    reply: {
      text: `Si fuiste víctima de una estafa o ciberdelito:

• No sigas enviando dinero ni compartas códigos de verificación.
• Guarda capturas, números, enlaces y comprobantes.
• Cambia tus contraseñas si alguien accedió a tus cuentas.
• Reporta el hecho en la app y, si afecta tu dinero, contacta a tu banco.

Para delitos informáticos también puedes acudir a la comisaría o a la DIVINCRI.`,
      actions: [toScreen('Registrar denuncia', 'denuncia-paso-1'), toScreen('Privacidad y seguridad', 'privacidad-seguridad')],
    },
  },
  {
    id: 'como_denunciar',
    keywords: ['como denuncio', 'como reportar', 'como reporto', 'quiero reportar', 'quiero denunciar', 'nueva denuncia', 'hacer denuncia', 'crear denuncia', 'registrar denuncia', 'reportar incidente', 'denunciar'],
    reply: {
      text: `Registrar una denuncia es fácil y toma pocos minutos:

1. Elige el tipo de incidente.
2. Describe qué pasó, cuándo y dónde.
3. Confirma la ubicación aproximada.
4. Adjunta evidencia (opcional).
5. Elige si deseas mantenerte anónimo.
6. Revisa y envía.

Al final recibirás un código para hacer seguimiento.`,
      actions: [toScreen('Iniciar denuncia', 'denuncia-paso-1')],
    },
  },
  {
    id: 'tipos',
    keywords: ['tipos', 'tipo de incidente', 'que puedo reportar', 'que incidentes', 'categorias', 'categoria', 'peligro en la via publica'],
    reply: {
      text: `Puedes reportar:

• Robo o asalto
• Extorsión (elige "Violencia o agresión" u "Otro" y descríbela)
• Accidente de tránsito
• Incendio
• Emergencia médica
• Violencia o agresión
• Peligro en la vía pública
• Otro

Elige el que mejor describa el hecho.`,
      actions: [toScreen('Nueva denuncia', 'denuncia-paso-1')],
    },
  },
  {
    id: 'evidencia',
    keywords: ['evidencia', 'foto', 'fotos', 'archivo', 'adjuntar', 'pdf', 'imagen', 'video', 'captura', 'prueba'],
    reply: {
      text: `Puedes adjuntar hasta 5 archivos por denuncia: JPG, PNG, WebP o PDF de máximo 20 MB cada uno.

Recomendaciones:
• Usa capturas claras y sin datos personales innecesarios.
• No adjuntes tu DNI ni documentos de terceros.
• La evidencia solo la ve el equipo que revisa tu reporte.`,
      actions: [toScreen('Nueva denuncia', 'denuncia-paso-1'), ask('¿Mis datos son privados?', 'quiero denunciar de forma anonima')],
    },
  },
  {
    id: 'anonimo',
    keywords: ['anonimo', 'anonima', 'anonimato', 'privacidad', 'mis datos', 'identidad', 'compartir contacto', 'no quiero dar mis datos'],
    reply: {
      text: `Puedes denunciar de forma anónima: tu nombre y DNI no se muestran en el reporte ni en el mapa. Solo compartirás teléfono o correo si eliges la opción de contacto.

El mapa público muestra únicamente tipo de incidente, distrito, fecha y estado; nunca la dirección exacta ni datos personales.`,
      actions: [toScreen('Nueva denuncia', 'denuncia-paso-1'), toScreen('Política de privacidad', 'politica-privacidad')],
    },
  },
  {
    id: 'estado',
    keywords: ['estado', 'seguimiento', 'mi reporte', 'mi denuncia', 'en revision', 'atendido', 'codigo de reporte', 'como va'],
    reply: {
      text: `Cada denuncia recibe un código (por ejemplo, AP-2026-XXXX). En Historial puedes ver si está EN REVISIÓN o ATENDIDA.

Si ya la enviaste, entra a Historial para consultar el detalle.`,
      actions: [toScreen('Ver mi historial', 'historial')],
    },
  },
  {
    id: 'historial',
    keywords: ['historial', 'mis reportes', 'mis denuncias', 'ver reportes', 'ver denuncias'],
    reply: {
      text: `En Historial encuentras todas tus denuncias con su estado y fecha. Puedes abrir cada una para ver el detalle y corregirla mientras siga en revisión.`,
      actions: [toScreen('Abrir historial', 'historial')],
    },
  },
  {
    id: 'mapa',
    keywords: ['mapa', 'incidentes cerca', 'zona', 'distrito', 'que pasa en mi zona', 'cercanos'],
    reply: {
      text: `El Mapa muestra incidentes reportados por distrito, con ubicación aproximada y sin datos personales. Puedes filtrar por Robos o Asaltos y buscar tu zona.`,
      actions: [toScreen('Abrir mapa', 'mapa')],
    },
  },
  {
    id: 'plazos',
    keywords: ['cuanto tarda', 'cuando responden', 'plazo', 'demora', 'tiempo de respuesta', 'cuanto demora'],
    reply: {
      text: `No podemos garantizar un plazo fijo: depende del tipo de incidente y de la carga de revisión. Las emergencias deben atenderse de inmediato llamando al 105, 106, 115 o 116.

El estado de tu denuncia se actualiza en Historial cuando pasa a ATENDIDA.`,
      actions: [toScreen('Ver mi historial', 'historial')],
    },
  },
  {
    id: 'accesibilidad',
    keywords: ['accesibilidad', 'daltonismo', 'letra grande', 'tamano de letra', 'contraste', 'lector de pantalla', 'modo oscuro', 'discapacidad', 'vision'],
    reply: {
      text: `En Perfil > Accesibilidad puedes activar modo oscuro, filtros para daltonismo, tamaño de letra grande, alto contraste y modo de lector de pantalla.`,
      actions: [toScreen('Abrir accesibilidad', 'accesibilidad')],
    },
  },
  {
    id: 'cuenta',
    keywords: ['contrasena', 'no puedo entrar', 'no me deja entrar', 'olvide', 'iniciar sesion', 'login', 'recuperar', 'correo', 'cuenta bloqueada', 'mi cuenta'],
    reply: {
      text: `Si no puedes iniciar sesión, usa "¿Olvidaste tu contraseña?" en la pantalla de acceso: enviaremos un código de 6 dígitos al correo registrado.

Si el problema continúa, revisa que el correo esté bien escrito y que tu cuenta esté verificada.`,
      actions: [toScreen('Recuperar cuenta', 'recuperar'), toScreen('Ir a iniciar sesión', 'login')],
    },
  },
  {
    id: 'eliminar',
    keywords: ['eliminar cuenta', 'borrar cuenta', 'darse de baja', 'borrar mis datos', 'eliminar mis datos'],
    reply: {
      text: `Puedes solicitar la eliminación desde Perfil > Privacidad y seguridad. La cuenta entra en un periodo de gracia de 30 días; durante ese tiempo puedes cancelar la eliminación iniciando sesión.

Al cumplirse el plazo, tus reportes se conservan sin datos personales ni adjuntos.`,
      actions: [toScreen('Privacidad y seguridad', 'privacidad-seguridad')],
    },
  },
  {
    id: 'datos',
    keywords: ['datos personales', 'cambiar correo', 'cambiar telefono', 'mi nombre', 'mi dni', 'editar perfil'],
    reply: {
      text: `En Datos personales puedes actualizar tu nombre, distrito, correo y teléfono. El DNI se muestra enmascarado y no se puede editar desde la app.`,
      actions: [toScreen('Abrir datos personales', 'datos-personales')],
    },
  },
  {
    id: 'capacidades',
    keywords: ['que haces', 'quien eres', 'ayuda', 'opciones', 'menu', 'que puedes hacer', 'como funciona'],
    reply: {
      text: `Soy el asistente virtual de Alerta Perú. Puedo ayudarte a:

• Orientarte para reportar robos, extorsiones, estafas y otros incidentes.
• Explicarte cómo adjuntar evidencia y mantenerte anónimo.
• Consultar el estado de tus denuncias.
• Acceder a los números de emergencia.

Escribe tu consulta o toca una opción.`,
      actions: [
        ask('¿Cómo denuncio?', 'como denuncio'),
        ask('Números de emergencia', 'numeros de emergencia'),
        ask('Ver mi reporte', 'estado de mi reporte'),
      ],
    },
  },
  {
    id: 'humano',
    keywords: ['hablar con una persona', 'hablar con alguien', 'humano', 'operador', 'agente', 'soporte', 'contacto'],
    reply: {
      text: `Soy un asistente automático, no una persona. Para una emergencia llama al 105 (Policía), 106 (SAMU), 115 (Defensa Civil) o 116 (Bomberos).

Si tu consulta es sobre la app, dime qué necesitas y trataré de orientarte.`,
      actions: [toModal('Llamar al 105', 'llamar-105'), toModal('Ver números', 'llamar-106')],
    },
  },
  {
    id: 'gracias',
    keywords: ['gracias', 'muchas gracias', 'te agradezco', 'ok gracias'],
    reply: {
      text: '¡De nada! Cuídate y recuerda: ante un peligro inmediato, llama al 105. Estoy aquí si necesitas algo más.',
    },
  },
  {
    id: 'despedida',
    keywords: ['adios', 'chao', 'hasta luego', 'nos vemos', 'bye'],
    reply: {
      text: 'Hasta luego. Mantente seguro y no dudes en volver si necesitas orientación.',
    },
  },
  {
    id: 'saludo',
    keywords: ['hola', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches', 'hey', 'que tal'],
    reply: {
      text: '¡Hola! Soy el asistente de Alerta Perú. ¿Quieres reportar un incidente, revisar tus denuncias o contactar a emergencias?',
      actions: [
        ask('¿Cómo denuncio?', 'como denuncio'),
        ask('Ver mi reporte', 'estado de mi reporte'),
        ask('Estoy en peligro', 'estoy en peligro ahora'),
      ],
    },
  },
];

const FALLBACK: Reply = {
  text: `No estoy seguro de haber entendido. Puedo ayudarte con:

• Cómo denunciar un robo, extorsión o estafa.
• Evidencia, privacidad y denuncias anónimas.
• Estado de tus reportes y mapa de incidencias.
• Números de emergencia (105, 106, 115, 116).

Prueba con una de estas opciones.`,
  actions: [
    ask('¿Cómo denuncio?', 'como denuncio'),
    ask('Números de emergencia', 'numeros de emergencia'),
    ask('Ver mi reporte', 'estado de mi reporte'),
  ],
};

// Frases que indican riesgo inmediato: se responden antes de cualquier otra coincidencia.
const URGENT = [
  'me estan robando',
  'me estan asaltando',
  'me estan atacando',
  'me quieren robar',
  'me siguen',
  'estoy en peligro',
  'auxilio',
  'socorro',
  'ayuda urgente',
  'emergencia ahora',
  'necesito ayuda ahora',
  'me estan extorsionando ahora',
];

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function score(text: string, keywords: string[]): number {
  const tokens = new Set(text.split(' '));
  let total = 0;
  for (const keyword of keywords) {
    const phrase = normalize(keyword);
    if (!phrase) continue;
    if (phrase.includes(' ')) {
      if (text.includes(phrase)) total += 20 + phrase.length;
    } else if (tokens.has(phrase)) {
      total += 10 + phrase.length;
    }
  }
  return total;
}

function answerBot(raw: string): Reply {
  const text = normalize(raw);
  if (!text) return FALLBACK;
  if (URGENT.some((phrase) => text.includes(phrase))) {
    return INTENTS.find((intent) => intent.id === 'emergencia')!.reply;
  }
  let best: Intent | null = null;
  let bestScore = 0;
  for (const intent of INTENTS) {
    const current = score(text, intent.keywords);
    if (current > bestScore) {
      best = intent;
      bestScore = current;
    }
  }
  return best ? best.reply : FALLBACK;
}

const WELCOME: ChatMessage = {
  id: 'welcome',
  from: 'bot',
  text: `Hola 👋 Soy el asistente virtual de Alerta Perú.

Puedo orientarte para reportar un incidente, revisar el estado de tus denuncias o contactar a emergencias.

¿En qué te ayudo?`,
  actions: [
    ask('Estoy en peligro', 'estoy en peligro ahora'),
    ask('¿Cómo denuncio?', 'como denuncio'),
    ask('Ver mi reporte', 'estado de mi reporte'),
  ],
};

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

function loadMessages(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [WELCOME];
    const parsed: unknown = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length > 0 &&
      parsed.every(
        (item) =>
          item &&
          typeof (item as ChatMessage).text === 'string' &&
          ((item as ChatMessage).from === 'bot' || (item as ChatMessage).from === 'user'),
      )
    ) {
      return parsed as ChatMessage[];
    }
  } catch {
    /* almacenamiento no disponible o datos corruptos */
  }
  return [WELCOME];
}

interface Props {
  onNavigate: (s: ScreenId) => void;
  onOpenModal: (m: ModalType) => void;
  hasNav: boolean;
  visible: boolean;
}

export const ChatbotAsistente: React.FC<Props> = ({ onNavigate, onOpenModal, hasNav, visible }) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(loadMessages);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-80)));
    } catch {
      /* sin persistencia */
    }
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, typing, open]);

  useEffect(() => {
    if (!open) return;
    const focus = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focus);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    setMessages((prev) => [...prev, { id: uid(), from: 'user', text }]);
    setInput('');
    setTyping(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const reply = answerBot(text);
      setMessages((prev) => [...prev, { id: uid(), from: 'bot', text: reply.text, actions: reply.actions }]);
      setTyping(false);
      timerRef.current = null;
    }, 550);
  };

  const runAction = (action: ChatAction) => {
    if (action.kind === 'screen') {
      onNavigate(action.target);
      setOpen(false);
    } else if (action.kind === 'modal') {
      onOpenModal(action.target);
      setOpen(false);
    } else {
      send(action.text);
    }
  };

  const reset = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setTyping(false);
    setMessages([WELCOME]);
  };

  if (!visible) return null;

  return (
    <>
      {!open && (
        <button
          type="button"
          className={`chat-fab ${hasNav ? 'with-nav' : ''}`}
          onClick={() => setOpen(true)}
          aria-label="Abrir asistente virtual de Alerta Perú"
          aria-expanded={false}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.6 9.6 0 0 1-3.9-.8L3 21l1.9-4.6A8.1 8.1 0 0 1 3.6 11.5a8.4 8.4 0 0 1 8.7-8.4 8.4 8.4 0 0 1 8.7 8.4Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="8.6" cy="11.5" r="1.1" fill="currentColor" />
            <circle cx="12.3" cy="11.5" r="1.1" fill="currentColor" />
            <circle cx="16" cy="11.5" r="1.1" fill="currentColor" />
          </svg>
          <span className="chat-fab-label">Asistente</span>
        </button>
      )}

      {open && (
        <section
          className={`chat-panel ${hasNav ? 'with-nav' : ''}`}
          role="dialog"
          aria-label="Asistente virtual de Alerta Perú"
        >
          <header className="chat-header">
            <div className="chat-avatar" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 3 4.5 6v6c0 4.4 3.1 7.6 7.5 9 4.4-1.4 7.5-4.6 7.5-9V6L12 3Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path d="m8.7 12 2.2 2.2 4.4-4.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="chat-title">
              <p className="chat-title-main">Asistente Alerta Perú</p>
              <p className="chat-title-sub">Orientación · respuestas automáticas</p>
            </div>
            <div className="chat-header-actions">
              <button type="button" className="chat-icon-btn" onClick={reset} aria-label="Borrar conversación" title="Borrar conversación">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button type="button" className="chat-icon-btn" onClick={() => setOpen(false)} aria-label="Cerrar asistente" title="Cerrar">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </header>

          <div className="chat-messages" ref={listRef} aria-live="polite" aria-atomic="false">
            {messages.map((message) => (
              <div key={message.id} className={`chat-row ${message.from}`}>
                <div className={`chat-bubble ${message.from}`}>{message.text}</div>
                {message.actions && message.actions.length > 0 && (
                  <div className="chat-actions">
                    {message.actions.map((action) => (
                      <button
                        key={`${message.id}-${action.label}`}
                        type="button"
                        className="chat-action"
                        onClick={() => runAction(action)}
                      >
                        {action.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {typing && (
              <div className="chat-row bot">
                <div className="chat-bubble bot chat-typing" aria-label="El asistente está escribiendo">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
          </div>

          <form
            className="chat-inputbar"
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
          >
            <input
              ref={inputRef}
              className="chat-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Escribe tu consulta…"
              aria-label="Escribe tu mensaje para el asistente"
              autoComplete="off"
            />
            <button type="submit" className="chat-send" aria-label="Enviar mensaje" disabled={!input.trim()}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </form>

          <p className="chat-disclaimer">
            Respuestas automáticas. No compartas contraseñas ni datos bancarios. Ante una emergencia, llama al 105.
          </p>
        </section>
      )}
    </>
  );
};
