import type { WorkflowExportSchema } from '../types/workflow.types';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';
const JSON_MIME = 'application/json';

export function formatError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  if (typeof err === 'object' && err !== null) {
    const obj = err as Record<string, unknown>;
    if (typeof obj.message === 'string') return obj.message;
    if (typeof obj.error === 'string') return obj.error;
    if (typeof obj.error === 'object' && obj.error !== null) {
      const inner = obj.error as Record<string, unknown>;
      if (typeof inner.message === 'string') return inner.message;
    }
    try {
      return JSON.stringify(err);
    } catch {
      return 'Error desconocido';
    }
  }
  return String(err);
}

let accessToken: string | null = null;
let tokenExpiresAt = 0;
let pickerReadyPromise: Promise<void> | null = null;
let gisReadyPromise: Promise<void> | null = null;
const scriptPromises = new Map<string, Promise<void>>();

export function isDriveConfigured(): boolean {
  return Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);
}

function getClientId(): string {
  const id = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  if (!id) {
    throw new Error(
      'Google Drive no está configurado (falta VITE_GOOGLE_CLIENT_ID).'
    );
  }
  return id;
}

// ─── Validación compartida de esquema JSON ────────────────────────────────────

export function parseWorkflowSchema(rawText: string): WorkflowExportSchema {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('El archivo JSON no contiene un objeto de flujo válido.');
  }

  const candidate = parsed as Partial<WorkflowExportSchema>;
  if (!Array.isArray(candidate.nodes) || !Array.isArray(candidate.edges)) {
    throw new Error(
      'El archivo no tiene la estructura de Action Workflow (faltan nodos o aristas).'
    );
  }

  const validNodes = candidate.nodes.every(
    (n) =>
      typeof n === 'object' &&
      n !== null &&
      typeof n.id === 'string' &&
      typeof n.position === 'object' &&
      n.position !== null &&
      typeof n.position.x === 'number' &&
      typeof n.position.y === 'number'
  );

  if (!validNodes) {
    throw new Error('Algunos nodos del archivo JSON tienen formato inválido.');
  }

  return candidate as WorkflowExportSchema;
}

// ─── Carga dinámica de scripts (con cache de promesas) ───────────────────────

function loadScript(src: string): Promise<void> {
  const cached = scriptPromises.get(src);
  if (cached) return cached;

  const promise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          scriptPromises.delete(src);
          reject(new Error(`No se pudo cargar: ${src}`));
        },
        { once: true }
      );
      return;
    }

    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => {
      s.dataset.loaded = 'true';
      resolve();
    };
    s.onerror = () => {
      scriptPromises.delete(src);
      s.remove();
      reject(new Error(`No se pudo cargar: ${src}`));
    };
    document.head.appendChild(s);
  });

  scriptPromises.set(src, promise);
  return promise;
}

async function ensurePicker(): Promise<void> {
  if (!pickerReadyPromise) {
    pickerReadyPromise = (async () => {
      await loadScript('https://apis.google.com/js/api.js');
      await new Promise<void>((resolve, reject) => {
        const gapi = (window as unknown as {
          gapi?: { load: (api: string, cb: () => void) => void };
        }).gapi;
        if (!gapi) {
          reject(new Error('No se pudo inicializar Google API Picker.'));
          return;
        }
        gapi.load('picker', resolve);
      });
    })().catch((err) => {
      pickerReadyPromise = null;
      throw err;
    });
  }
  return pickerReadyPromise;
}

async function ensureGis(): Promise<void> {
  if (!gisReadyPromise) {
    gisReadyPromise = loadScript('https://accounts.google.com/gsi/client').catch(
      (err) => {
        gisReadyPromise = null;
        throw err;
      }
    );
  }
  return gisReadyPromise;
}

// ─── Autenticación ───────────────────────────────────────────────────────────

async function authenticate(): Promise<string> {
  if (accessToken && Date.now() < tokenExpiresAt - 60_000) {
    return accessToken;
  }

  await ensureGis();

  return new Promise<string>((resolve, reject) => {
    const tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: getClientId(),
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error) {
          reject(new Error(`Error de autenticación: ${resp.error}`));
          return;
        }
        accessToken = resp.access_token;
        tokenExpiresAt = Date.now() + (resp.expires_in || 3600) * 1000;
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        reject(new Error(`Error de autenticación: ${formatError(err)}`));
      },
    });
    tokenClient.requestAccessToken();
  });
}

export function disconnectDrive(): void {
  if (accessToken) {
    try {
      google.accounts.oauth2.revoke(accessToken);
    } catch {
      // ignore revoke errors if GIS isn't available
    }
    accessToken = null;
    tokenExpiresAt = 0;
  }
}

export function isConnected(): boolean {
  return accessToken !== null && Date.now() < tokenExpiresAt;
}

// ─── Pickers ─────────────────────────────────────────────────────────────────

async function openFilePicker(
  token: string
): Promise<{ id: string; name: string } | null> {
  await ensurePicker();

  return new Promise((resolve) => {
    const view = new google.picker.View(google.picker.ViewId.DOCS);
    view.setMimeTypes(`${JSON_MIME},text/plain,application/octet-stream`);

    const picker = new google.picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(token)
      .setCallback((data: GooglePickerResponse) => {
        if (data.action === google.picker.Action.PICKED && data.docs?.length) {
          resolve({ id: data.docs[0].id, name: data.docs[0].name });
        } else if (data.action === google.picker.Action.CANCEL) {
          resolve(null);
        }
      })
      .build();

    picker.setVisible(true);
  });
}

async function openFolderPicker(token: string): Promise<string | null> {
  await ensurePicker();

  return new Promise((resolve) => {
    const view = new google.picker.DocsView(google.picker.ViewId.FOLDERS);
    view.setSelectFolderEnabled(true);
    view.setMimeTypes('application/vnd.google-apps.folder');

    const picker = new google.picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(token)
      .setCallback((data: GooglePickerResponse) => {
        if (data.action === google.picker.Action.PICKED && data.docs?.length) {
          resolve(data.docs[0].id);
        } else if (data.action === google.picker.Action.CANCEL) {
          resolve(null);
        }
      })
      .build();

    picker.setVisible(true);
  });
}

// ─── Importar / Exportar ─────────────────────────────────────────────────────

export async function importFromDrive(): Promise<{
  schema: WorkflowExportSchema;
  fileName: string;
} | null> {
  const token = await authenticate();

  const file = await openFilePicker(token);
  if (!file) return null;

  const resp = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (resp.status === 401) {
    accessToken = null;
    tokenExpiresAt = 0;
    throw new Error('Tu sesión de Google Drive expiró. Intenta nuevamente.');
  }

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Error al leer archivo (${resp.status}): ${errText}`);
  }

  const text = await resp.text();
  const schema = parseWorkflowSchema(text);
  const fileName = file.name.replace(/\.json$/i, '');
  return { schema, fileName };
}

export async function exportToDrive(
  schema: WorkflowExportSchema,
  fileName: string
): Promise<string | null> {
  const token = await authenticate();

  const folderId = await openFolderPicker(token);
  if (!folderId) return null;

  const json = JSON.stringify(schema, null, 2);
  const blob = new Blob([json], { type: JSON_MIME });

  const metadata = {
    name: `${fileName}.json`,
    mimeType: JSON_MIME,
    parents: [folderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: JSON_MIME })
  );
  form.append('file', blob);

  const resp = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: new Headers({ Authorization: `Bearer ${token}` }),
      body: form,
    }
  );

  if (resp.status === 401) {
    accessToken = null;
    tokenExpiresAt = 0;
    throw new Error('Tu sesión de Google Drive expiró. Intenta nuevamente.');
  }

  if (!resp.ok) {
    const err = await resp.text();
    throw new Error(`Error al subir a Drive (${resp.status}): ${err}`);
  }

  const result = (await resp.json()) as { id: string };
  return result.id;
}
