import OpenAI from 'openai';
import { z } from 'zod';
import type { AiRecipeDraft, TranscribeResult } from '@namulada/shared';
import { env } from '../config/env.js';

/**
 * Service que encapsula TODO o acesso à IA.
 * Centraliza o cliente, os modelos usados e a validação (Zod) das respostas.
 *
 * Provedor: compatível com a OpenAI via `OPENAI_BASE_URL`. Em produção usamos o
 * OpenRouter, que é compatível com a OpenAI APENAS no endpoint /chat/completions
 * (incluindo entrada de áudio e geração de imagem em modelos multimodais). Ele NÃO
 * expõe /audio/transcriptions (Whisper) nem /images/generations, por isso áudio e
 * imagem são implementados via chat/completions.
 *
 * Regras importantes:
 * - A chave vem só do env (`OPENAI_API_KEY`) e nunca é exposta em respostas/logs.
 * - Se a chave não estiver configurada, qualquer chamada lança `OpenAiNotConfiguredError`,
 *   que a camada de rotas converte em HTTP 503.
 * - Toda resposta de IA que é "estruturada" (JSON) é validada com Zod antes de retornar.
 */

/** Modelos usados, vindos do env para facilitar troca sem recompilar. */
const MODELS = {
  /** Visão + texto: OCR de foto e estruturação texto -> receita. */
  vision: env.AI_VISION_MODEL,
  /** Áudio (multimodal): ditado -> transcrição + receita. */
  audio: env.AI_AUDIO_MODEL,
  /** Geração de imagem. */
  image: env.AI_IMAGE_MODEL,
} as const;

/** Lançado quando a OPENAI_API_KEY não está configurada. */
export class OpenAiNotConfiguredError extends Error {
  constructor() {
    super('OPENAI_API_KEY não configurada');
    this.name = 'OpenAiNotConfiguredError';
  }
}

/** Lançado quando a IA respondeu, mas em formato inesperado/ inválido. */
export class OpenAiResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OpenAiResponseError';
  }
}

/* ------------------------------------------------------------------ */
/* Validação Zod do rascunho de receita devolvido pela IA              */
/* ------------------------------------------------------------------ */

// Categoria é texto livre (ver RecipeCategory em @namulada/shared): aceitamos
// qualquer string. As padrão são apenas sugestões, não uma lista fechada.
const recipeCategorySchema = z.string();

const ingredientSchema = z.object({
  name: z.string(),
  quantity: z.string().optional(),
});

/**
 * Schema do rascunho que a IA deve produzir. Todos os campos são opcionais
 * (a IA preenche o que conseguir inferir) e corresponde a `AiRecipeDraft`.
 * Campos desconhecidos são descartados (strip).
 */
const aiRecipeDraftSchema = z
  .object({
    title: z.string().optional(),
    description: z.string().optional(),
    ingredients: z.array(ingredientSchema).optional(),
    steps: z.array(z.string()).optional(),
    category: recipeCategorySchema.optional(),
    prepTimeMinutes: z.number().int().nonnegative().optional(),
    servings: z.number().int().positive().optional(),
    photoUri: z.string().optional(),
    generatedImageUri: z.string().optional(),
    color: z.string().optional(),
    source: z.enum(['manual', 'audio', 'photo']).optional(),
    author: z.string().optional(),
  })
  .strip() satisfies z.ZodType<AiRecipeDraft>;

/** Instrução de sistema reutilizada para pedir o JSON do rascunho. */
const DRAFT_SYSTEM_PROMPT = [
  'Você é um assistente de culinária que transforma texto livre em uma receita estruturada.',
  'Responda SOMENTE com um objeto JSON válido (sem markdown, sem comentários), no formato:',
  '{',
  '  "title": string,',
  '  "description"?: string,',
  '  "ingredients": [{ "name": string, "quantity"?: string }],',
  '  "steps": [string],',
  '  "category": string,   // texto livre, minúsculas. Sugestões: "doce", "salgado", "bebida", "lanche", "massa", "sobremesa", "salada", "sopa", "café da manhã", "outro"',
  '  "prepTimeMinutes"?: number,',
  '  "servings"?: number,',
  '  "author"?: string     // autor/origem da receita, se houver',
  '}',
  'Use português. Infira a categoria pelo conteúdo (prefira uma das sugestões, mas pode usar outra). Omita campos que não conseguir determinar.',
  'Se o conteúdo indicar o autor/origem da receita, preencha "author"; caso contrário, omita.',
  'NÃO invente quantidades que não estejam no texto; deixe "quantity" ausente se não souber.',
].join('\n');

/**
 * Faz o parse e a validação de uma string que deveria ser o JSON do rascunho.
 * Tolera respostas que venham embrulhadas em ```json ... ``` ou com texto extra.
 */
function parseDraft(raw: string | null | undefined): AiRecipeDraft {
  if (!raw) {
    throw new OpenAiResponseError('A IA não retornou conteúdo.');
  }

  // Remove cercas de código markdown, se houver.
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/, '')
    .trim();

  // Como os endpoints usam response_format json_object, a resposta já é JSON puro:
  // tentamos o parse direto primeiro. Se falhar, caímos na heurística de fatiar
  // do primeiro "{" ao último "}" para descartar eventual texto ao redor.
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start < 0 || end < start) {
      throw new OpenAiResponseError('A IA retornou um JSON inválido.');
    }
    try {
      parsed = JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      throw new OpenAiResponseError('A IA retornou um JSON inválido.');
    }
  }

  const result = aiRecipeDraftSchema.safeParse(parsed);
  if (!result.success) {
    throw new OpenAiResponseError('O rascunho retornado pela IA não passou na validação.');
  }
  return result.data;
}

/**
 * Faz o parse e a validação de uma string que deveria ser o JSON de uma
 * transcrição de áudio: `{ rawText, draft }`. Tolera markdown e texto ao redor.
 */
function parseTranscription(raw: string | null | undefined): TranscribeResult {
  if (!raw) {
    throw new OpenAiResponseError('A IA não retornou conteúdo.');
  }

  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start < 0 || end < start) {
      throw new OpenAiResponseError('A IA retornou um JSON inválido.');
    }
    try {
      parsed = JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      throw new OpenAiResponseError('A IA retornou um JSON inválido.');
    }
  }

  const envelope = z
    .object({
      rawText: z.string().optional(),
      draft: aiRecipeDraftSchema.optional(),
    })
    .safeParse(parsed);

  if (!envelope.success) {
    throw new OpenAiResponseError('A transcrição retornada pela IA não passou na validação.');
  }

  return {
    rawText: envelope.data.rawText ?? '',
    draft: envelope.data.draft ?? {},
  };
}

/* ------------------------------------------------------------------ */
/* Cliente (lazy)                                                      */
/* ------------------------------------------------------------------ */

let client: OpenAI | null = null;

/** Retorna o cliente OpenAI, ou lança se a chave não estiver configurada. */
function getClient(): OpenAI {
  if (!env.OPENAI_API_KEY) {
    throw new OpenAiNotConfiguredError();
  }
  if (!client) {
    client = new OpenAI({
      apiKey: env.OPENAI_API_KEY,
      baseURL: env.OPENAI_BASE_URL,
      // Headers recomendados pelo OpenRouter (usados para ranqueamento/atribuição).
      defaultHeaders: {
        'HTTP-Referer': 'https://namulada.app',
        'X-Title': 'Na Mulada Receitas',
      },
    });
  }
  return client;
}

/** Indica se a integração de IA está configurada (sem expor a chave). */
export function isOpenAiConfigured(): boolean {
  return Boolean(env.OPENAI_API_KEY);
}

/* ------------------------------------------------------------------ */
/* Operações públicas                                                  */
/* ------------------------------------------------------------------ */

/**
 * Deriva o `format` exigido pelo content part `input_audio` do OpenRouter a
 * partir do mimetype e/ou nome do arquivo. Formatos comuns aceitos pelos
 * modelos: wav, mp3, m4a, aac, ogg, flac. Quando o modelo for restritivo,
 * caímos no formato padrão "mp3".
 */
function audioFormatFrom(filename: string, mimetype: string): string {
  const byMime: Record<string, string> = {
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/wave': 'wav',
    'audio/mp4': 'm4a',
    'audio/m4a': 'm4a',
    'audio/x-m4a': 'm4a',
    'audio/aac': 'aac',
    'audio/ogg': 'ogg',
    'audio/webm': 'webm',
    'audio/flac': 'flac',
    'audio/x-flac': 'flac',
  };
  const fromMime = byMime[mimetype.toLowerCase()];
  if (fromMime) return fromMime;

  const ext = filename.toLowerCase().split('.').pop() ?? '';
  const byExt: Record<string, string> = {
    mp3: 'mp3',
    mpeg: 'mp3',
    wav: 'wav',
    m4a: 'm4a',
    mp4: 'm4a',
    aac: 'aac',
    ogg: 'ogg',
    webm: 'webm',
    flac: 'flac',
    caf: 'wav',
  };
  return byExt[ext] ?? 'mp3';
}

/** Instrução de sistema para o modelo de áudio: transcrever + estruturar. */
const AUDIO_SYSTEM_PROMPT = [
  'Você recebe um áudio em que alguém narra/dita uma receita de culinária.',
  'Faça duas coisas:',
  '1) Transcreva fielmente o que foi falado (em português).',
  '2) Estruture o conteúdo numa receita.',
  'Responda SOMENTE com um objeto JSON válido (sem markdown, sem comentários), no formato:',
  '{',
  '  "rawText": string,            // transcrição literal do áudio',
  '  "draft": {                    // receita estruturada',
  '    "title": string,',
  '    "description"?: string,',
  '    "ingredients": [{ "name": string, "quantity"?: string }],',
  '    "steps": [string],',
  '    "category": string,   // texto livre, minúsculas. Sugestões: "doce", "salgado", "bebida", "lanche", "massa", "sobremesa", "salada", "sopa", "café da manhã", "outro"',
  '    "prepTimeMinutes"?: number,',
  '    "servings"?: number',
  '  }',
  '}',
  'Use português. Infira a categoria pelo conteúdo. Omita campos do draft que não conseguir determinar.',
  'NÃO invente quantidades que não foram ditas; deixe "quantity" ausente se não souber.',
].join('\n');

/**
 * Transcreve um áudio e já o estrutura em receita, numa única chamada de
 * chat/completions com modelo multimodal (o áudio vai como content part
 * `input_audio`). Retorna `{ rawText, draft }`.
 * @param buffer Conteúdo binário do áudio.
 * @param filename Nome do arquivo (usado para inferir o formato).
 * @param mimetype MIME type do áudio (ex.: "audio/mpeg").
 */
export async function transcribeAudio(
  buffer: Buffer,
  filename: string,
  mimetype: string,
): Promise<TranscribeResult> {
  const openai = getClient();
  const format = audioFormatFrom(filename, mimetype);
  const base64 = buffer.toString('base64');

  // O SDK `openai` ainda não tipa o content part `input_audio`; usamos cast
  // controlado para enviar exatamente o formato esperado pelo OpenRouter.
  const audioPart = {
    type: 'input_audio',
    input_audio: { data: base64, format },
  } as unknown as OpenAI.Chat.Completions.ChatCompletionContentPart;

  const completion = await openai.chat.completions.create({
    model: MODELS.audio,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: AUDIO_SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Transcreva e estruture a receita deste áudio.' },
          audioPart,
        ],
      },
    ],
  });

  return parseTranscription(completion.choices[0]?.message?.content);
}

/**
 * Estrutura um texto livre em um rascunho de receita validado por Zod.
 * @param text Texto a ser estruturado.
 * @param userInstruction Instrução opcional para o turno do usuário (default:
 *   "Transforme este texto em uma receita estruturada"). Útil para adaptar o
 *   pedido por origem do texto (ex.: extração de uma página web).
 */
export async function recipeDraftFromText(
  text: string,
  userInstruction = 'Transforme este texto em uma receita estruturada',
): Promise<AiRecipeDraft> {
  const openai = getClient();
  const completion = await openai.chat.completions.create({
    model: MODELS.vision,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: DRAFT_SYSTEM_PROMPT },
      { role: 'user', content: `${userInstruction}:\n\n${text}` },
    ],
  });
  return parseDraft(completion.choices[0]?.message?.content);
}

/**
 * Faz OCR + estruturação de uma foto de receita em um rascunho validado.
 * @param imageBuffer Conteúdo binário da imagem.
 * @param mimetype MIME type da imagem (ex.: "image/jpeg").
 */
export async function recipeDraftFromImage(
  imageBuffer: Buffer,
  mimetype: string,
): Promise<AiRecipeDraft> {
  const openai = getClient();
  const dataUrl = `data:${mimetype};base64,${imageBuffer.toString('base64')}`;
  const completion = await openai.chat.completions.create({
    model: MODELS.vision,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: DRAFT_SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'Leia o texto desta imagem de receita e transforme-o numa receita estruturada.',
          },
          { type: 'image_url', image_url: { url: dataUrl } },
        ],
      },
    ],
  });
  return parseDraft(completion.choices[0]?.message?.content);
}

/**
 * Gera uma imagem para a receita via chat/completions (saída multimodal) e
 * retorna a imagem em base64 (sem prefixo data URI). O OpenRouter devolve a
 * imagem em `choices[0].message.images[0].image_url.url` no formato
 * `data:image/...;base64,XXXX`.
 * @param prompt Descrição do que gerar.
 */
export async function generateRecipeImage(prompt: string): Promise<string> {
  const openai = getClient();

  // `modalities` e `message.images` não são tipados pelo SDK -> cast controlado.
  const completion = (await openai.chat.completions.create({
    model: MODELS.image,
    modalities: ['image', 'text'],
    messages: [{ role: 'user', content: prompt }],
  } as unknown as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming)) as unknown as {
    choices?: Array<{
      message?: {
        images?: Array<{ image_url?: { url?: string } }>;
      };
    }>;
  };

  const url = completion.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (!url) {
    throw new OpenAiResponseError('A IA não retornou a imagem gerada.');
  }

  // Aceita tanto data URL ("data:image/png;base64,XXXX") quanto base64 puro.
  const base64 = url.includes(',') ? url.slice(url.indexOf(',') + 1) : url;
  if (!base64) {
    throw new OpenAiResponseError('A IA não retornou a imagem gerada.');
  }
  return base64;
}
