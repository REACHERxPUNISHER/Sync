import type { ProgramSession } from './types.ts';
import {
  computeFloorRoute,
  resolveMapNodeForSession,
  type EdgeObstacleType,
} from './floorMap.ts';
import {
  inferAgeGroupsForSession,
  inferMcCormickArea,
} from './mascon.ts';
import {
  compareSessionsChronologically,
  formatTimeRange,
  normalizeDay,
  parseTimeToMinutes,
  sessionsOverlap,
} from './time.ts';

export type TransitStatus = 'comfortable' | 'tight' | 'impossible' | 'overlap';

export interface TransitSwapSuggestion {
  removeSessionId: string;
  removeSessionTitle: string;
  replacement: ProgramSession;
  newWalkMinutes: number;
  newGapMinutes: number;
  newBufferMinutes: number;
  newStatus: TransitStatus;
  reason: string;
}

export interface TransitCheck {
  id: string;
  fromSession: ProgramSession;
  toSession: ProgramSession;
  fromNodeId: string;
  toNodeId: string;
  gapMinutes: number;
  walkMinutes: number;
  crowdBufferMinutes: number;
  requiredMinutes: number;
  spareMinutes: number;
  totalFeet: number;
  crossBuilding: boolean;
  obstacles: EdgeObstacleType[];
  status: TransitStatus;
  headline: string;
  detail: string;
  swapSuggestion?: TransitSwapSuggestion;
}

const STATUS_SEVERITY: Record<TransitStatus, number> = {
  comfortable: 0,
  tight: 1,
  impossible: 2,
  overlap: 3,
};

function isNorthBuilding(building: string): boolean {
  return building.toLowerCase().startsWith('north');
}

function isSouthBuilding(building: string): boolean {
  return building.toLowerCase().startsWith('south');
}

export function evaluateTransitPair(
  earlier: ProgramSession,
  later: ProgramSession
): TransitCheck {
  const fromNodeId = resolveMapNodeForSession(earlier);
  const toNodeId = resolveMapNodeForSession(later);
  const route = computeFloorRoute(fromNodeId, toNodeId, 'fastest');

  const earlierEnd = parseTimeToMinutes(earlier.endTime);
  const laterStart = parseTimeToMinutes(later.startTime);

  const overlapping = sessionsOverlap(earlier, later);
  const gapMinutes =
    earlierEnd !== null && laterStart !== null ? laterStart - earlierEnd : 0;

  const crossBuilding =
    (isNorthBuilding(route.from.building) && isSouthBuilding(route.to.building)) ||
    (isSouthBuilding(route.from.building) && isNorthBuilding(route.to.building)) ||
    route.from.building !== route.to.building;

  const walkMinutes = fromNodeId === toNodeId ? 0 : Math.max(1, route.totalMinutes);
  // Real convention crowding adds ~2 min when switching buildings or taking escalators/elevators.
  const crowdBufferMinutes =
    fromNodeId === toNodeId
      ? 0
      : crossBuilding
      ? 2
      : route.obstaclesOnRoute.length > 0
      ? 1
      : 0;
  const requiredMinutes = walkMinutes + crowdBufferMinutes;
  const spareMinutes = gapMinutes - requiredMinutes;

  let status: TransitStatus = 'comfortable';
  if (overlapping || gapMinutes < 0) {
    status = 'overlap';
  } else if (gapMinutes < walkMinutes) {
    status = 'impossible';
  } else if (spareMinutes <= 4 || (crossBuilding && spareMinutes <= 6)) {
    status = 'tight';
  }

  const obstacleLabel =
    route.obstaclesOnRoute.length > 0
      ? `via ${route.obstaclesOnRoute.join(' & ')}`
      : fromNodeId === toNodeId
      ? 'same room'
      : 'flat floor';

  const distanceLabel =
    route.totalFeet > 0 ? `~${route.totalFeet.toLocaleString()} ft` : 'same spot';

  let headline: string;
  let detail: string;

  if (status === 'overlap') {
    const overlapMins = Math.abs(gapMinutes);
    headline = `Time overlap (${overlapMins > 0 ? `${overlapMins} min` : 'same slot'})`;
    detail = `${earlier.room} and ${later.room} overlap · ${formatTimeRange(later.startTime, later.endTime)}.`;
  } else if (status === 'impossible') {
    const shortBy = walkMinutes - gapMinutes;
    headline = `Unreachable walk · ${shortBy} min short`;
    detail = `${gapMinutes} min gap for a ${walkMinutes} min walk (${distanceLabel}, ${obstacleLabel})${crossBuilding ? ' across buildings' : ''}.`;
  } else if (status === 'tight') {
    const actualSpare = Math.max(0, gapMinutes - walkMinutes);
    headline = `Tight walking buffer (${actualSpare} min spare)`;
    detail = `${gapMinutes} min gap · ${walkMinutes} min walk (${distanceLabel}, ${obstacleLabel})${crossBuilding ? ' between levels/buildings' : ''}.`;
  } else {
    const actualSpare = Math.max(0, gapMinutes - walkMinutes);
    headline =
      fromNodeId === toNodeId
        ? `Same room · ${gapMinutes} min break`
        : `${walkMinutes} min walk · ${actualSpare} min buffer`;
    detail = `${distanceLabel} (${obstacleLabel})${crossBuilding ? ' · crosses concourse' : ''}.`;
  }

  return {
    id: `${earlier.id}->${later.id}`,
    fromSession: earlier,
    toSession: later,
    fromNodeId,
    toNodeId,
    gapMinutes,
    walkMinutes,
    crowdBufferMinutes,
    requiredMinutes,
    spareMinutes,
    totalFeet: route.totalFeet,
    crossBuilding,
    obstacles: route.obstaclesOnRoute,
    status,
    headline,
    detail,
  };
}

function shareAffinity(target: ProgramSession, candidate: ProgramSession): number {
  let score = 0;
  if (target.track && candidate.track && target.track.toLowerCase() === candidate.track.toLowerCase()) {
    score += 3;
  }
  const targetAges = new Set(inferAgeGroupsForSession(target));
  for (const age of inferAgeGroupsForSession(candidate)) {
    if (targetAges.has(age)) score += 1;
  }
  if (inferMcCormickArea(target) === inferMcCormickArea(candidate)) {
    score += 1;
  }
  return score;
}

export function findSwapSuggestion(
  check: TransitCheck,
  allSessions: ProgramSession[],
  savedSessions: ProgramSession[],
  countsBySession: Record<string, number> = {}
): TransitSwapSuggestion | undefined {
  if (check.status === 'comfortable') return undefined;

  const savedIds = new Set(savedSessions.map((s) => s.id));
  const targetDay = normalizeDay(check.fromSession.day);

  const candidates = allSessions.filter((s) => {
    if (savedIds.has(s.id)) return false;
    if (normalizeDay(s.day) !== targetDay) return false;
    // Skip completely full sessions when recommending a swap
    const used = countsBySession[s.id] ?? 0;
    if (s.capacity > 0 && used >= s.capacity) return false;
    return true;
  });

  if (candidates.length === 0) return undefined;

  let best: { score: number; suggestion: TransitSwapSuggestion } | null = null;

  // Test replacing the later session (keeping earlier) AND replacing the earlier session (keeping later)
  const modes: Array<{ replace: 'later' | 'earlier' }> = [
    { replace: 'later' },
    { replace: 'earlier' },
  ];

  for (const mode of modes) {
    const removed = mode.replace === 'later' ? check.toSession : check.fromSession;
    const anchor = mode.replace === 'later' ? check.fromSession : check.toSession;
    const others = savedSessions.filter(
      (s) => s.id !== removed.id && normalizeDay(s.day) === targetDay
    );

    for (const candidate of candidates) {
      // Must not overlap any remaining saved session on the same day
      const causesOverlap = others.some((s) => sessionsOverlap(candidate, s));
      if (causesOverlap) continue;

      // Order candidate relative to anchor to check the new pair transit status
      const [first, second] = [anchor, candidate].sort(compareSessionsChronologically);
      const nextCheck = evaluateTransitPair(first, second);

      // Must strictly improve severity (or cut walking time substantially on tight/same-level)
      const severityGain =
        STATUS_SEVERITY[check.status] - STATUS_SEVERITY[nextCheck.status];
      const walkSaved = check.walkMinutes - nextCheck.walkMinutes;

      if (severityGain <= 0 && walkSaved < 3) continue;

      const affinity = shareAffinity(removed, candidate);
      const spareBonus = Math.min(12, Math.max(0, nextCheck.spareMinutes)) * 0.25;
      const score = severityGain * 10 + walkSaved * 0.8 + affinity * 1.4 + spareBonus;

      if (!best || score > best.score) {
        const bufferText =
          nextCheck.status === 'comfortable'
            ? `${Math.max(0, nextCheck.gapMinutes - nextCheck.walkMinutes)} min buffer`
            : `${nextCheck.walkMinutes} min walk`;
        const reason =
          nextCheck.fromNodeId === nextCheck.toNodeId
            ? `Same room as ${anchor.title} (${formatTimeRange(candidate.startTime, candidate.endTime)}) — zero rushed walk.`
            : `${nextCheck.walkMinutes} min walk from ${anchor.room} · ${bufferText}.`;

        best = {
          score,
          suggestion: {
            removeSessionId: removed.id,
            removeSessionTitle: removed.title,
            replacement: candidate,
            newWalkMinutes: nextCheck.walkMinutes,
            newGapMinutes: nextCheck.gapMinutes,
            newBufferMinutes: Math.max(0, nextCheck.gapMinutes - nextCheck.walkMinutes),
            newStatus: nextCheck.status,
            reason,
          },
        };
      }
    }
  }

  return best?.suggestion;
}

export interface ScheduleTransitAnalysis {
  checksByPairKey: Record<string, TransitCheck>;
  allChecks: TransitCheck[];
  overlapCount: number;
  impossibleCount: number;
  tightCount: number;
  issueCount: number;
}

export function analyzeDayTransit(
  daySessions: ProgramSession[],
  allSessions: ProgramSession[],
  allSavedSessions: ProgramSession[],
  countsBySession: Record<string, number> = {}
): TransitCheck[] {
  const sorted = [...daySessions].sort(compareSessionsChronologically);
  const checks: TransitCheck[] = [];

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const check = evaluateTransitPair(sorted[i], sorted[i + 1]);
    if (check.status !== 'comfortable') {
      check.swapSuggestion = findSwapSuggestion(
        check,
        allSessions,
        allSavedSessions,
        countsBySession
      );
    }
    checks.push(check);
  }

  return checks;
}

export function analyzeScheduleTransit(
  savedSessions: ProgramSession[],
  allSessions: ProgramSession[],
  countsBySession: Record<string, number> = {}
): ScheduleTransitAnalysis {
  const byDay = new Map<string, ProgramSession[]>();
  for (const s of savedSessions) {
    const key = normalizeDay(s.day);
    const list = byDay.get(key) ?? [];
    list.push(s);
    byDay.set(key, list);
  }

  const checksByPairKey: Record<string, TransitCheck> = {};
  const allChecks: TransitCheck[] = [];

  for (const group of byDay.values()) {
    const dayChecks = analyzeDayTransit(group, allSessions, savedSessions, countsBySession);
    for (const check of dayChecks) {
      checksByPairKey[check.id] = check;
      allChecks.push(check);
    }
  }

  const overlapCount = allChecks.filter((c) => c.status === 'overlap').length;
  const impossibleCount = allChecks.filter((c) => c.status === 'impossible').length;
  const tightCount = allChecks.filter((c) => c.status === 'tight').length;

  return {
    checksByPairKey,
    allChecks,
    overlapCount,
    impossibleCount,
    tightCount,
    issueCount: overlapCount + impossibleCount + tightCount,
  };
}

export interface CandidateTransitWarning {
  session: ProgramSession;
  check: TransitCheck;
}

/**
 * Checks a candidate session from the Program directory against the user's saved schedule,
 * returning both direct time overlaps AND tight/impossible back-to-back walks.
 */
export function checkCandidateTransit(
  candidate: ProgramSession,
  savedSessions: ProgramSession[]
): CandidateTransitWarning[] {
  const warnings: CandidateTransitWarning[] = [];
  const targetDay = normalizeDay(candidate.day);

  for (const saved of savedSessions) {
    if (saved.id === candidate.id) continue;
    if (normalizeDay(saved.day) !== targetDay) continue;

    const [first, second] = [saved, candidate].sort(compareSessionsChronologically);
    const check = evaluateTransitPair(first, second);

    // Flag overlaps immediately; flag tight/impossible only for immediate neighboring slots (<= 20 min gap)
    if (
      check.status === 'overlap' ||
      ((check.status === 'impossible' || check.status === 'tight') &&
        check.gapMinutes <= 20)
    ) {
      warnings.push({ session: saved, check });
    }
  }

  return warnings.sort(
    (a, b) => STATUS_SEVERITY[b.check.status] - STATUS_SEVERITY[a.check.status]
  );
}
