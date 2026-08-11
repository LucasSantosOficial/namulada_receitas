// Reforço: garante que o .env seja carregado mesmo que este módulo seja
// importado por outra cadeia que não passe primeiro pelo server.ts.
import './load-env.js';
import { z } from 'zod';

/**
 * Validação das variáveis de ambiente na inicialização.
 * Se algo essencial faltar, a API falha cedo com erro claro.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  // Porta HTTP. Hosts de nuvem (Render/Railway/Fly) injetam a porta via `PORT`;
  // por isso preferimos `PORT` quando presente e caímos em `API_PORT` no local.
  // O `port` derivado abaixo é o valor de fato usado pelo servidor.
  PORT: z.coerce.number().optional(),
  API_PORT: z.coerce.number().default(3333),
  API_HOST: z.string().default('0.0.0.0'),
  // Chave da OpenAI/OpenRouter. Opcional: se ausente, a API sobe normalmente,
  // mas os endpoints de IA respondem 503. NUNCA logar/expor este valor.
  OPENAI_API_KEY: z.string().min(1).optional(),
  // URL base do provedor compatível com a OpenAI. Padrão: API oficial da OpenAI.
  // Para o OpenRouter use https://openrouter.ai/api/v1.
  OPENAI_BASE_URL: z.string().url().default('https://api.openai.com/v1'),
  // Modelo de visão+texto: OCR de foto e estruturação texto -> receita.
  AI_VISION_MODEL: z.string().min(1).default('openai/gpt-4o'),
  // Modelo de áudio (multimodal): ditado por áudio -> transcrição + receita.
  AI_AUDIO_MODEL: z.string().min(1).default('google/gemini-2.5-flash'),
  // Modelo de geração de imagem (saída multimodal image+text).
  AI_IMAGE_MODEL: z.string().min(1).default('google/gemini-2.5-flash-image'),
  // Allowlist de origens do CORS, separadas por vírgula (ex.: "https://app.com,https://x.com").
  // Opcional: se ausente, em desenvolvimento libera todas as origens; em produção é obrigatória.
  CORS_ORIGIN: z.string().min(1).optional(),
  // Token compartilhado opcional para proteger as rotas /ai. Se definido, exige
  // o header "Authorization: Bearer <API_TOKEN>". NUNCA logar/expor este valor.
  API_TOKEN: z.string().min(1).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Variáveis de ambiente inválidas:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

// Porta efetiva: o host de nuvem manda em `PORT`; localmente usamos `API_PORT`.
export const env = {
  ...parsed.data,
  port: parsed.data.PORT ?? parsed.data.API_PORT,
};
