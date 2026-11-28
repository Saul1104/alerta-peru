// Cliente HTTP del backend de Alerta Perú.
// Las rutas son relativas (/api/...): en desarrollo Vite las redirige a http://localhost:8080
// (ver vite.config.ts), por lo que no hay problemas de CORS.

const BASE = '/api';
const STORAGE_KEY = 'alerta-peru.tokens';

interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function loadTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}

let tokens: Tokens | null = loadTokens();

function saveTokens(next: Tokens | null) {
  tokens = next;
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* almacenamiento no disponible: la sesión vive solo en memoria */
  }
}

export const isLoggedIn = () => tokens !== null;

let epoch = 0;
/** Cambia en cada inicio de sesión: permite recargar datos del usuario si cambió la cuenta. */
export const loginEpoch = () => epoch;

async function parseError(res: Response): Promise<ApiError> {
  let code = 'HTTP_' + res.status;
  let message = 'Ocurrió un error inesperado.';
  try {
    const data = await res.json();
    if (data?.code) code = data.code;
    if (data?.message) message = data.message;
  } catch {
    /* respuesta sin cuerpo JSON */
  }
  return new ApiError(res.status, code, message);
}

async function raw(path: string, init: RequestInit, auth: boolean): Promise<Response> {
  const headers = new Headers(init.headers);
  if (auth && tokens) headers.set('Authorization', `Bearer ${tokens.accessToken}`);
  try {
    return await fetch(BASE + path, { ...init, headers });
  } catch {
    throw new ApiError(0, 'NETWORK', 'No pudimos conectar con el servidor. Revisa tu conexión.');
  }
}

let refreshing: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (!tokens) return false;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await raw(
          '/auth/refresh',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken: tokens!.refreshToken }),
          },
          false,
        );
        if (!res.ok) {
          saveTokens(null);
          return false;
        }
        const t = await res.json();
        saveTokens({ accessToken: t.accessToken, refreshToken: t.refreshToken });
        return true;
      } catch {
        return false;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

async function request<T>(
  path: string,
  opts: { method?: string; body?: unknown; form?: FormData; auth?: boolean } = {},
): Promise<T> {
  const auth = opts.auth ?? true;
  const build = (): RequestInit => {
    const init: RequestInit = { method: opts.method ?? 'GET' };
    if (opts.form) init.body = opts.form;
    else if (opts.body !== undefined) {
      init.headers = { 'Content-Type': 'application/json' };
      init.body = JSON.stringify(opts.body);
    }
    return init;
  };

  let res = await raw(path, build(), auth);
  if (res.status === 401 && auth && tokens && (await tryRefresh())) {
    res = await raw(path, build(), auth);
  }
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// ---------- Tipos de respuesta ----------

export interface Profile {
  name: string;
  maskedDni: string;
  district: string | null;
  email: string;
  phone: string | null;
  anonymousDefault: boolean;
  shareContactDefault: boolean;
}

export interface AccessibilityDto {
  darkMode: boolean;
  daltonismo: 'desactivado' | 'protanopia' | 'deuteranopia' | 'tritanopia';
  fontSize: 'normal' | 'grande' | 'muy-grande';
  highContrast: boolean;
  reducedTransparency: boolean;
  screenReader: boolean;
}

export interface EvidenceDto {
  id: string;
  nombre: string;
  tipo: string;
  tamano: number;
}

export type ReportStatus = 'EN_REVISION' | 'ATENDIDO';

export interface ReportDto {
  code: string;
  tipo: string;
  descripcion: string;
  fecha: string; // yyyy-MM-dd
  hora: string; // HH:mm[:ss]
  distrito: string;
  direccion: string;
  identidad: 'anonima' | 'compartir';
  telefono: string | null;
  correo: string | null;
  status: ReportStatus;
  createdAt: string;
  attendedAt: string | null;
  archivos: EvidenceDto[];
  latitud: number | null;
  longitud: number | null;
}

export interface ReportSummary {
  code: string;
  tipo: string;
  fecha: string;
  distrito: string;
  status: ReportStatus;
  createdAt: string;
}

export interface MapIncident {
  code: string;
  tipo: string;
  distrito: string;
  fecha: string;
  status: ReportStatus;
  latitud: number | null;
  longitud: number | null;
}

export interface NewReport {
  tipo: string;
  descripcion: string;
  fecha: string;
  hora: string;
  distrito: string;
  direccion: string;
  identidad: 'anonima' | 'compartir';
  telefono?: string;
  correo?: string;
  confirmado: boolean;
  latitud?: number | null;
  longitud?: number | null;
}

// ---------- Utilidades de formato ----------

/** Convierte "10 / 10 / 2026" o "10/10/2026" a "10/10/2026" (formato que exige la API). */
export const normalizeDate = (v: string) =>
  v.replace(/\s+/g, '').split('/').map((p, i) => (i < 2 ? p.padStart(2, '0') : p)).join('/');
export const normalizeTime = (v: string) =>
  v.replace(/\s+/g, '').split(':').map((p) => p.padStart(2, '0')).join(':');

/** "2026-10-08" -> "08 / 10 / 2026" (formato visual del prototipo). */
export const displayDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d} / ${m} / ${y}`;
};

// ---------- Endpoints ----------

export const api = {
  async register(body: { name: string; dni: string; email: string; password: string; acceptPolicy: boolean }) {
    return request<{ message: string; localCode: string | null }>('/auth/register', { method: 'POST', body, auth: false });
  },
  async verify(email: string, code: string) {
    return request<{ message: string }>('/auth/verify', { method: 'POST', body: { email, code }, auth: false });
  },
  async login(email: string, password: string) {
    const t = await request<Tokens & { tokenType: string; expiresIn: number }>('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    });
    saveTokens({ accessToken: t.accessToken, refreshToken: t.refreshToken });
    epoch++;
  },
  async logout() {
    const current = tokens;
    saveTokens(null);
    if (current) {
      try {
        await request('/auth/logout', { method: 'POST', body: { refreshToken: current.refreshToken }, auth: false });
      } catch {
        /* el token local ya fue descartado */
      }
    }
  },
  clearSession() {
    saveTokens(null);
  },
  recovery(email: string) {
    return request<{ message: string; localCode: string | null }>('/auth/recovery', { method: 'POST', body: { email }, auth: false });
  },
  resetPassword(email: string, code: string, newPassword: string) {
    return request<{ message: string }>('/auth/reset-password', { method: 'POST', body: { email, code, newPassword }, auth: false });
  },
  cancelDeletion(email: string, password: string) {
    return request<{ message: string }>('/auth/cancel-deletion', { method: 'POST', body: { email, password }, auth: false });
  },

  me: () => request<Profile>('/me'),
  updateMe: (body: { name: string; district: string; email: string; phone: string }) =>
    request<Profile>('/me', { method: 'PATCH', body }),
  setPreferences: (body: { anonymousDefault: boolean; shareContactDefault: boolean }) =>
    request<Profile>('/me/preferences', { method: 'PATCH', body }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ message: string }>('/me/password', { method: 'POST', body: { currentPassword, newPassword } }),
  deleteAccount: (password: string, confirmed: boolean) =>
    request<{ scheduledAt: string; purgeAfter: string }>('/me', { method: 'DELETE', body: { password, confirmed } }),
  getAccessibility: () => request<AccessibilityDto>('/me/accessibility'),
  setAccessibility: (body: AccessibilityDto) =>
    request<AccessibilityDto>('/me/accessibility', { method: 'PATCH', body }),

  createReport: (body: NewReport) => request<ReportDto>('/reports', { method: 'POST', body }),
  listReports: (page = 0, size = 50) =>
    request<{ items: ReportSummary[]; page: number; size: number; total: number }>(`/reports?page=${page}&size=${size}`),
  updateReport: (code: string, body: NewReport) =>
    request<ReportDto>(`/reports/${encodeURIComponent(code)}`, { method: 'PUT', body }),
  getReport: (code: string) => request<ReportDto>(`/reports/${encodeURIComponent(code)}`),
  uploadEvidence: (code: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<EvidenceDto>(`/reports/${encodeURIComponent(code)}/evidence`, { method: 'POST', form });
  },
  incidents: (district?: string, type?: string) => {
    const q = new URLSearchParams();
    if (district?.trim()) q.set('district', district.trim());
    if (type) q.set('type', type);
    const qs = q.toString();
    return request<MapIncident[]>(`/incidents${qs ? '?' + qs : ''}`, { auth: false });
  },
};

// ---------- Estado compartido entre pantallas (no sensible) ----------

export const appSession = {
  /** Datos del registro en curso (la contraseña solo vive en memoria). */
  pending: null as null | { email: string; password: string; localCode: string | null },
  /** Código de reporte recién creado o seleccionado en el historial. */
  selectedReportCode: null as string | null,
  /** Credenciales usadas al solicitar eliminación, para poder cancelarla. */
  deletion: null as null | { email: string; password: string; purgeAfter: string },
  /** Código del reporte ya creado que se está corrigiendo (PUT en vez de POST). */
  editingCode: null as string | null,
  /** IDs de archivos del borrador que ya se subieron al backend. */
  uploadedFiles: new Set<string>(),
  /** Código de recuperación de contraseña (solo modo desarrollo). */
  recovery: null as null | { email: string; localCode: string | null },
};
