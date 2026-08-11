/**
 * Utilitários de mídia para WEB (PWA) — espelha a interface pública de
 * `media.ts`, degradando com elegância no navegador (especialmente o Safari
 * do iPhone), sem nunca quebrar a tela.
 *
 * Carregado automaticamente pelo Metro no alvo web (split `.web.ts`), evitando
 * que módulos nativos (expo-audio, expo-file-system) sejam avaliados no bundle.
 *
 * Diferenças em relação ao nativo:
 *  - saveBase64Image: NÃO grava arquivo; devolve uma data URI usável direto
 *    como `source` da <Image> (a imagem gerada por IA precisa aparecer).
 *  - seleção/câmera de imagem: usa expo-image-picker (funciona no web via
 *    <input type="file">), sem pedir permissões nativas.
 *  - gravação de áudio: usa MediaRecorder se disponível; caso contrário lança
 *    um erro amigável e tratável (comum no PWA do iOS).
 */
import { useCallback, useMemo, useRef } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { generateId } from '@/lib/id';

/* ------------------------------------------------------------------ */
/* Áudio (ditado) — via MediaRecorder, com degradação amigável         */
/* ------------------------------------------------------------------ */

/** Mesma forma do nativo (`RecordedAudio`). No web, `uri` é uma blob: URL. */
export interface RecordedAudio {
  uri: string;
  mimeType: string;
  name: string;
}

/** Mesma interface pública do gravador nativo. */
export interface AudioRecorderControls {
  start: () => Promise<void>;
  stop: () => Promise<RecordedAudio>;
  cancel: () => Promise<void>;
}

/**
 * MIME preferido/fallback. `audio/mp4` é o mais compatível com a API (e o que o
 * Safari/iOS gera). Chrome/Firefox costumam cair em webm/ogg na detecção.
 */
const PREFERRED_AUDIO_MIME = 'audio/mp4';

/** Verifica suporte a MediaRecorder + getUserMedia neste navegador. */
function audioSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function' &&
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder === 'function'
  );
}

/**
 * Hook de gravação de áudio no web. Mantém o mesmo contrato do nativo
 * (start/stop/cancel). Se o navegador não suportar gravação (comum no PWA do
 * iOS), `start` lança um erro amigável — a tela já trata e mostra ao usuário.
 */
export function useAudioRecorder(): AudioRecorderControls {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const mimeRef = useRef<string>(PREFERRED_AUDIO_MIME);

  const cleanupStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(async () => {
    if (!audioSupported()) {
      throw new Error(
        'Gravação de áudio não disponível neste navegador. Use o app no celular ou digite a receita.',
      );
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      throw new Error(
        'Não foi possível acessar o microfone. Permita o acesso ou digite a receita.',
      );
    }
    streamRef.current = stream;

    // Escolhe um MIME suportado (Safari/Chrome divergem). Preferimos `audio/mp4`
    // (gerado pelo Safari/iOS e o formato mais compatível com a API), antes de
    // webm/ogg (Chrome/Firefox).
    const candidates = ['audio/mp4', 'audio/webm', 'audio/ogg'];
    const mime =
      candidates.find((c) => window.MediaRecorder.isTypeSupported?.(c)) ?? PREFERRED_AUDIO_MIME;
    mimeRef.current = mime;

    const recorder = new MediaRecorder(stream, { mimeType: mime });
    chunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.start();
    recorderRef.current = recorder;
  }, []);

  const stop = useCallback(async (): Promise<RecordedAudio> => {
    const recorder = recorderRef.current;
    if (!recorder) throw new Error('Nenhuma gravação em andamento.');

    const blob: Blob = await new Promise((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunksRef.current, { type: mimeRef.current }));
      };
      recorder.stop();
    });

    recorderRef.current = null;
    cleanupStream();

    if (blob.size === 0) {
      throw new Error('A gravação ficou vazia. Fale por alguns segundos antes de parar.');
    }

    const ext = mimeRef.current.includes('mp4') ? 'mp4' : mimeRef.current.includes('ogg') ? 'ogg' : 'webm';
    const uri = URL.createObjectURL(blob);
    return { uri, mimeType: mimeRef.current, name: `ditado-${generateId()}.${ext}` };
  }, [cleanupStream]);

  const cancel = useCallback(async () => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // já parado — ok
      }
    }
    cleanupStream();
  }, [cleanupStream]);

  return useMemo(() => ({ start, stop, cancel }), [start, stop, cancel]);
}

/* ------------------------------------------------------------------ */
/* Imagem (foto pronta / print para OCR)                               */
/* ------------------------------------------------------------------ */

/**
 * Abre o seletor de arquivos (expo-image-picker funciona no web via input) e
 * devolve o URI escolhido, ou `null` se cancelado. Sem permissões nativas no
 * web — o navegador gerencia o acesso ao arquivo.
 */
export async function pickImageFromLibrary(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.8,
  });
  if (result.canceled || result.assets.length === 0) return null;
  return result.assets[0].uri;
}

/**
 * No web, "câmera" recai no mesmo seletor de arquivos (o navegador pode oferecer
 * a câmera ao abrir o input em dispositivos móveis). Mantém a assinatura nativa.
 */
export async function takePhoto(): Promise<string | null> {
  const result = await ImagePicker.launchCameraAsync({ quality: 0.8 }).catch(() =>
    ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 }),
  );
  if (result.canceled || result.assets.length === 0) return null;
  return result.assets[0].uri;
}

/* ------------------------------------------------------------------ */
/* Salvar base64 em "arquivo" (web: data URI)                          */
/* ------------------------------------------------------------------ */

/**
 * No web não há sistema de arquivos: devolvemos uma data URI utilizável direto
 * como `source` da <Image>. Aceita base64 com ou sem prefixo `data:` e valida
 * que não veio vazia (paridade de robustez com o nativo).
 */
export async function saveBase64Image(base64: string): Promise<string> {
  // Se já vier com prefixo data URI, usa como está.
  if (base64.startsWith('data:')) {
    const afterComma = base64.slice(base64.indexOf(',') + 1);
    if (afterComma.trim().length === 0) throw new Error('A imagem gerada veio vazia.');
    return base64;
  }
  const clean = base64.includes(',') ? base64.slice(base64.indexOf(',') + 1) : base64;
  if (clean.trim().length === 0) {
    throw new Error('A imagem gerada veio vazia.');
  }
  return `data:image/png;base64,${clean}`;
}
