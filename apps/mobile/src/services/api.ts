import { Platform } from 'react-native';
import Constants from 'expo-constants';
import type {
  Recipe,
  TranscribeResult,
  GenerateImageResult,
  ImportUrlResult,
} from '@namulada/shared';

/**
 * Cliente HTTP da API. A URL vem de EXPO_PUBLIC_API_URL (.env).
 * No celular físico, use o IP da máquina na rede local, não "localhost".
 *
 * A API NÃO tem banco — só executa tarefas de IA (transcrição, OCR, estruturação
 * e geração de imagem). A persistência é local (SQLite). Veja `db/recipesRepo`.
 */
const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
  'http://localhost:3333';

/**
 * Token opcional para proteger as rotas /ai na nuvem (gastam créditos pagos).
 * Quando o servidor define a env API_TOKEN, ele exige `Authorization: Bearer`.
 * No dev local o servidor não exige token, então EXPO_PUBLIC_API_TOKEN fica vazio
 * e nenhum header de auth é enviado. (No PWA o token vai pro bundle — é só uma
 * barreira contra abuso casual, combinada com CORS e rate limit no servidor.)
 */
const API_TOKEN = process.env.EXPO_PUBLIC_API_TOKEN;

/**
 * Monta os headers de autenticação: inclui `Authorization: Bearer <token>` só
 * quando há token não vazio. `extra` permite mesclar outros headers (ex.: o
 * Content-Type do JSON), sem nunca forçar Content-Type no multipart.
 */
function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (API_TOKEN && API_TOKEN.length > 0) {
    headers.Authorization = `Bearer ${API_TOKEN}`;
  }
  return headers;
}

/**
 * Erro de API com status. `aiNotConfigured` sinaliza o caso 503 (sem
 * OPENAI_API_KEY), para a UI mostrar mensagem amigável e específica.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly aiNotConfigured: boolean;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.aiNotConfigured = status === 503;
  }
}

/** Mensagem amigável para erros de IA/rede. */
export function friendlyAiError(error: unknown): string {
  if (error instanceof ApiError && error.aiNotConfigured) {
    return 'Configure a OPENAI_API_KEY para usar IA.';
  }
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error && /network|fetch|timeout/i.test(error.message)) {
    return 'Sem conexão com o servidor de IA. Verifique sua rede e a EXPO_PUBLIC_API_URL.';
  }
  return error instanceof Error ? error.message : 'Erro inesperado ao usar a IA.';
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { headers: authHeaders() });
  if (!res.ok) throw new ApiError(`Erro ${res.status} ao chamar ${path}`, res.status);
  return (await res.json()) as T;
}

async function postJson<TReq extends object, TRes>(path: string, body: TReq): Promise<TRes> {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new ApiError(await errorMessage(res, path), res.status);
  return (await res.json()) as TRes;
}

/** Parte de arquivo do multipart: URI + MIME/nome (opcionais → derivados da URI). */
interface FilePart {
  uri: string;
  /** MIME explícito (ex.: 'audio/m4a'). Quando ausente, derivado da extensão. */
  mimeType?: string;
  /** Nome de arquivo explícito. Quando ausente, derivado da URI. */
  name?: string;
}

async function postFile<TRes>(path: string, file: FilePart, fieldName: string): Promise<TRes> {
  const name = file.name ?? fileNameFromUri(file.uri);
  const type = file.mimeType ?? mimeFromUri(file.uri);
  const form = new FormData();

  if (Platform.OS === 'web') {
    // No navegador, FormData exige um Blob/File real — o truque { uri, name, type }
    // do React Native não funciona. As URIs do web são `data:`/`blob:`.
    // `data:` decodificamos direto para Blob (evita um fetch desnecessário e
    // problemas com data URIs grandes); `blob:` resolvemos via fetch.
    const blob = file.uri.startsWith('data:')
      ? dataUriToBlob(file.uri)
      : await fetch(file.uri).then((r) => r.blob());
    const finalType = blob.type && blob.type.length > 0 ? blob.type : type;
    form.append(fieldName, new File([blob], name, { type: finalType }));
  } else {
    // React Native aceita { uri, name, type } como parte do multipart.
    form.append(fieldName, {
      uri: file.uri,
      name,
      type,
      // O tipo do RN para multipart não está no lib.dom; cast controlado.
    } as unknown as Blob);
  }

  try {
    // NÃO definimos Content-Type aqui — o fetch/FormData precisa gerar o boundary
    // do multipart sozinho. Só anexamos o Authorization (quando há token).
    const res = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: authHeaders(),
      body: form,
    });
    if (!res.ok) {
      // 413 (Payload Too Large): arquivo grande demais para o servidor — mensagem
      // específica em vez do texto cru do servidor.
      const msg =
        res.status === 413
          ? 'Arquivo grande demais para enviar. Tente um trecho mais curto ou uma foto menor.'
          : await errorMessage(res, path);
      // Loga o erro real (status + mensagem do servidor) para diagnóstico de
      // rede/servidor — em vez de falhar em silêncio.
      console.warn(`[api] POST ${path} falhou (${res.status}): ${msg} [type=${type}]`);
      throw new ApiError(msg, res.status);
    }
    return (await res.json()) as TRes;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    // Erro de rede/fetch: loga e propaga (friendlyAiError traduz para o usuário).
    console.warn(`[api] POST ${path} erro de rede:`, e);
    throw e;
  }
}

/**
 * Decodifica uma data URI (`data:<mime>;base64,<dados>`) diretamente em Blob,
 * sem passar por `fetch`. Suporta o caso base64 (o usado pelo app — câmera,
 * imagem gerada por IA). Para data URIs não-base64, recai em `fetch`.
 */
function dataUriToBlob(dataUri: string): Blob {
  const commaIdx = dataUri.indexOf(',');
  const header = dataUri.slice(5, commaIdx); // entre 'data:' e ','
  const isBase64 = /;base64/i.test(header);
  const mime = header.split(';')[0] || 'application/octet-stream';
  const data = dataUri.slice(commaIdx + 1);

  if (!isBase64) {
    // URL-encoded: decodifica como texto.
    return new Blob([decodeURIComponent(data)], { type: mime });
  }

  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

async function errorMessage(res: Response, path: string): Promise<string> {
  try {
    const data = (await res.json()) as { message?: string; error?: string };
    return data.message ?? data.error ?? `Erro ${res.status} ao chamar ${path}`;
  } catch {
    return `Erro ${res.status} ao chamar ${path}`;
  }
}

function fileNameFromUri(uri: string): string {
  const last = uri.split('/').pop();
  return last && last.length > 0 ? last : 'upload';
}

function mimeFromUri(uri: string): string {
  const ext = uri.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'm4a':
      return 'audio/m4a';
    case 'mp4':
      return 'audio/mp4';
    case 'aac':
      return 'audio/aac';
    case 'mp3':
      return 'audio/mpeg';
    case 'wav':
      return 'audio/wav';
    case 'webm':
      return 'audio/webm';
    case 'ogg':
      return 'audio/ogg';
    case 'caf':
      return 'audio/x-caf';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'heic':
      return 'image/heic';
    default:
      return 'application/octet-stream';
  }
}

/** Endpoints de leitura de receitas (legado — o app usa SQLite local). */
export const recipesApi = {
  list: () => getJson<Recipe[]>('/recipes'),
  getById: (id: string) => getJson<Recipe>(`/recipes/${id}`),
};

/** Áudio para upload: URI + MIME/nome explícitos (alinhados ao preset de gravação). */
export interface AudioUpload {
  uri: string;
  mimeType?: string;
  name?: string;
}

/** Endpoints de IA. */
export const aiApi = {
  /**
   * Transcreve áudio (ditado) e devolve texto bruto + rascunho de receita.
   * Aceita o MIME/nome explícitos do gravador para casar com a allowlist da API.
   */
  transcribeAudio: (audio: AudioUpload) =>
    postFile<TranscribeResult>('/ai/transcribe-audio', audio, 'audio'),

  /** OCR de foto/print e devolve texto bruto + rascunho de receita. */
  transcribeImage: (fileUri: string) =>
    postFile<TranscribeResult>('/ai/transcribe-image', { uri: fileUri }, 'image'),

  /** Gera uma imagem (base64) para a receita. */
  generateImage: (input: { title: string; description?: string; ingredientsHint?: string }) =>
    postJson<typeof input, GenerateImageResult>('/ai/generate-image', input),

  /**
   * Importa uma receita a partir de um link (URL): a API busca o HTML, extrai
   * o texto legível e pede à IA para estruturar a receita. Devolve texto bruto
   * (para conferência) + rascunho. Reaproveita o tratamento de erro de `postJson`
   * (503 IA não configurada, rede); a UI traduz via `friendlyAiError`.
   */
  importUrl: (url: string) =>
    postJson<{ url: string }, ImportUrlResult>('/ai/import-url', { url }),
};
