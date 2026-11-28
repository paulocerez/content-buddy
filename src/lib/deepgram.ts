import { env } from '../env.js';
import { errMsg, logger } from '../logger.js';
import type { TranscriptWord } from '../db/schema/media.js';

const LISTEN_URL = 'https://api.deepgram.com/v1/listen';

export interface Transcript {
  text: string;
  words: TranscriptWord[];
  language?: string;
}

interface DeepgramResponse {
  results?: {
    channels?: Array<{
      detected_language?: string;
      alternatives?: Array<{
        transcript?: string;
        words?: Array<{ word: string; start: number; end: number; punctuated_word?: string }>;
      }>;
    }>;
  };
}

/**
 * Deepgram nova-3 pre-recorded transcription (from vetpal transcribeVoiceMemo),
 * with word timestamps so the video pipeline can cut and caption precisely.
 * Returns null when Deepgram isn't configured or the request fails.
 */
export async function transcribe(
  body: Buffer | Uint8Array,
  mimeType: string,
): Promise<Transcript | null> {
  if (!env.DEEPGRAM_API_KEY) return null;
  try {
    const params = new URLSearchParams({
      model: 'nova-3',
      smart_format: 'true',
      punctuate: 'true',
      detect_language: 'true',
      filler_words: 'true',
    });
    const res = await fetch(`${LISTEN_URL}?${params}`, {
      method: 'POST',
      headers: { Authorization: `Token ${env.DEEPGRAM_API_KEY}`, 'Content-Type': mimeType },
      body: new Uint8Array(body),
    });
    if (!res.ok) {
      logger.warn(
        { status: res.status, body: await res.text() },
        '[deepgram] transcription failed',
      );
      return null;
    }
    const data = (await res.json()) as DeepgramResponse;
    const channel = data.results?.channels?.[0];
    const alt = channel?.alternatives?.[0];
    return {
      text: alt?.transcript ?? '',
      language: channel?.detected_language,
      words: (alt?.words ?? []).map((w) => ({
        word: w.word,
        start: w.start,
        end: w.end,
        punctuated: w.punctuated_word,
      })),
    };
  } catch (error) {
    logger.warn({ err: errMsg(error) }, '[deepgram] transcription error');
    return null;
  }
}
