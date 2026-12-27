import { useEffect, useMemo, useState } from 'react';
import { Loader2, RotateCcw, Square, Volume2, X } from 'lucide-react';
import {
  VOICE_ID_REGEX,
  buildVoicePresets,
  type VoicePlayerController,
} from '../lib/tts.ts';

interface VoiceSettingsModalProps {
  open: boolean;
  onClose: () => void;
  voicePlayer: VoicePlayerController;
}

export function VoiceSettingsModal({
  open,
  onClose,
  voicePlayer,
}: VoiceSettingsModalProps) {
  const [customVoiceId, setCustomVoiceId] = useState(voicePlayer.voiceId);
  const [validationError, setValidationError] = useState<string | null>(null);

  const presets = useMemo(
    () => buildVoicePresets(voicePlayer.serverVoiceId, voicePlayer.voiceIdConfigured),
    [voicePlayer.serverVoiceId, voicePlayer.voiceIdConfigured]
  );

  useEffect(() => {
    if (open) {
      setCustomVoiceId(voicePlayer.voiceId);
      setValidationError(null);
    }
  }, [open, voicePlayer.voiceId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isLoadingTest = voicePlayer.loadingId === 'voice-test';
  const isSpeakingTest = voicePlayer.speakingId === 'voice-test';
  const isTesting = isLoadingTest || isSpeakingTest;
  const activePreset = presets.find((p) => p.id === customVoiceId.trim());
  const isCustomFromServer = customVoiceId.trim() !== voicePlayer.serverVoiceId;

  const handleSaveVoice = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customVoiceId.trim();
    if (!VOICE_ID_REGEX.test(trimmed)) {
      setValidationError('Enter a valid ElevenLabs Voice ID (8–64 letters, numbers, or dashes).');
      return;
    }
    setValidationError(null);
    voicePlayer.setVoiceId(trimmed);
    onClose();
  };

  const handleTestVoice = () => {
    const trimmed = customVoiceId.trim();
    if (!VOICE_ID_REGEX.test(trimmed)) {
      setValidationError('Enter a valid Voice ID before testing.');
      return;
    }
    setValidationError(null);
    if (isTesting) {
      voicePlayer.stop();
      return;
    }
    const testText =
      activePreset?.audience === 'youth'
        ? 'Hey! Head down to North Building Hall B, pass the main aisle, and spot the Youth signs right next to the escalators.'
        : activePreset?.audience === 'kids'
        ? 'Walk straight past the big shiny Bazaar doors and look for the bright colorful Kids rooms!'
        : 'Head down to North Building Hall B, pass the main aisle, and look for Booth 432 on your left.';

    void voicePlayer.speak('voice-test', testText, {
      voiceId: trimmed,
      ageGroup: activePreset?.audience,
    });
  };

  const handleResetDefault = () => {
    setValidationError(null);
    setCustomVoiceId(voicePlayer.serverVoiceId);
    voicePlayer.resetToServerDefault();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="fixed inset-0 bg-ink/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Voice Settings"
        className="relative z-10 w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-line bg-surface p-6 space-y-5 shadow-2xl pb-safe"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line pb-3.5">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">Voice Settings</h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Hands-free ElevenLabs Flash v2.5 voice powered securely by your server.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice settings"
            className="min-h-[40px] min-w-[40px] rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Server-side secret status note (never collects API key in client UI) */}
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
            voicePlayer.statusLoading
              ? 'border-line bg-canvas text-ink-muted'
              : voicePlayer.configured
              ? 'border-accent/25 bg-accent-soft text-accent'
              : 'border-warn/25 bg-warn-soft text-warn'
          }`}
        >
          {voicePlayer.statusLoading
            ? 'Checking server voice status…'
            : voicePlayer.configured
            ? voicePlayer.voiceIdConfigured
              ? 'ElevenLabs is ready via your server ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID secrets.'
              : 'ElevenLabs is ready via your server ELEVENLABS_API_KEY secret (set ELEVENLABS_VOICE_ID to change the server default).'
            : 'Add ELEVENLABS_API_KEY (and optional ELEVENLABS_VOICE_ID) in Settings > Secrets for studio voice. Device voice fallback keeps Speak working meanwhile.'}
        </div>

        {/* Preset voices */}
        <form onSubmit={handleSaveVoice} className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink">Choose a voice</p>
              {isCustomFromServer && (
                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="text-[11px] font-semibold text-accent hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Use server default
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {presets.map((preset) => {
                const active = customVoiceId.trim() === preset.id;
                return (
                  <button
                    key={`${preset.id}-${preset.name}`}
                    type="button"
                    onClick={() => {
                      setCustomVoiceId(preset.id);
                      setValidationError(null);
                    }}
                    className={`min-h-[54px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-accent-soft border-accent text-ink'
                        : 'bg-canvas border-line text-ink hover:border-ink/30'
                    }`}
                  >
                    <span className={`block text-sm font-semibold ${active ? 'text-accent' : 'text-ink'}`}>
                      {preset.name}
                    </span>
                    <span className="block text-[11px] text-ink-muted leading-snug">
                      {preset.note}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="custom-voice-id" className="block text-xs font-semibold text-ink">
              Voice ID
            </label>
            <input
              id="custom-voice-id"
              type="text"
              value={customVoiceId}
              onChange={(e) => {
                setCustomVoiceId(e.target.value);
                setValidationError(null);
              }}
              placeholder="e.g. 8AePZ99p9Tvj3x5NxgSg"
              className="w-full min-h-[44px] rounded-xl border border-line bg-canvas px-3.5 py-2 text-sm font-mono-tabular text-ink focus:border-accent focus:bg-surface focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-canvas px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-ink">Match voice to age group</p>
                <p className="text-xs text-ink-muted">
                  Use Liam for Youth (13–22), Jessica for Kids (5–12), and George for Adults.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={voicePlayer.autoMatchAgeVoice}
                onClick={() => voicePlayer.setAutoMatchAgeVoice(!voicePlayer.autoMatchAgeVoice)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
                  voicePlayer.autoMatchAgeVoice ? 'bg-accent' : 'bg-line'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                    voicePlayer.autoMatchAgeVoice ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-canvas px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-ink">Device voice fallback</p>
                <p className="text-xs text-ink-muted">
                  Automatically use built-in speech if quota runs out or network drops.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={voicePlayer.browserFallback}
                onClick={() => voicePlayer.setBrowserFallback(!voicePlayer.browserFallback)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
                  voicePlayer.browserFallback ? 'bg-accent' : 'bg-line'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                    voicePlayer.browserFallback ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-canvas px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-ink">Auto-Speak Directions</p>
                <p className="text-xs text-ink-muted">
                  Read new Sync Guide replies aloud automatically.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={voicePlayer.autoSpeak}
                onClick={() => voicePlayer.setAutoSpeak(!voicePlayer.autoSpeak)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
                  voicePlayer.autoSpeak ? 'bg-accent' : 'bg-line'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                    voicePlayer.autoSpeak ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {voicePlayer.statusNotice && !validationError && (
            <p
              role="status"
              className="rounded-xl border border-warn/25 bg-warn-soft px-3 py-2 text-xs text-warn"
            >
              {voicePlayer.statusNotice}
            </p>
          )}

          {(validationError || voicePlayer.error) && (
            <p role="alert" className="text-xs text-danger">
              {validationError || voicePlayer.error}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleTestVoice}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-line bg-surface text-sm font-medium text-ink hover:border-ink/30 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isLoadingTest ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Loading…
                </>
              ) : isSpeakingTest ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Stop
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  Test voice
                </>
              )}
            </button>

            <button
              type="submit"
              className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover cursor-pointer"
            >
              Save voice
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
