import { Fragment, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Clock,
  Copy,
  Footprints,
  Headphones,
  Map as MapIcon,
  MapPin,
  Trash2,
} from 'lucide-react';
import type { AgeGroupId, ProgramSession, SummaryResponse } from '../../shared/types.ts';
import { inferMcCormickArea } from '../../shared/mascon.ts';
import {
  compareSessionsChronologically,
  formatScheduleAsText,
  formatTimeRange,
  getOccupancyStatus,
  getUniqueDays,
  normalizeDay,
} from '../../shared/time.ts';
import { analyzeScheduleTransit, type TransitCheck } from '../../shared/transit.ts';
import { SessionCardTabs } from './SessionCardTabs.tsx';
import type { VoicePlayerController } from '../lib/tts.ts';

interface ScheduleViewProps {
  sessions: ProgramSession[];
  savedSessionIds: string[];
  reasonsBySession: Record<string, string>;
  countsBySession: Record<string, number>;
  lastSavedAt: string | null;
  isSaving: boolean;
  selectedAgeGroups: AgeGroupId[];
  summaryCache: Record<string, SummaryResponse>;
  voicePlayer: VoicePlayerController;
  onCacheSummary: (key: string, summary: SummaryResponse) => void;
  onOpenSessionMap: (session: ProgramSession, fromRoom?: string) => void;
  onRequestDirections: (session: ProgramSession, fromRoom?: string) => void;
  onSwapSession: (removeIds: string[], addId: string) => Promise<void>;
  onRemoveSession: (sessionId: string) => Promise<void>;
  onClearSchedule: () => Promise<void>;
  onGoToForYou: () => void;
  onGoToProgram: () => void;
  onOpenCatchUp?: () => void;
}

export function ScheduleView({
  sessions,
  savedSessionIds,
  reasonsBySession,
  countsBySession,
  lastSavedAt,
  isSaving,
  selectedAgeGroups,
  summaryCache,
  voicePlayer,
  onCacheSummary,
  onOpenSessionMap,
  onRequestDirections,
  onSwapSession,
  onRemoveSession,
  onClearSchedule,
  onGoToForYou,
  onGoToProgram,
  onOpenCatchUp,
}: ScheduleViewProps) {
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const savedSessions = useMemo(() => {
    const idSet = new Set(savedSessionIds);
    return sessions.filter((s) => idSet.has(s.id)).sort(compareSessionsChronologically);
  }, [sessions, savedSessionIds]);

  const groupedByDay = useMemo(() => {
    const days = getUniqueDays(savedSessions);
    return days.map((day) => ({
      day,
      items: savedSessions.filter((s) => normalizeDay(s.day) === normalizeDay(day)),
    }));
  }, [savedSessions]);

  const transitAnalysis = useMemo(
    () => analyzeScheduleTransit(savedSessions, sessions, countsBySession),
    [savedSessions, sessions, countsBySession]
  );

  const handleCopy = async () => {
    const text = formatScheduleAsText(savedSessions, reasonsBySession);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const formattedSavedTime = useMemo(() => {
    if (!lastSavedAt) return null;
    const d = new Date(lastSavedAt);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }, [lastSavedAt]);

  const renderTransitConnector = (check: TransitCheck) => {
    const isUrgent = check.status === 'overlap' || check.status === 'impossible';
    const isTight = check.status === 'tight';
    const suggestion = check.swapSuggestion;

    if (!isUrgent && !isTight) {
      return (
        <li
          key={`transit-${check.id}`}
          className="px-6 py-2.5 bg-canvas/70 border-y border-line/70 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted"
        >
          <span className="inline-flex items-center gap-1.5">
            <Footprints className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
            <span className="font-medium text-ink-secondary">{check.headline}</span>
            <span className="hidden sm:inline">· {check.detail}</span>
          </span>
          <button
            type="button"
            onClick={() => onOpenSessionMap(check.toSession, check.fromSession.room)}
            className="text-[11px] font-semibold text-accent hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <MapIcon className="h-3 w-3" aria-hidden="true" />
            Walk route
          </button>
        </li>
      );
    }

    return (
      <li
        key={`transit-${check.id}`}
        className={`px-6 py-3.5 border-y space-y-2.5 ${
          isUrgent
            ? 'bg-danger-soft/75 border-danger/25'
            : 'bg-warn-soft/80 border-warn/25'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle
              className={`h-4 w-4 mt-0.5 shrink-0 ${isUrgent ? 'text-danger' : 'text-warn'}`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className={`text-xs font-semibold ${isUrgent ? 'text-danger' : 'text-warn'}`}>
                Transit reality check · {check.headline}
              </p>
              <p className="mt-0.5 text-xs text-ink-secondary leading-snug">
                {check.detail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenSessionMap(check.toSession, check.fromSession.room)}
            className="min-h-[32px] px-2.5 py-1 rounded-lg border border-line bg-surface text-[11px] font-semibold text-ink hover:border-accent hover:text-accent inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <MapIcon className="h-3 w-3 text-accent" aria-hidden="true" />
            View route
          </button>
        </div>

        {suggestion && (
          <div className="rounded-xl border border-line bg-surface px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-accent">
                Suggested swap (fixes transit)
              </p>
              <p className="text-xs font-medium text-ink leading-snug mt-0.5">
                Replace <span className="text-ink-secondary">{suggestion.removeSessionTitle}</span>{' '}
                with <span className="font-semibold text-ink">{suggestion.replacement.title}</span>
              </p>
              <p className="text-[11px] text-ink-muted mt-0.5">
                {formatTimeRange(
                  suggestion.replacement.startTime,
                  suggestion.replacement.endTime
                )}{' '}
                · {suggestion.replacement.room} · {suggestion.reason}
              </p>
            </div>

            <button
              type="button"
              disabled={isSaving}
              onClick={() =>
                void onSwapSession([suggestion.removeSessionId], suggestion.replacement.id)
              }
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 shrink-0"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              One-tap swap
            </button>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
            My schedule
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Checked for real McCormick Place walking times, building crossings, and one-tap swaps.
          </p>
        </div>
        {(savedSessions.length > 0 || onOpenCatchUp) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenCatchUp && (
              <button
                type="button"
                onClick={onOpenCatchUp}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Headphones className="h-4 w-4" aria-hidden="true" />
                60-Second Catch-Up
              </button>
            )}
            {savedSessions.length > 0 && (
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-line bg-surface text-sm font-medium text-ink hover:border-ink/30 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-accent" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    Copy schedule
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {savedSessions.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 md:p-10 space-y-4 max-w-2xl">
          <h2 className="font-display text-2xl font-semibold text-ink">No saved sessions yet</h2>
          <p className="text-[15px] leading-relaxed text-ink-secondary">
            Answer the three quick questions to build a conflict-free plan, or pick sessions
            directly from the official program.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onGoToForYou}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap cursor-pointer"
            >
              Get recommendations
            </button>
            <button
              type="button"
              onClick={onGoToProgram}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-line bg-surface text-sm font-medium text-ink hover:border-ink/30 transition-colors whitespace-nowrap cursor-pointer"
            >
              Browse program
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Timeline */}
          <div className="lg:col-span-8 space-y-6">
            {groupedByDay.map((group) => (
              <section key={group.day} className="rounded-2xl border border-line bg-surface overflow-hidden">
                <div className="px-6 py-3.5 bg-surface-muted border-b border-line flex items-baseline justify-between gap-4">
                  <h2 className="font-display text-lg font-semibold text-ink">{group.day}</h2>
                  <span className="text-xs font-mono-tabular text-ink-muted">
                    {group.items.length} {group.items.length === 1 ? 'session' : 'sessions'}
                  </span>
                </div>
                <ul className="divide-y divide-line">
                  {group.items.map((session, idx) => {
                    const liveCount = countsBySession[session.id] ?? 0;
                    const occ = getOccupancyStatus(liveCount, session.capacity);
                    const reason = reasonsBySession[session.id];
                    const nextSession = group.items[idx + 1];
                    const pairCheck = nextSession
                      ? transitAnalysis.checksByPairKey[`${session.id}->${nextSession.id}`]
                      : undefined;

                    return (
                      <Fragment key={session.id}>
                        <li className="px-6 py-5 flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono-tabular text-ink-muted">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {formatTimeRange(session.startTime, session.endTime)}
                              </span>
                              {session.track && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-sans">{session.track}</span>
                                </>
                              )}
                            </div>

                            <h3 className="text-base font-semibold text-ink leading-snug">
                              {session.title}
                            </h3>

                            <SessionCardTabs
                              sessionId={session.id}
                              availableAgeGroups={selectedAgeGroups}
                              defaultAgeGroup={selectedAgeGroups[0] ?? 'adults'}
                              summaryCache={summaryCache}
                              voicePlayer={voicePlayer}
                              onCacheSummary={onCacheSummary}
                              onDirections={() => onRequestDirections(session)}
                              onMap={() => onOpenSessionMap(session)}
                              detailsContent={
                                <div className="space-y-1.5">
                                  {reason && (
                                    <p className="text-sm text-ink-secondary leading-snug">
                                      {reason}
                                    </p>
                                  )}

                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5 text-xs text-ink-muted">
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="h-3 w-3" aria-hidden="true" />
                                      {session.room} · {inferMcCormickArea(session)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span
                                      className={`font-mono-tabular ${
                                        occ.status === 'over' || occ.status === 'full'
                                          ? 'text-danger font-medium'
                                          : occ.status === 'filling'
                                          ? 'text-warn font-medium'
                                          : 'text-ink-muted'
                                      }`}
                                    >
                                      {liveCount} / {session.capacity} seats ({occ.label})
                                    </span>
                                  </div>
                                </div>
                              }
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveSession(session.id)}
                            disabled={isSaving}
                            aria-label={`Remove ${session.title} from schedule`}
                            className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-line text-ink-muted hover:text-danger hover:border-danger/40 hover:bg-danger-soft/50 transition-colors flex items-center justify-center cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </li>

                        {pairCheck && renderTransitConnector(pairCheck)}
                      </Fragment>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          {/* Summary rail */}
          <aside className="lg:col-span-4 rounded-2xl border border-line bg-surface p-6 space-y-5">
            <h2 className="font-display text-lg font-semibold text-ink">Schedule summary</h2>
            <dl className="divide-y divide-line text-sm">
              <div className="py-2.5 flex items-baseline justify-between gap-4">
                <dt className="text-ink-secondary">Saved sessions</dt>
                <dd className="font-mono-tabular font-semibold text-ink">{savedSessions.length}</dd>
              </div>
              <div className="py-2.5 flex items-baseline justify-between gap-4">
                <dt className="text-ink-secondary">Days covered</dt>
                <dd className="font-mono-tabular font-semibold text-ink">{groupedByDay.length}</dd>
              </div>
              <div className="py-2.5 flex items-baseline justify-between gap-4">
                <dt className="text-ink-secondary">Transit checks</dt>
                <dd
                  className={`font-semibold text-right ${
                    transitAnalysis.overlapCount + transitAnalysis.impossibleCount > 0
                      ? 'text-danger'
                      : transitAnalysis.tightCount > 0
                      ? 'text-warn'
                      : 'text-accent'
                  }`}
                >
                  {transitAnalysis.issueCount === 0
                    ? 'All clear'
                    : [
                        transitAnalysis.overlapCount > 0
                          ? `${transitAnalysis.overlapCount} overlap`
                          : '',
                        transitAnalysis.impossibleCount > 0
                          ? `${transitAnalysis.impossibleCount} unreachable`
                          : '',
                        transitAnalysis.tightCount > 0
                          ? `${transitAnalysis.tightCount} tight`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                </dd>
              </div>
              {formattedSavedTime && (
                <div className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="text-ink-secondary">Last saved</dt>
                  <dd className="font-mono-tabular text-ink-muted">{formattedSavedTime}</dd>
                </div>
              )}
            </dl>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={onGoToProgram}
                className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-ink hover:border-ink/30 transition-colors cursor-pointer"
              >
                Add or swap sessions
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="w-full min-h-[44px] rounded-xl px-4 py-2 text-sm font-medium text-danger hover:bg-danger-soft transition-colors cursor-pointer"
                >
                  Clear saved schedule
                </button>
              ) : (
                <div className="rounded-xl border border-danger/25 bg-danger-soft p-3 space-y-2.5">
                  <p className="text-xs text-danger font-medium">
                    Remove all saved sessions and release your seat counts?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={async () => {
                        await onClearSchedule();
                        setConfirmClear(false);
                      }}
                      className="flex-1 min-h-[40px] rounded-lg bg-danger text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Yes, clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="flex-1 min-h-[40px] rounded-lg border border-line bg-surface text-xs font-medium text-ink cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
