import type { FastifyInstance, FastifyReply } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { z } from 'zod';
import type {
  AiRecipeDraft,
  GenerateImageResult,
  ImportUrlResult,
  TranscribeResult,
} from '@namulada/shared';
import { env } from '../config/env.js';
import {
  OpenAiNotConfiguredError,
  OpenAiResponseError,
  generateRecipeImage,
  recipeDraftFromImage,
  recipeDraftFromText,
  transcribeAudio,
} from '../services/openai.js';
import {
  FetchUrlError,
  RAW_TEXT_PREVIEW,
  UnsafeUrlError,
  assertSafeUrl,
  extractReadableText,
  fetchHtml,
} from '../utils/url-import.js';

/** MIME types de áudio aceitos em /ai/transcribe-audio (allowlist). */
const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/m4a',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/x-caf',
  'audio/aac',
  // Gravação via navegador (MediaRecorder): Chrome/Android/Firefox -> webm; Firefox -> ogg.
  'audio/webm',
  'audio/ogg',
]);

/** Detecta o erro de arquivo grande demais do @fastify/multipart. */
function isFileTooLargeError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'FST_REQ_FILE_TOO_LARGE'
  );
}

/**
 * Rotas de IA (prefixo /ai).
 * A API não tem banco: estes endpoints só processam o input com a OpenAI e
 * devolvem o resultado para o app salvar localmente.
 *
 * Tratamento de erros centralizado em `handleAiError`:
 * - chave ausente            -> 503
 * - resposta inválida da IA  -> 502
 * - qualquer outra falha     -> 502 (sem vazar detalhes/segredos)
 */

/** Converte erros do service em respostas HTTP claras, sem expor segredos. */
function handleAiError(reply: FastifyReply, error: unknown): FastifyReply {
  if (isFileTooLargeError(error)) {
    return reply.code(413).send({ message: 'Arquivo grande demais (limite de 10MB)' });
  }
  if (error instanceof OpenAiNotConfiguredError) {
    return reply.code(503).send({ message: 'OPENAI_API_KEY não configurada' });
  }
  if (error instanceof OpenAiResponseError) {
    return reply.code(502).send({ message: error.message });
  }
  reply.log.error({ err: error }, 'Falha ao chamar a OpenAI');
  return reply.code(502).send({ message: 'Falha ao processar a requisição de IA' });
}

/** Schema do corpo de /ai/import-url. */
const importUrlBodySchema = z.object({
  url: z.string().url('url deve ser uma URL http(s) válida'),
});

/** Schema do corpo de /ai/generate-image. */
const generateImageBodySchema = z.object({
  title: z.string().min(1, 'title é obrigatório'),
  description: z.string().optional(),
  ingredientsHint: z.string().optional(),
});

/** Monta um prompt de imagem a partir dos campos informados. */
function buildImagePrompt(input: z.infer<typeof generateImageBodySchema>): string {
  const parts = [
    `Fotografia de comida apetitosa e profissional do prato: "${input.title}".`,
  ];
  if (input.description) parts.push(`Detalhes: ${input.description}.`);
  if (input.ingredientsHint) parts.push(`Ingredientes principais: ${input.ingredientsHint}.`);
  parts.push('Iluminação natural, fundo limpo, alta qualidade, estilo de revista de culinária.');
  return parts.join(' ');
}

export async function aiRoutes(app: FastifyInstance) {
  // Rate limit generoso, escopado a este plugin (rotas /ai): protege contra
  // abuso e limita o custo da OpenAI sem atrapalhar o uso pessoal.
  await app.register(rateLimit, {
    max: 30,
    timeWindow: '1 minute',
  });

  // Guard opcional de token compartilhado. Se API_TOKEN estiver definido,
  // exige "Authorization: Bearer <API_TOKEN>"; caso contrário, não exige nada.
  if (env.API_TOKEN) {
    const expected = `Bearer ${env.API_TOKEN}`;
    app.addHook('onRequest', async (request, reply) => {
      if (request.headers.authorization !== expected) {
        return reply.code(401).send({ message: 'Não autorizado' });
      }
    });
  }

  /**
   * POST /ai/transcribe-audio
   * Multipart com um arquivo de áudio no campo do formulário.
   * -> TranscribeResult { rawText, draft }
   */
  app.post('/transcribe-audio', async (request, reply) => {
    try {
      const file = await request.file();
      if (!file) {
        return reply.code(400).send({ message: 'Arquivo de áudio ausente' });
      }
      if (!ALLOWED_AUDIO_MIME_TYPES.has(file.mimetype)) {
        return reply.code(415).send({ message: 'Formato de áudio não suportado' });
      }
      const buffer = await file.toBuffer();
      if (buffer.length === 0) {
        return reply.code(400).send({ message: 'Arquivo de áudio vazio' });
      }

      const result: TranscribeResult = await transcribeAudio(
        buffer,
        file.filename || 'audio.m4a',
        file.mimetype,
      );
      return reply.send(result);
    } catch (error) {
      return handleAiError(reply, error);
    }
  });

  /**
   * POST /ai/transcribe-image
   * Multipart com um arquivo de imagem no campo do formulário.
   * Faz OCR + estruturação. -> TranscribeResult { rawText, draft }
   */
  app.post('/transcribe-image', async (request, reply) => {
    try {
      const file = await request.file();
      if (!file) {
        return reply.code(400).send({ message: 'Arquivo de imagem ausente' });
      }
      if (!file.mimetype.startsWith('image/')) {
        return reply.code(400).send({ message: 'O arquivo enviado não é uma imagem' });
      }
      const buffer = await file.toBuffer();
      if (buffer.length === 0) {
        return reply.code(400).send({ message: 'Arquivo de imagem vazio' });
      }

      const draft: AiRecipeDraft = await recipeDraftFromImage(buffer, file.mimetype);
      // O OCR fica embutido no draft; expomos um resumo como rawText.
      const rawText = draft.title ?? '';

      const result: TranscribeResult = { rawText, draft };
      return reply.send(result);
    } catch (error) {
      return handleAiError(reply, error);
    }
  });

  /**
   * POST /ai/generate-image
   * JSON { title, description?, ingredientsHint? }
   * -> GenerateImageResult { imageBase64 }
   */
  app.post('/generate-image', async (request, reply) => {
    const parsed = generateImageBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: 'Corpo inválido',
        issues: parsed.error.flatten().fieldErrors,
      });
    }

    try {
      const imageBase64 = await generateRecipeImage(buildImagePrompt(parsed.data));
      const result: GenerateImageResult = { imageBase64 };
      return reply.send(result);
    } catch (error) {
      return handleAiError(reply, error);
    }
  });

  /**
   * POST /ai/import-url
   * JSON { url } -> ImportUrlResult { rawText, draft, sourceUrl }
   *
   * Busca o HTML da página (com proteção SSRF, timeout e limite de tamanho),
   * extrai o texto legível e pede à IA para estruturar a receita.
   * Erros: 400 (url inválida/bloqueada), 503 (sem OPENAI_API_KEY),
   * 502 (falha de fetch/rede/timeout/IA).
   */
  app.post('/import-url', async (request, reply) => {
    const parsed = importUrlBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: 'Corpo inválido',
        issues: parsed.error.flatten().fieldErrors,
      });
    }

    // 1) Valida + proteção SSRF (bloqueio de localhost/redes privadas/internas).
    let safeUrl: string;
    try {
      safeUrl = assertSafeUrl(parsed.data.url);
    } catch (error) {
      if (error instanceof UnsafeUrlError) {
        return reply.code(400).send({ message: error.message });
      }
      return handleAiError(reply, error);
    }

    try {
      // 2) Busca o HTML e extrai texto legível.
      const html = await fetchHtml(safeUrl);
      const text = extractReadableText(html);
      if (text.length === 0) {
        return reply
          .code(502)
          .send({ message: 'Não foi possível extrair texto legível da página' });
      }

      // 3) Estrutura o texto em receita via IA (modelo de visão/texto).
      const draft: AiRecipeDraft = await recipeDraftFromText(
        text,
        'Extraia a receita desta página (título, ingredientes, modo de preparo, autor se houver)',
      );

      const result: ImportUrlResult = {
        rawText: text.slice(0, RAW_TEXT_PREVIEW),
        draft,
        sourceUrl: safeUrl,
      };
      return reply.send(result);
    } catch (error) {
      if (error instanceof FetchUrlError) {
        return reply.code(502).send({ message: error.message });
      }
      return handleAiError(reply, error);
    }
  });
}
