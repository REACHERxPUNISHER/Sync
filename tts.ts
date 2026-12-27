import { useCallback, useEffect, useRef, useState } from 'react';
import type { AgeGroupId } from '../../shared/types.ts';

export type TtsFailureCode =
  | 'not_configured'
  | 'quota_exceeded'
  | 'auth_failed'
  | 'voice_not_found'
  | 'network_error'
  | 'invalid_request'
  | 'autoplay_blocked'
  | 'playback_error';

export type TtsPlaybackSource = 'elevenlabs' | 'browser' | null;

export interface VoicePreset {
  id: string;
  name: string;
  note: string;
  audience?: AgeGroupId;
  isServerDefault?: boolean;
}

export const FALLBACK_DEFAULT_VOICE_ID = '8AePZ99p9Tvj3x5NxgSg';

export const AGE_RECOMMENDED_VOICE_IDS: Record<AgeGroupId, string> = {
  kids: 'cgSgspJ2msm6clMCkdW9',
  youth: 'TX3LPaxmHKxFdv7VOQHJ',
  adults: 'JBFqnCBsd6RMkjVDRZzb',
};

export function buildVoicePresets(
  serverVoiceId: string,
  voiceIdConfigured: boolean
): VoicePreset[] {
  const defaultId = serverVoiceId || FALLBACK_DEFAULT_VOICE_ID;
  const presets: VoicePreset[] = [
    {
      id: defaultId,
      name: 'Server Default',
      note: voiceIdConfigured ? 'ELEVENLABS_VOICE_ID secret' : 'Built-in Sync voice',
      isServerDefault: true,
    },
    {
      id: 'TX3LPaxmHKxFdv7VOQHJ',
      name: 'Liam',
      note: 'Youth (13–22) · Energetic',
      audience: 'youth',
    },
    {
      id: 'cgSgspJ2msm6clMCkdW9',
      name: 'Jessica',
      note: 'Kids (5–12) · Warm & bright',
      audience: 'kids',
    },
    {
      id: 'JBFqnCBsd6RMkjVDRZzb',
      name: 'George',
      note: 'Adults · Warm & clear guide',
      audience: 'adults',
    },
    {
      id: 'EXAVITQu4vr4xnSDxMaL',
      name: 'Sarah',
      note: 'Adults · Calm & friendly',
      audience: 'adults',
    },
    {
      id: 'N2lVS1w4EtoT3dr4eOWO',
      name: 'Callum',
      note: 'Youth (13–22) · Crisp routes',
      audience: 'youth',
    },
    {
      id: 'Xb7hH8MSUJpSbSDYk0k2',
      name: 'Alice',
      note: 'Articulate narrator',
      audience: 'adults',
    },
  ];

  // Avoid duplicate card if server secret matches one of the built-in presets.
  const seen = new Set<string>();
  return presets.filter((preset) => {
    if (seen.has(preset.id)) return false;
    seen.add(preset.id);
    return true;
  });
}

export const VOICE_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

const VOICE_ID_KEY = 'mascon_tts_voice_id_v1';
const AUTO_SPEAK_KEY = 'mascon_tts_auto_speak_v1';
const BROWSER_FALLBACK_KEY = 'mascon_tts_browser_fallback_v1';
const AUTO_MATCH_AGE_KEY = 'mascon_tts_auto_match_age_v1';

export function loadSavedVoiceId(fallback = FALLBACK_DEFAULT_VOICE_ID): string {
  try {
    const val = window.localStorage.getItem(VOICE_ID_KEY)?.trim();
    if (val && VOICE_ID_REGEX.test(val)) return val;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function saveVoiceId(voiceId: string): void {
  try {
    window.localStorage.setItem(VOICE_ID_KEY, voiceId.trim());
  } catch {
    // ignore
  }
}

export function clearSavedVoiceId(): void {
  try {
    window.localStorage.removeItem(VOICE_ID_KEY);
  } catch {
    // ignore
  }
}

export function loadSavedAutoSpeak(): boolean {
  try {
    return window.localStorage.getItem(AUTO_SPEAK_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveAutoSpeak(enabled: boolean): void {
  try {
    window.localStorage.setItem(AUTO_SPEAK_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore
  }
}

export function loadSavedBrowserFallback(): boolean {
  try {
    const val = window.localStorage.getItem(BROWSER_FALLBACK_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function saveBrowserFallback(enabled: boolean): void {
  try {
    window.localStorage.setItem(BROWSER_FALLBACK_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore
  }
}

export function loadSavedAutoMatchAge(): boolean {
  try {
    return window.localStorage.getItem(AUTO_MATCH_AGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveAutoMatchAge(enabled: boolean): void {
  try {
    window.localStorage.setItem(AUTO_MATCH_AGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore
  }
}

export interface SpeakOptions {
  voiceId?: string;
  ageGroup?: AgeGroupId;
  skipFallback?: boolean;
}

export interface VoicePlayerController {
  speakingId: string | null;
  loadingId: string | null;
  lastTargetId: string | null;
  error: string | null;
  statusNotice: string | null;
  lastFailureCode: TtsFailureCode | null;
  playbackSource: TtsPlaybackSource;
  statusLoading: boolean;
  configured: boolean;
  voiceIdConfigured: boolean;
  serverVoiceId: string;
  voiceId: string;
  autoSpeak: boolean;
  browserFallback: boolean;
  autoMatchAgeVoice: boolean;
  setVoiceId: (id: string) => void;
  resetToServerDefault: () => void;
  setAutoSpeak: (enabled: boolean) => void;
  setBrowserFallback: (enabled: boolean) => void;
  setAutoMatchAgeVoice: (enabled: boolean) => void;
  speak: (
    id: string,
    text: string,
    override?: string | SpeakOptions
  ) => Promise<void>;
  stop: () => void;
  clearError: () => void;
}

export interface UseVoicePlayerOptions {
  onPlaybackStarted?: () => void;
}

function getSpeechSynthesisSafe(): SpeechSynthesis | null {
  if (typeof window === 'undefined') return null;
  try {
    return 'speechSynthesis' in window && window.speechSynthesis
      ? window.speechSynthesis
      : null;
  } catch {
    return null;
  }
}

function buildFallbackNotice(code: TtsFailureCode, usingBrowserVoice: boolean): string {
  const tail = usingBrowserVoice
    ? ' Using your device voice instead.'
    : ' Text directions remain ready below.';
  switch (code) {
    case 'not_configured':
      return `ELEVENLABS_API_KEY is not set in Settings > Secrets.${tail}`;
    case 'quota_exceeded':
      return `ElevenLabs voice quota reached.${tail}`;
    case 'auth_failed':
      return `ElevenLabs rejected the server API key.${tail}`;
    case 'voice_not_found':
      return `That Voice ID was not found on ElevenLabs.${tail}`;
    case 'network_error':
      return `Connection to ElevenLabs interrupted.${tail}`;
    case 'autoplay_blocked':
      return 'Tap Speak to hear audio (your browser paused auto-play).';
    default:
      return `Could not load ElevenLabs audio.${tail}`;
  }
}

export function useVoicePlayer(options?: UseVoicePlayerOptions): VoicePlayerController {
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [voiceIdConfigured, setVoiceIdConfigured] = useState(false);
  const [serverVoiceId, setServerVoiceId] = useState(FALLBACK_DEFAULT_VOICE_ID);
  const [voiceId, setVoiceIdState] = useState<string>(() => loadSavedVoiceId());
  const [autoSpeak, setAutoSpeakState] = useState<boolean>(() => loadSavedAutoSpeak());
  const [browserFallback, setBrowserFallbackState] = useState<boolean>(() =>
    loadSavedBrowserFallback()
  );
  const [autoMatchAgeVoice, setAutoMatchAgeVoiceState] = useState<boolean>(() =>
    loadSavedAutoMatchAge()
  );

  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [lastTargetId, setLastTargetId] = useState<string | null>(null);
  const [playbackSource, setPlaybackSource] = useState<TtsPlaybackSource>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [lastFailureCode, setLastFailureCode] = useState<TtsFailureCode | null>(null);

  const onPlaybackStartedRef = useRef(options?.onPlaybackStarted);
  useEffect(() => {
    onPlaybackStartedRef.current = options?.onPlaybackStarted;
  }, [options?.onPlaybackStarted]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const activeIdRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const statusAbort = new AbortController();
    fetch('/api/tts/status', { signal: statusAbort.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Status check failed'))))
      .then(
        (data: {
          configured?: boolean;
          voiceIdConfigured?: boolean;
          defaultVoiceId?: string;
        }) => {
          if (!active) return;
          setConfigured(Boolean(data.configured));
          setVoiceIdConfigured(Boolean(data.voiceIdConfigured));
          const resolvedDefault =
            data.defaultVoiceId && VOICE_ID_REGEX.test(data.defaultVoiceId)
              ? data.defaultVoiceId
              : FALLBACK_DEFAULT_VOICE_ID;
          setServerVoiceId(resolvedDefault);
          setVoiceIdState((curr) => loadSavedVoiceId(resolvedDefault || curr));
        }
      )
      .catch(() => {
        if (active) {
          setConfigured(false);
          setVoiceIdConfigured(false);
        }
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
      statusAbort.abort();
    };
  }, []);

  const cleanupAudio = useCallback(() => {
    if (abortRef.current) {
      try {
        abortRef.current.abort();
      } catch {
        // ignore abort errors
      }
      abortRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.src = '';
      } catch {
        // ignore media element cleanup errors
      }
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      try {
        URL.revokeObjectURL(objectUrlRef.current);
      } catch {
        // ignore revoke errors
      }
      objectUrlRef.current = null;
    }
    const synth = getSpeechSynthesisSafe();
    if (synth) {
      try {
        synth.cancel();
      } catch {
        // ignore synth errors
      }
    }
  }, []);

  const stop = useCallback(() => {
    requestSeqRef.current += 1;
    activeIdRef.current = null;
    cleanupAudio();
    setLoadingId(null);
    setSpeakingId(null);
    setPlaybackSource(null);
  }, [cleanupAudio]);

  useEffect(() => {
    return () => {
      requestSeqRef.current += 1;
      cleanupAudio();
    };
  }, [cleanupAudio]);

  const setVoiceId = useCallback((id: string) => {
    const trimmed = id.trim();
    if (!VOICE_ID_REGEX.test(trimmed)) return;
    setVoiceIdState(trimmed);
    saveVoiceId(trimmed);
  }, []);

  const resetToServerDefault = useCallback(() => {
    clearSavedVoiceId();
    setVoiceIdState(serverVoiceId || FALLBACK_DEFAULT_VOICE_ID);
  }, [serverVoiceId]);

  const setAutoSpeak = useCallback((enabled: boolean) => {
    setAutoSpeakState(enabled);
    saveAutoSpeak(enabled);
  }, []);

  const setBrowserFallback = useCallback((enabled: boolean) => {
    setBrowserFallbackState(enabled);
    saveBrowserFallback(enabled);
  }, []);

  const setAutoMatchAgeVoice = useCallback((enabled: boolean) => {
    setAutoMatchAgeVoiceState(enabled);
    saveAutoMatchAge(enabled);
  }, []);

  const speakWithBrowserFallback = useCallback(
    (
      seq: number,
      id: string,
      text: string,
      ageGroup: AgeGroupId | undefined,
      failureCode: TtsFailureCode
    ): boolean => {
      const synth = getSpeechSynthesisSafe();
      if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
        return false;
      }
      try {
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = ageGroup === 'kids' ? 0.94 : ageGroup === 'youth' ? 1.04 : 1.0;
        utterance.pitch = ageGroup === 'kids' ? 1.08 : ageGroup === 'youth' ? 1.02 : 1.0;

        utterance.onend = () => {
          if (requestSeqRef.current !== seq) return;
          activeIdRef.current = null;
          setSpeakingId(null);
          setLoadingId(null);
          setPlaybackSource(null);
        };
        utterance.onerror = () => {
          if (requestSeqRef.current !== seq) return;
          activeIdRef.current = null;
          setSpeakingId(null);
          setLoadingId(null);
          setPlaybackSource(null);
          setStatusNotice(null);
          setError('Audio playback is unavailable on this device right now.');
        };

        setLoadingId(null);
        setSpeakingId(id);
        setPlaybackSource('browser');
        setLastFailureCode(failureCode);
        setStatusNotice(buildFallbackNotice(failureCode, true));
        setError(null);

        synth.speak(utterance);
        if (id !== 'voice-test') {
          onPlaybackStartedRef.current?.();
        }
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const speak = useCallback(
    async (id: string, text: string, override?: string | SpeakOptions) => {
      const cleaned = text.trim();
      if (!cleaned) return;

      // Toggle off if the same item is already playing or loading.
      if (activeIdRef.current === id) {
        stop();
        return;
      }

      const opts: SpeakOptions =
        typeof override === 'string' ? { voiceId: override } : override ?? {};

      const candidateVoiceId =
        opts.voiceId?.trim() ||
        (autoMatchAgeVoice && opts.ageGroup
          ? AGE_RECOMMENDED_VOICE_IDS[opts.ageGroup]
          : voiceId.trim()) ||
        serverVoiceId ||
        FALLBACK_DEFAULT_VOICE_ID;

      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      cleanupAudio();
      activeIdRef.current = id;

      setLastTargetId(id);
      setError(null);
      setStatusNotice(null);
      setLastFailureCode(null);
      setPlaybackSource(null);
      setSpeakingId(null);
      setLoadingId(id);

      const allowFallback = browserFallback && !opts.skipFallback;

      // Fast path: if status check already confirmed no server key is set,
      // skip an unnecessary 503 round-trip and fall back cleanly.
      if (!statusLoading && !configured && allowFallback) {
        const started = speakWithBrowserFallback(
          seq,
          id,
          cleaned,
          opts.ageGroup,
          'not_configured'
        );
        if (started) return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      let timedOut = false;
      const clientTimeout = window.setTimeout(() => {
        timedOut = true;
        try {
          controller.abort();
        } catch {
          // ignore
        }
      }, 18000);

      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            text: cleaned,
            voiceId: candidateVoiceId,
            ageGroup: opts.ageGroup,
          }),
        });

        window.clearTimeout(clientTimeout);

        if (requestSeqRef.current !== seq) return;

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
            code?: TtsFailureCode;
          };
          const code: TtsFailureCode =
            data.code ??
            (res.status === 429
              ? 'quota_exceeded'
              : res.status === 503
              ? 'not_configured'
              : res.status === 401 || res.status === 403
              ? 'auth_failed'
              : res.status === 404
              ? 'voice_not_found'
              : res.status === 400
              ? 'invalid_request'
              : 'network_error');

          if (code === 'not_configured') {
            setConfigured(false);
          }

          if (allowFallback && code !== 'invalid_request') {
            const started = speakWithBrowserFallback(
              seq,
              id,
              cleaned,
              opts.ageGroup,
              code
            );
            if (started) return;
          }

          activeIdRef.current = null;
          setLoadingId(null);
          setSpeakingId(null);
          setLastFailureCode(code);
          setError(data.error || buildFallbackNotice(code, false));
          return;
        }

        const blob = await res.blob();
        if (requestSeqRef.current !== seq) return;
        if (!blob || blob.size === 0) {
          throw new Error('Received empty audio from ElevenLabs.');
        }

        if (typeof Audio === 'undefined') {
          if (allowFallback) {
            const started = speakWithBrowserFallback(
              seq,
              id,
              cleaned,
              opts.ageGroup,
              'playback_error'
            );
            if (started) return;
          }
          throw new Error('Audio playback is not supported in this browser.');
        }

        const url = URL.createObjectURL(blob);
        objectUrlRef.current = url;

        const audio = new Audio(url);
        audio.preload = 'auto';
        audioRef.current = audio;

        audio.onended = () => {
          if (requestSeqRef.current !== seq) return;
          cleanupAudio();
          activeIdRef.current = null;
          setSpeakingId(null);
          setPlaybackSource(null);
        };
        audio.onerror = () => {
          if (requestSeqRef.current !== seq) return;
          cleanupAudio();
          if (allowFallback) {
            const started = speakWithBrowserFallback(
              seq,
              id,
              cleaned,
              opts.ageGroup,
              'playback_error'
            );
            if (started) return;
          }
          activeIdRef.current = null;
          setLoadingId(null);
          setSpeakingId(null);
          setPlaybackSource(null);
          setLastFailureCode('playback_error');
          setError('Could not play audio on this device.');
        };

        setLoadingId(null);
        setSpeakingId(id);
        setPlaybackSource('elevenlabs');
        await audio.play();
        if (requestSeqRef.current !== seq) {
          cleanupAudio();
          return;
        }
        if (id !== 'voice-test') {
          onPlaybackStartedRef.current?.();
        }
      } catch (err) {
        window.clearTimeout(clientTimeout);

        if (requestSeqRef.current !== seq) return;

        // Intentional stop/cancel by another call — stay silent.
        if (err instanceof DOMException && err.name === 'AbortError' && !timedOut) {
          return;
        }

        // Mobile / browser autoplay restriction (never a crash or red alarm).
        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          cleanupAudio();
          activeIdRef.current = null;
          setLoadingId(null);
          setSpeakingId(null);
          setPlaybackSource(null);
          setLastFailureCode('autoplay_blocked');
          setStatusNotice(buildFallbackNotice('autoplay_blocked', false));
          return;
        }

        cleanupAudio();
        const code: TtsFailureCode =
          err instanceof DOMException && err.name === 'AbortError'
            ? 'network_error'
            : 'network_error';

        if (allowFallback) {
          const started = speakWithBrowserFallback(
            seq,
            id,
            cleaned,
            opts.ageGroup,
            code
          );
          if (started) return;
        }

        activeIdRef.current = null;
        setLoadingId(null);
        setSpeakingId(null);
        setPlaybackSource(null);
        setLastFailureCode(code);
        setError(buildFallbackNotice(code, false));
      }
    },
    [
      autoMatchAgeVoice,
      browserFallback,
      cleanupAudio,
      configured,
      serverVoiceId,
      speakWithBrowserFallback,
      statusLoading,
      stop,
      voiceId,
    ]
  );

  return {
    speakingId,
    loadingId,
    lastTargetId,
    error,
    statusNotice,
    lastFailureCode,
    playbackSource,
    statusLoading,
    configured,
    voiceIdConfigured,
    serverVoiceId,
    voiceId,
    autoSpeak,
    browserFallback,
    autoMatchAgeVoice,
    setVoiceId,
    resetToServerDefault,
    setAutoSpeak,
    setBrowserFallback,
    setAutoMatchAgeVoice,
    speak,
    stop,
    clearError: () => {
      setError(null);
      setStatusNotice(null);
      setLastFailureCode(null);
    },
  };
}
