import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Headphones,
  Loader2,
  Map as MapIcon,
  MessageCircle,
  Navigation,
  RefreshCw,
  SlidersHorizontal,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AgeGroupId,
  CatchUpResponse,
  ProgramSession,
} from '../../shared/types.ts';
import { AGE_GROUP_LABELS } from '../../shared/mascon.ts';
import { getUniqueDays } from '../../shared/time.ts';
import { fetchCatchUp } from '../lib/api.ts';
import type { VoicePlayerController } from '../lib/tts.ts';

interface CatchUpModalProps {
  open: boolean;
  onClose: () => void;
  sessions: ProgramSession[];
  savedSessionIds: string[];
  itinerarySessionIds: string[];
  selectedAgeGroups: AgeGroupId[];
  interests: string[];
  voicePlayer: VoicePlayerController;
  onOpenVoiceSettings: () => void;
  onOpenSessionMap: (session: ProgramSession) => void;
  onRequestDirections: (session: ProgramSession) => void;
}

const AGE_ORDER: AgeGroupId[] = ['kids', 'youth', 'adults'];

const TIME_ANCHORS: Array<{ label: string; minutes: number }> = [
  { label: '11:30 AM', minutes: 11 * 60 + 30 },
  { label: '1:45 PM', minutes: 13 * 60 + 45 },
  { label: '4:00 PM', minutes: 16 * 60 },
  { label: '7:30 PM', minutes: 19 * 60 + 30 },
];

const CATCH_UP_SPEAK_ID = 'catch-up-briefing';

export function CatchUpModal({
  open,
  onClose,
  sessions,
  savedSessionIds,
  itinerarySessionIds,
  selectedAgeGroups,
  interests,
  voicePlayer,
  onOpenVoiceSettings,
  onOpenSessionMap,
  onRequestDirections,
}: CatchUpModalProps) {
  const days = useMemo(() => getUniqueDays(sessions), [sessions]);
  const defaultAge = selectedAgeGroups[0] ?? 'adults';

  const [ageGroup, setAgeGroup] = useState<AgeGroupId>(defaultAge);
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [timeMinutes, setTimeMinutes] = useState<number>(13 * 60 + 45);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [catchUp, setCatchUp] = useState<CatchUpResponse | null>(null);
  const [showScript, setShowScript] = useState(false);
  const [copiedStarter, setCopiedStarter] = useState(false);

  const requestSeqRef = useRef(0);
  const voicePlayerRef = useRef(voicePlayer);
  useEffect(() => {
    voicePlayerRef.current = voicePlayer;
  }, [voicePlayer]);

  // Sync defaults whenever the modal opens fresh.
  useEffect(() => {
    if (!open) return;
    setAgeGroup(selectedAgeGroups[0] ?? 'adults');
    if (days.length > 0 && !selectedDay) {
      setSelectedDay(days[0]);
    }
    setCopiedStarter(false);
  }, [open, days, selectedAgeGroups, selectedDay]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        voicePlayerRef.current.stop();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const loadCatchUp = useCallback(
    async (opts: {
      age: AgeGroupId;
      day: string;
      minutes: number;
      autoPlay: boolean;
    }) => {
      if (sessions.length === 0) {
        setError('No schedule is loaded yet. Sync an official MASCON agenda first.');
        setCatchUp(null);
        return;
      }

      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      setLoading(true);
      setError(null);
      setCopiedStarter(false);

      try {
        const result = await fetchCatchUp({
          ageGroup: opts.age,
          referenceDay: opts.day || days[0],
          referenceTimeMinutes: opts.minutes,
          savedSessionIds,
          itinerarySessionIds,
          interests,
        });
        if (requestSeqRef.current !== seq) return;
        setCatchUp(result);

        if (opts.autoPlay && result.spokenScript) {
          void voicePlayerRef.current.speak(CATCH_UP_SPEAK_ID, result.spokenScript, {
            ageGroup: opts.age,
          });
        }
      } catch (err) {
        if (requestSeqRef.current !== seq) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Could not build your 60-Second Catch-Up right now.'
        );
      } finally {
        if (requestSeqRef.current === seq) {
          setLoading(false);
        }
      }
    },
    [days, interests, itinerarySessionIds, savedSessionIds, sessions.length]
  );

  // Auto-generate and play through the existing TTS pipeline when opened.
  useEffect(() => {
    if (!open) return;
    const activeDay = selectedDay || days[0] || 'Dec 26';
    if (!selectedDay && activeDay) {
      setSelectedDay(activeDay);
    }
    void loadCatchUp({
      age: selectedAgeGroups[0] ?? 'adults',
      day: activeDay,
      minutes: timeMinutes,
      autoPlay: true,
    });
    return () => {
      requestSeqRef.current += 1;
      voicePlayerRef.current.stop();
    };
    // Trigger once per modal open; manual controls re-invoke loadCatchUp.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const isLoadingAudio = voicePlayer.loadingId === CATCH_UP_SPEAK_ID;
  const isSpeaking = voicePlayer.speakingId === CATCH_UP_SPEAK_ID;
  const nextProgramSession = catchUp?.nextSession
    ? sessions.find((s) => s.id === catchUp.nextSession?.id) ?? null
    : null;

  const handleClose = () => {
    voicePlayer.stop();
    onClose();
  };

  const handleToggleSpeak = () => {
    if (!catchUp?.spokenScript) return;
    void voicePlayer.speak(CATCH_UP_SPEAK_ID, catchUp.spokenScript, {
      ageGroup,
    });
  };

  const handleAgeChange = (nextAge: AgeGroupId) => {
    setAgeGroup(nextAge);
    void loadCatchUp({
      age: nextAge,
      day: selectedDay || days[0] || 'Dec 26',
      minutes: timeMinutes,
      autoPlay: false,
    });
  };

  const handleDayChange = (nextDay: string) => {
    setSelectedDay(nextDay);
    void loadCatchUp({
      age: ageGroup,
      day: nextDay,
      minutes: timeMinutes,
      autoPlay: false,
    });
  };

  const handleTimeChange = (minutes: number) => {
    setTimeMinutes(minutes);
    void loadCatchUp({
      age: ageGroup,
      day: selectedDay || days[0] || 'Dec 26',
      minutes,
      autoPlay: false,
    });
  };

  const handleUseNow = () => {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    setTimeMinutes(mins);
    void loadCatchUp({
      age: ageGroup,
      day: selectedDay || days[0] || 'Dec 26',
      minutes: mins,
      autoPlay: false,
    });
  };

  const handleCopyStarter = async () => {
    if (!catchUp?.conversationStarter) return;
    try {
      await navigator.clipboard.writeText(catchUp.conversationStarter);
      setCopiedStarter(true);
      window.setTimeout(() => setCopiedStarter(false), 2000);
    } catch {
      setCopiedStarter(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="fixed inset-0 bg-ink/55 backdrop-blur-[2px]"
        onClick={handleClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="60-Second Catch-Up"
        className="relative z-10 w-full sm:max-w-xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-line bg-surface shadow-2xl overflow-hidden pb-safe"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-line bg-surface flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-accent">
              <Headphones className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                60-Second Catch-Up
              </span>
              {catchUp && (
                <span className="font-mono-tabular text-[11px] text-ink-muted">
                  · ~{catchUp.estimatedSeconds}s
                </span>
              )}
            </div>
            <h2 className="mt-1 font-display text-xl sm:text-2xl font-semibold text-ink leading-tight">
              {catchUp?.headline ?? 'Briefing your next stop'}
            </h2>
            {catchUp?.referenceLabel && (
              <p className="mt-0.5 text-xs text-ink-muted font-mono-tabular">
                {catchUp.referenceLabel}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close 60-Second Catch-Up"
            className="min-h-[40px] min-w-[40px] rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Audio playback bar + quick controls */}
        <div className="px-5 sm:px-6 py-3 border-b border-line bg-canvas flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading || !catchUp}
              onClick={handleToggleSpeak}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50 ${
                isSpeaking || isLoadingAudio
                  ? 'bg-ink text-white hover:bg-ink/90'
                  : 'bg-accent text-white hover:bg-accent-hover'
              }`}
            >
              {isLoadingAudio ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Loading voice…</span>
                </>
              ) : isSpeaking ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Stop audio</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>Play Catch-Up</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() =>
                void loadCatchUp({
                  age: ageGroup,
                  day: selectedDay || days[0] || 'Dec 26',
                  minutes: timeMinutes,
                  autoPlay: true,
                })
              }
              title="Regenerate and replay"
              aria-label="Refresh catch-up"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-line bg-surface text-ink-secondary hover:border-accent hover:text-accent inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenVoiceSettings}
            className="min-h-[36px] px-2.5 py-1 rounded-lg border border-line bg-surface text-xs font-medium text-ink-secondary hover:border-accent hover:text-accent inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Voice</span>
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
          {/* Tone & Time Controls */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {AGE_ORDER.map((age) => {
                const active = ageGroup === age;
                return (
                  <button
                    key={age}
                    type="button"
                    disabled={loading}
                    onClick={() => handleAgeChange(age)}
                    aria-pressed={active}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md border text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50 ${
                      active
                        ? 'bg-accent border-accent text-white'
                        : 'bg-surface border-line text-ink-secondary hover:border-ink/30'
                    }`}
                  >
                    {AGE_GROUP_LABELS[age]}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <Clock className="h-3.5 w-3.5 text-ink-muted shrink-0" aria-hidden="true" />
              {days.length > 1 && (
                <select
                  aria-label="Select conference day"
                  value={selectedDay || days[0]}
                  onChange={(e) => handleDayChange(e.target.value)}
                  className="min-h-[30px] rounded-md border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink focus:border-accent focus:outline-none"
                >
                  {days.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              )}
              {TIME_ANCHORS.map((anchor) => {
                const active = Math.abs(timeMinutes - anchor.minutes) < 5;
                return (
                  <button
                    key={anchor.label}
                    type="button"
                    disabled={loading}
                    onClick={() => handleTimeChange(anchor.minutes)}
                    className={`min-h-[30px] px-2 py-0.5 rounded-md border font-mono-tabular whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50 ${
                      active
                        ? 'border-ink bg-ink text-white'
                        : 'border-line bg-canvas text-ink-secondary hover:border-ink/30'
                    }`}
                  >
                    {anchor.label}
                  </button>
                );
              })}
              <button
                type="button"
                disabled={loading}
                onClick={handleUseNow}
                className="min-h-[30px] px-2 py-0.5 rounded-md border border-line bg-canvas text-ink-secondary hover:border-accent hover:text-accent cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                Now
              </button>
            </div>
          </div>

          {/* Voice status / fallback notice */}
          {voicePlayer.lastTargetId === CATCH_UP_SPEAK_ID && voicePlayer.statusNotice && (
            <p
              role="status"
              className="rounded-xl border border-warn/25 bg-warn-soft px-3.5 py-2 text-xs text-warn"
            >
              {voicePlayer.statusNotice}
            </p>
          )}
          {voicePlayer.lastTargetId === CATCH_UP_SPEAK_ID && voicePlayer.error && (
            <p
              role="alert"
              className="rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2 text-xs text-danger"
            >
              {voicePlayer.error}
            </p>
          )}

          {loading ? (
            <div className="space-y-3 py-2" aria-live="polite">
              <div className="rounded-xl border border-line bg-canvas p-4 space-y-2">
                <div className="h-3.5 w-32 rounded bg-line/70 animate-pulse" />
                <div className="h-3.5 w-11/12 rounded bg-line/70 animate-pulse" />
                <div className="h-3.5 w-9/12 rounded bg-line/70 animate-pulse" />
              </div>
              <div className="rounded-xl border border-line bg-canvas p-4 space-y-2">
                <div className="h-3.5 w-24 rounded bg-line/70 animate-pulse" />
                <div className="h-3.5 w-10/12 rounded bg-line/70 animate-pulse" />
              </div>
              <div className="rounded-xl border border-line bg-canvas p-4 space-y-2">
                <div className="h-3.5 w-40 rounded bg-line/70 animate-pulse" />
                <div className="h-3.5 w-8/12 rounded bg-line/70 animate-pulse" />
              </div>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-danger/25 bg-danger-soft p-4 space-y-2">
              <p className="text-sm text-danger">{error}</p>
              <button
                type="button"
                onClick={() =>
                  void loadCatchUp({
                    age: ageGroup,
                    day: selectedDay || days[0] || 'Dec 26',
                    minutes: timeMinutes,
                    autoPlay: false,
                  })
                }
                className="text-xs font-semibold text-accent underline underline-offset-4 cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : catchUp ? (
            <div className="space-y-3.5">
              {/* 1. What you missed */}
              <section className="rounded-xl border border-line bg-canvas p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    1 · What you missed
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-ink-muted">
                    {catchUp.missedSessions.length}{' '}
                    {catchUp.missedSessions.length === 1 ? 'session' : 'sessions'}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-ink">{catchUp.missedSummary}</p>
                {catchUp.missedSessions.length > 0 && (
                  <ul className="space-y-1.5 pt-1 border-t border-line/80">
                    {catchUp.missedSessions.map((s) => (
                      <li key={s.id} className="text-xs text-ink-secondary flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="font-medium text-ink">{s.title}</span>
                        <span className="font-mono-tabular text-[11px] text-ink-muted">
                          {s.timeRange} · {s.room}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* 2. Coming up next */}
              <section className="rounded-xl border border-accent/25 bg-accent-soft/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-accent">
                    2 · Coming up next
                  </h3>
                  {catchUp.nextSession && (
                    <span className="font-mono-tabular text-[11px] text-accent/90">
                      {catchUp.nextSession.timeRange}
                    </span>
                  )}
                </div>
                <p className="text-sm leading-relaxed text-ink">{catchUp.nextSummary}</p>
                {nextProgramSession && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        handleClose();
                        onRequestDirections(nextProgramSession);
                      }}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                      Directions
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleClose();
                        onOpenSessionMap(nextProgramSession);
                      }}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-line bg-surface text-ink text-xs font-semibold hover:border-accent hover:text-accent inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MapIcon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      Floor Map
                    </button>
                  </div>
                )}
              </section>

              {/* 3. Room conversation starter */}
              <section className="rounded-xl border border-line bg-surface p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary inline-flex items-center gap-1.5">
                    <MessageCircle className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    3 · Room conversation starter
                  </h3>
                  <button
                    type="button"
                    onClick={() => void handleCopyStarter()}
                    className="min-h-[28px] px-2 py-0.5 rounded-md border border-line bg-canvas text-[11px] font-medium text-ink-secondary hover:border-accent hover:text-accent inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedStarter ? (
                      <>
                        <Check className="h-3 w-3 text-accent" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <p className="font-display text-base sm:text-[17px] leading-snug text-ink">
                  “{catchUp.conversationStarter}”
                </p>
              </section>

              {/* Expandable spoken script */}
              <div className="pt-0.5">
                <button
                  type="button"
                  onClick={() => setShowScript((prev) => !prev)}
                  className="text-xs font-medium text-ink-secondary hover:text-ink underline underline-offset-4 cursor-pointer"
                >
                  {showScript ? 'Hide spoken script' : 'Read full spoken script'}
                </button>
                {showScript && (
                  <p className="mt-2 rounded-xl border border-line bg-canvas px-3.5 py-3 text-xs leading-relaxed text-ink-secondary">
                    {catchUp.spokenScript}
                  </p>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
