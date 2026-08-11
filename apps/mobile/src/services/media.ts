/**
 * Utilitários de mídia local: gravação de áudio (expo-audio), seleção/câmera de
 * imagem (expo-image-picker) e gravação de imagem base64 em arquivo
 * (expo-file-system) para uso como `generatedImageUri`/`photoUri`.
 */
import { useCallback, useMemo, useRef } from 'react';
import { Platform } from 'react-native';
import {
  useAudioRecorder as useExpoAudioRecorder,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type AudioMode,
} from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
// expo-file-system mudou para a nova API File/Directory no SDK 54; a API
// clássica (writeAsStringAsync, etc.) permanece disponível em '/legacy'.
import * as FileSystem from 'expo-file-system/legacy';
import { generateId } from '@/lib/id';

/* ------------------------------------------------------------------ */
/* Áudio (ditado)                                                      */
/* ------------------------------------------------------------------ */

// Modo de áudio para gravar (iOS exige allowsRecording + playback em silêncio).
const RECORDING_MODE: Partial<AudioMode> = {
  allowsRecording: true,
  playsInSilentMode: true,
};
// Modo de áudio ao parar/cancelar (libera o microfone).
const PLAYBACK_MODE: Partial<AudioMode> = {
  allowsRecording: false,
};

/**
 * Áudio gravado, pronto para upload multipart. Levamos o MIME explícito derivado
 * do preset de gravação (HIGH_QUALITY → .m4a) para NÃO depender de adivinhar pela
 * extensão da URI (que no expo-audio pode vir sem extensão ou com sufixo extra),
 * garantindo que o `Content-Type` bata com a allowlist da API (audio/m4a).
 */
export interface RecordedAudio {
  /** URI `file://` do arquivo gravado. */
  uri: string;
  /** MIME type para o multipart (sempre alinhado ao preset de gravação). */
  mimeType: string;
  /** Nome de arquivo sugerido (com extensão correta). */
  name: string;
}

/**
 * Interface pública do gravador de áudio, igual à antiga classe `AudioRecorder`
 * (start/stop/cancel). No SDK 54 o expo-av foi removido; usamos o hook
 * `useAudioRecorder` do expo-audio, que gerencia o ciclo de vida da instância
 * nativa automaticamente.
 */
export interface AudioRecorderControls {
  /** Solicita permissão e inicia a gravação. Lança se a permissão for negada. */
  start: () => Promise<void>;
  /** Para a gravação e devolve o arquivo gravado (URI + MIME + nome). */
  stop: () => Promise<RecordedAudio>;
  /** Cancela a gravação sem retornar o arquivo (best-effort). */
  cancel: () => Promise<void>;
}

// Preset usado na gravação. Mantemos a extensão/MIME alinhados a ele.
const RECORDING_PRESET = RecordingPresets.HIGH_QUALITY;
// HIGH_QUALITY grava em contêiner MPEG-4 (.m4a) em iOS e Android — MIME aceito
// pela allowlist da API (`audio/m4a`).
const AUDIO_MIME = 'audio/m4a';
const AUDIO_EXT = 'm4a';

/**
 * Hook que expõe os controles de gravação de áudio. Substitui a antiga classe
 * `AudioRecorder` (expo-av), mantendo o mesmo comportamento: gravar, parar e
 * devolver o `fileUri`, e cancelar (com restauração do audio mode).
 */
export function useAudioRecorder(): AudioRecorderControls {
  const recorder = useExpoAudioRecorder(RECORDING_PRESET);
  // Guarda se há uma gravação em andamento iniciada por nós.
  const recordingRef = useRef(false);

  const start = useCallback(async () => {
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      throw new Error('Permissão de microfone negada. Habilite nas configurações para ditar.');
    }
    await setAudioModeAsync(RECORDING_MODE);
    await recorder.prepareToRecordAsync();
    recorder.record();
    recordingRef.current = true;
  }, [recorder]);

  const stop = useCallback(async (): Promise<RecordedAudio> => {
    if (!recordingRef.current) throw new Error('Nenhuma gravação em andamento.');
    await recorder.stop();
    recordingRef.current = false;
    await setAudioModeAsync(PLAYBACK_MODE);

    const uri = recorder.uri;
    if (!uri) throw new Error('Falha ao obter o áudio gravado.');

    // Verifica que o arquivo existe e NÃO está vazio antes de enviar — assim, em
    // vez de a API responder 400 ("Arquivo de áudio vazio") de forma opaca,
    // damos uma mensagem clara (ex.: gravação muito curta / sem permissão real).
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) {
      throw new Error('O arquivo de áudio não foi encontrado. Tente gravar novamente.');
    }
    if (info.size === 0) {
      throw new Error('A gravação ficou vazia. Fale por alguns segundos antes de parar.');
    }

    return { uri, mimeType: AUDIO_MIME, name: `ditado-${generateId()}.${AUDIO_EXT}` };
  }, [recorder]);

  const cancel = useCallback(async () => {
    if (!recordingRef.current) return;
    recordingRef.current = false;
    try {
      await recorder.stop();
    } catch {
      // ignorar — já parado/descarregado
    }
    // Restaura o audio mode como em stop(), para não deixar o app preso em
    // modo de gravação após cancelar.
    try {
      await setAudioModeAsync(PLAYBACK_MODE);
    } catch {
      // ignorar — best-effort
    }
  }, [recorder]);

  // Objeto estável (identidade preservada) para uso seguro em dependências de
  // efeitos no consumidor (ex.: cleanup no desmonte).
  return useMemo(() => ({ start, stop, cancel }), [start, stop, cancel]);
}

/* ------------------------------------------------------------------ */
/* Imagem (foto pronta / print para OCR)                               */
/* ------------------------------------------------------------------ */

/** Abre a galeria e devolve o URI escolhido, ou `null` se cancelado. */
export async function pickImageFromLibrary(): Promise<string | null> {
  // No web o seletor de arquivo só abre se for chamado SINCRONAMENTE dentro do
  // gesto de clique. O `await requestMediaLibraryPermissionsAsync()` quebraria
  // essa cadeia e o navegador bloquearia o diálogo — e lá a permissão é
  // desnecessária. Por isso, na web, abrimos o seletor direto.
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      throw new Error('Permissão da galeria negada. Habilite nas configurações.');
    }
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.8,
  });
  if (result.canceled || result.assets.length === 0) return null;
  return result.assets[0].uri;
}

/** Abre a câmera e devolve o URI capturado, ou `null` se cancelado. */
export async function takePhoto(): Promise<string | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    throw new Error('Permissão da câmera negada. Habilite nas configurações.');
  }
  const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
  if (result.canceled || result.assets.length === 0) return null;
  return result.assets[0].uri;
}

/* ------------------------------------------------------------------ */
/* Salvar base64 em arquivo                                            */
/* ------------------------------------------------------------------ */

/**
 * Grava uma imagem base64 (sem prefixo data URI) em arquivo no diretório do app
 * e devolve o URI `file://`. Usado para a imagem gerada por IA.
 *
 * Robustez (bug "imagem gerada não anexa"): aceita base64 com ou sem prefixo
 * `data:` e valida que o arquivo foi escrito com tamanho > 0 antes de devolver,
 * para o detalhe não persistir um URI que aponta para arquivo vazio/ausente.
 */
export async function saveBase64Image(base64: string): Promise<string> {
  const documentDirectory = FileSystem.documentDirectory;
  if (!documentDirectory) {
    throw new Error('Diretório de armazenamento indisponível para salvar a imagem.');
  }
  // Remove eventual prefixo data URI ("data:image/png;base64,").
  const clean = base64.includes(',') ? base64.slice(base64.indexOf(',') + 1) : base64;
  if (clean.trim().length === 0) {
    throw new Error('A imagem gerada veio vazia.');
  }

  const dir = `${documentDirectory}generated/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {
    // diretório já existe — ok
  });
  const path = `${dir}${generateId()}.png`;
  await FileSystem.writeAsStringAsync(path, clean, {
    encoding: FileSystem.EncodingType.Base64,
  });

  // Confirma que o arquivo foi gravado (não-vazio) antes de devolver o URI.
  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists || info.size === 0) {
    throw new Error('Não foi possível salvar a imagem gerada no dispositivo.');
  }
  return path;
}
