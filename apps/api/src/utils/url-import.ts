/**
 * Utilitários para importar uma receita a partir de um link (URL).
 *
 * Responsabilidades:
 * - Proteção contra SSRF: bloquear URLs que apontem para localhost ou redes
 *   privadas/internas (incl. metadata 169.254.169.254). Além da validação
 *   textual do hostname, resolvemos o DNS antes de conectar e seguimos
 *   redirects manualmente, revalidando cada destino (anti DNS-rebinding).
 * - Buscar o HTML com timeout e limite de tamanho.
 * - Extrair texto legível do HTML (sem libs novas, só regex).
 */

import { lookup } from 'node:dns/promises';

/** Tamanho máximo do HTML lido (~2MB). */
const MAX_HTML_BYTES = 2 * 1024 * 1024;
/** Timeout do fetch (~10s). */
const FETCH_TIMEOUT_MS = 10_000;
/** Tamanho máximo do texto extraído enviado à IA (~12000 chars). */
export const MAX_EXTRACTED_TEXT = 12_000;
/** Tamanho do "rawText" devolvido na resposta (início/resumo). */
export const RAW_TEXT_PREVIEW = 2_000;

/** Lançado quando a URL é inválida ou bloqueada (vira HTTP 400). */
export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeUrlError';
  }
}

/** Lançado em falha de rede/timeout/status não-2xx do fetch (vira HTTP 502). */
export class FetchUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FetchUrlError';
  }
}

/* ------------------------------------------------------------------ */
/* Proteção SSRF                                                       */
/* ------------------------------------------------------------------ */

/** Verifica se um IPv4 literal cai em alguma faixa privada/interna. */
function isPrivateIpv4(host: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const octets = m.slice(1, 5).map((n) => Number(n));
  if (octets.some((o) => o > 255)) return false;
  const [a, b] = octets as [number, number, number, number];

  // 0.0.0.0/8 (incl. 0.0.0.0), 127.0.0.0/8 (loopback)
  if (a === 0 || a === 127) return true;
  // 10.0.0.0/8
  if (a === 10) return true;
  // 172.16.0.0/12
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16
  if (a === 192 && b === 168) return true;
  // 169.254.0.0/16 (link-local, inclui 169.254.169.254 metadata)
  if (a === 169 && b === 254) return true;
  // 100.64.0.0/10 (CGNAT)
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

/** Verifica se um IPv6 literal (sem colchetes) é loopback/privado/interno. */
function isPrivateIpv6(host: string): boolean {
  let h = host.toLowerCase();
  // Remove zona de escopo (ex.: fe80::1%eth0).
  const pct = h.indexOf('%');
  if (pct >= 0) h = h.slice(0, pct);

  // ::1 loopback e :: (unspecified).
  if (h === '::1' || h === '::') return true;
  // IPv4-mapeado (::ffff:127.0.0.1) -> reusa a checagem v4.
  const mapped = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(h);
  if (mapped && mapped[1] && isPrivateIpv4(mapped[1])) return true;
  // fc00::/7 (ULA, fc/fd), fe80::/10 (link-local).
  if (/^f[cd][0-9a-f]{2}:/.test(h) || h.startsWith('fc') || h.startsWith('fd')) return true;
  if (/^fe[89ab][0-9a-f]:/.test(h) || h.startsWith('fe8') || h.startsWith('fe9') ||
      h.startsWith('fea') || h.startsWith('feb')) {
    return true;
  }
  return false;
}

/**
 * Valida a URL e aplica a proteção SSRF. Aceita só http/https e bloqueia
 * localhost, *.local e IPs literais privados/internos (v4 e v6).
 * @returns a URL normalizada (string) se for segura.
 * @throws {UnsafeUrlError} se a URL for inválida ou bloqueada.
 */
export function assertSafeUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new UnsafeUrlError('URL inválida');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new UnsafeUrlError('Apenas http(s) é permitido');
  }

  // hostname já vem sem porta; IPv6 vem com colchetes removidos pelo URL parser.
  const host = parsed.hostname.toLowerCase();

  if (host.length === 0) {
    throw new UnsafeUrlError('Host ausente na URL');
  }

  // Nomes óbvios de loopback/interno.
  if (host === 'localhost' || host === 'localhost.localdomain') {
    throw new UnsafeUrlError('Host bloqueado (localhost)');
  }
  // *.local e *.localhost (mDNS / interno).
  if (host.endsWith('.local') || host.endsWith('.localhost')) {
    throw new UnsafeUrlError('Host interno bloqueado');
  }

  // IPs literais privados/internos (v4 e v6).
  if (isPrivateIpv4(host) || isPrivateIpv6(host)) {
    throw new UnsafeUrlError('Endereço de rede interna/privada bloqueado');
  }

  return parsed.toString();
}

/** Verifica se um IP literal (v4 ou v6) cai em faixa privada/interna. */
function isPrivateIp(ip: string): boolean {
  return isPrivateIpv4(ip) || isPrivateIpv6(ip);
}

/**
 * Resolve o hostname (todos os endereços) e bloqueia se QUALQUER IP cair em
 * faixa privada/interna. Defesa contra DNS rebinding: a validação textual do
 * hostname não basta, pois o DNS pode apontar para um IP interno.
 * Hosts que já são IP literal não precisam de resolução (já validados antes).
 * @throws {UnsafeUrlError} se algum IP resolvido for interno/privado.
 * @throws {FetchUrlError} se a resolução de DNS falhar.
 */
async function assertResolvedIpsSafe(hostname: string): Promise<void> {
  const host = hostname.toLowerCase();

  // IP literal já foi validado em assertSafeUrl; não há o que resolver.
  if (isPrivateIp(host)) {
    throw new UnsafeUrlError('Endereço de rede interna/privada bloqueado');
  }
  const isLiteralIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':');
  if (isLiteralIp) return;

  let addresses: { address: string }[];
  try {
    addresses = await lookup(host, { all: true });
  } catch {
    throw new FetchUrlError('Não foi possível resolver o endereço da página');
  }

  if (addresses.length === 0) {
    throw new FetchUrlError('Não foi possível resolver o endereço da página');
  }
  for (const { address } of addresses) {
    if (isPrivateIp(address.toLowerCase())) {
      throw new UnsafeUrlError('Endereço de rede interna/privada bloqueado');
    }
  }
}

/* ------------------------------------------------------------------ */
/* Fetch com timeout e limite de tamanho                               */
/* ------------------------------------------------------------------ */

/** Número máximo de redirects seguidos manualmente. */
const MAX_REDIRECTS = 3;

/**
 * Executa o fetch com `redirect: 'manual'`, seguindo redirects manualmente
 * (até MAX_REDIRECTS hops). Antes de CADA conexão revalida a URL com
 * assertSafeUrl + resolução de IP, fechando a brecha de redirect para destino
 * interno. Compartilha o mesmo AbortController (timeout global).
 * @throws {UnsafeUrlError} se algum destino for bloqueado.
 * @throws {FetchUrlError} em timeout, erro de rede ou excesso de redirects.
 */
async function fetchFollowingSafeRedirects(
  startUrl: string,
  signal: AbortSignal,
): Promise<Response> {
  let currentUrl = startUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    // Revalida o hostname textualmente e resolve o DNS antes de conectar.
    const safeUrl = assertSafeUrl(currentUrl);
    await assertResolvedIpsSafe(new URL(safeUrl).hostname);

    let response: Response;
    try {
      response = await fetch(safeUrl, {
        method: 'GET',
        redirect: 'manual',
        signal,
        headers: {
          'User-Agent': 'NaMuladaReceitas/1.0 (+https://namulada.app)',
          Accept: 'text/html,application/xhtml+xml',
        },
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new FetchUrlError('Tempo limite ao buscar a página');
      }
      throw new FetchUrlError('Falha de rede ao buscar a página');
    }

    // 3xx com Location -> resolve o destino e segue manualmente.
    const isRedirect =
      response.status >= 300 && response.status < 400 && response.headers.has('location');
    if (!isRedirect) return response;

    // Descarta o corpo do redirect para liberar a conexão.
    await response.body?.cancel().catch(() => undefined);

    const location = response.headers.get('location') ?? '';
    // Resolve Location relativo contra a URL atual.
    currentUrl = new URL(location, safeUrl).toString();
  }

  throw new FetchUrlError('Excesso de redirecionamentos ao buscar a página');
}

/**
 * Busca o HTML de uma URL (já validada) com timeout (~10s) e limite de
 * tamanho (~2MB). Lê o corpo em streaming e aborta se ultrapassar o limite.
 * Segue redirects manualmente, revalidando cada destino (anti SSRF/rebinding).
 * @throws {UnsafeUrlError} se a URL (ou um redirect) for bloqueada.
 * @throws {FetchUrlError} em timeout, erro de rede ou status não-2xx.
 */
export async function fetchHtml(safeUrl: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetchFollowingSafeRedirects(safeUrl, controller.signal);
  } catch (error) {
    clearTimeout(timer);
    throw error;
  }

  try {
    if (!response.ok) {
      throw new FetchUrlError(`A página respondeu com status ${response.status}`);
    }

    const body = response.body;
    if (!body) {
      const text = await response.text();
      return text.slice(0, MAX_HTML_BYTES);
    }

    const reader = body.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: false });
    let received = 0;
    let html = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        received += value.byteLength;
        html += decoder.decode(value, { stream: true });
        if (received >= MAX_HTML_BYTES) {
          // Atingiu o limite: para de ler e descarta o resto.
          await reader.cancel().catch(() => undefined);
          break;
        }
      }
    }
    html += decoder.decode();
    return html;
  } catch (error) {
    if (error instanceof FetchUrlError) throw error;
    throw new FetchUrlError('Falha ao ler o conteúdo da página');
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/* Extração de texto legível                                           */
/* ------------------------------------------------------------------ */

/** Decodifica as entidades HTML mais comuns. */
function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)));
}

/**
 * Extrai texto legível de um HTML: remove <script>/<style>/<noscript> e seus
 * conteúdos, descarta as demais tags, decodifica entidades, colapsa espaços e
 * trunca para ~12000 caracteres.
 */
export function extractReadableText(html: string): string {
  const withoutBlocks = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, ' ');

  // Quebra de linha em fim de blocos comuns para preservar estrutura mínima.
  const withBreaks = withoutBlocks
    .replace(/<\/(p|div|li|tr|h[1-6]|br|section|article)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n');

  const text = decodeEntities(withBreaks.replace(/<[^>]+>/g, ' '))
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text.slice(0, MAX_EXTRACTED_TEXT);
}
