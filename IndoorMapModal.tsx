import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Info,
  Loader2,
  LocateFixed,
  MessageSquare,
  Minus,
  Navigation,
  Plus,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {
  FLOOR_MAP_EDGES,
  FLOOR_MAP_HEIGHT,
  FLOOR_MAP_NODES,
  FLOOR_MAP_WIDTH,
  SELECTABLE_MAP_NODES,
  computeFloorRoute,
  getMapNode,
  type FloorMapNode,
  type MapCategoryFilter,
  type MapLandmarkIcon,
  type RouteAccessMode,
} from '../../shared/floorMap.ts';
import type { VoicePlayerController } from '../lib/tts.ts';

interface IndoorMapModalProps {
  open: boolean;
  initialFromNodeId: string;
  initialToNodeId: string;
  destinationTitle?: string;
  voicePlayer: VoicePlayerController;
  onClose: () => void;
  onAskSyncGuide?: (prompt: string) => void;
}

const MIN_ZOOM = 0.85;
const MAX_ZOOM = 3.0;

const CATEGORY_FILTERS: Array<{ id: MapCategoryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'halls', label: 'Halls' },
  { id: 'youth', label: 'Youth & Kids' },
  { id: 'rooms', label: 'S100–S106' },
  { id: 'services', label: 'Services' },
  { id: 'food', label: 'Food' },
  { id: 'restroom', label: 'Bathrooms' },
  { id: 'elevator', label: 'Elevators' },
  { id: 'escalator', label: 'Escalators' },
  { id: 'stairs', label: 'Stairs' },
];

const ROUTE_MODES: Array<{ id: RouteAccessMode; label: string }> = [
  { id: 'fastest', label: 'Fastest' },
  { id: 'elevator-only', label: 'Elevator / Stroller' },
  { id: 'no-escalators', label: 'No Escalators' },
  { id: 'no-stairs', label: 'No Stairs' },
];

const S5_ROOMS = [
  { label: 'S501', sub: 'A', x: 562, w: 34 },
  { label: 'S501', sub: 'BC', x: 597, w: 38 },
  { label: 'S501', sub: 'D', x: 636, w: 34 },
  { label: 'S502', sub: 'A', x: 671, w: 36 },
  { label: 'S502', sub: 'B', x: 708, w: 36 },
  { label: 'S503', sub: 'A', x: 745, w: 36 },
  { label: 'S503', sub: 'B', x: 782, w: 36 },
  { label: 'S504', sub: 'A', x: 819, w: 36 },
  { label: 'S504', sub: 'BC', x: 856, w: 40 },
  { label: 'S504', sub: 'D', x: 897, w: 34 },
  { label: 'S505', sub: 'A', x: 932, w: 34 },
  { label: 'S505', sub: 'B', x: 967, w: 34 },
];

const S4_ROOMS = [
  { label: 'S401', sub: 'A', x: 562, w: 33 },
  { label: 'S401', sub: 'BC', x: 596, w: 36 },
  { label: 'S401', sub: 'D', x: 633, w: 32 },
  { label: 'S402', sub: 'A', x: 666, w: 34 },
  { label: 'S402', sub: 'B', x: 701, w: 34 },
  { label: 'S403', sub: 'A', x: 736, w: 34 },
  { label: 'S403', sub: 'B', x: 771, w: 34 },
  { label: 'S404', sub: 'A', x: 806, w: 34 },
  { label: 'S404', sub: 'BC', x: 841, w: 38 },
  { label: 'S404', sub: 'D', x: 880, w: 32 },
  { label: 'S405', sub: 'A', x: 913, w: 32 },
  { label: 'S405', sub: 'B', x: 946, w: 32 },
  { label: 'VISTA', sub: 'S406', x: 979, w: 50 },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getMarkerStyle(icon?: MapLandmarkIcon): { bg: string; stroke: string } {
  switch (icon) {
    case 'food':
      return { bg: '#FFF1E0', stroke: '#C25E00' };
    case 'bazaar':
      return { bg: '#FCE8E3', stroke: '#B83D24' };
    case 'prayer':
      return { bg: '#E3F5F0', stroke: '#0B6E5C' };
    case 'youth':
    case 'kids':
      return { bg: '#E8F4E9', stroke: '#2B6E3A' };
    case 'info':
    case 'medical':
    case 'scooter':
    case 'lost':
    case 'nursing':
      return { bg: '#F3E8FF', stroke: '#6B21A8' };
    case 'restroom':
      return { bg: '#DBEAFE', stroke: '#1D4ED8' };
    case 'elevator':
      return { bg: '#FFE4E6', stroke: '#BE123C' };
    case 'escalator':
    case 'stairs':
      return { bg: '#F1F5F9', stroke: '#334155' };
    case 'hotel':
    case 'train':
    case 'parking':
      return { bg: '#FEE2E2', stroke: '#B91C1C' };
    default:
      return { bg: '#EBF4FB', stroke: '#1E4E79' };
  }
}

function MapPinGlyph({ icon, color }: { icon?: MapLandmarkIcon; color: string }) {
  switch (icon) {
    case 'food':
      return (
        <g stroke={color} strokeWidth="1.4" strokeLinecap="round" fill="none">
          <path d="M -3 -4.5 V 0 M -1 -4.5 V 0 M -2 0 V 4.5" />
          <path d="M 2.5 -4.5 C 3.8 -4.5 4 -1 2.5 -1 V 4.5" />
        </g>
      );
    case 'prayer':
      return (
        <path
          d="M 1.4 -4.5 A 4.5 4.5 0 1 0 1.4 4.5 A 3.4 3.4 0 1 1 1.4 -4.5 Z"
          fill={color}
        />
      );
    case 'restroom':
      return (
        <g fill={color}>
          <circle cx="-2.2" cy="-3.2" r="1.3" />
          <rect x="-3.4" y="-1.4" width="2.4" height="4.4" rx="0.7" />
          <circle cx="2.3" cy="-3.2" r="1.3" />
          <path d="M 2.3 -1.4 L 4.2 3 H 0.4 Z" />
        </g>
      );
    case 'elevator':
      return (
        <g stroke={color} strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="-4.2" y="-4.2" width="8.4" height="8.4" rx="1" />
          <path d="M -1.6 0.2 L -1.6 -2.4 M -2.8 -1.2 L -1.6 -2.5 L -0.4 -1.2" />
          <path d="M 1.6 -2.4 L 1.6 2 M 0.4 0.8 L 1.6 2.1 L 2.8 0.8" />
        </g>
      );
    case 'escalator':
      return (
        <g stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M -4.2 3.2 H -1.4 L 1.8 -1.4 H 4.2" />
          <path d="M 1.8 -4 H 4.2 V -1.6" />
        </g>
      );
    case 'stairs':
      return (
        <g stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M -4.4 3.6 H -2 V 1.2 H 0.4 V -1.2 H 2.8 V -3.6 H 4.6" />
        </g>
      );
    case 'medical':
      return (
        <path d="M 0 -4.2 V 4.2 M -4.2 0 H 4.2" stroke={color} strokeWidth="2.1" strokeLinecap="round" />
      );
    case 'info':
      return (
        <g fill={color}>
          <circle cx="0" cy="-3" r="1.2" />
          <rect x="-1" y="-0.6" width="2" height="4.8" rx="0.8" />
        </g>
      );
    case 'bazaar':
      return (
        <g stroke={color} strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M -4.4 -1 L -3.2 -4 H 3.2 L 4.4 -1 Z" />
          <path d="M -3.5 -1 V 4 H 3.5 V -1" />
        </g>
      );
    case 'youth':
      return <path d="M 0.5 -4.6 L -3.2 0.4 H 0 L -0.7 4.6 L 3.2 -0.6 H 0.2 Z" fill={color} />;
    case 'kids':
      return (
        <path
          d="M 0 -4.6 L 1.2 -1.4 L 4.6 -1.2 L 2 1 L 2.8 4.4 L 0 2.5 L -2.8 4.4 L -2 1 L -4.6 -1.2 L -1.2 -1.4 Z"
          fill={color}
        />
      );
    case 'hotel':
      return (
        <text y="3.5" textAnchor="middle" fill={color} fontSize="8.5" fontWeight="900">H</text>
      );
    case 'train':
      return (
        <g stroke={color} strokeWidth="1.3" fill="none">
          <rect x="-3.4" y="-4" width="6.8" height="6.6" rx="1.2" />
          <path d="M -3.2 4.5 L -1.6 2.6 M 3.2 4.5 L 1.6 2.6" strokeLinecap="round" />
        </g>
      );
    case 'scooter':
      return (
        <text y="3.5" textAnchor="middle" fill={color} fontSize="8.2" fontWeight="900">B</text>
      );
    case 'lost':
      return (
        <text y="3.5" textAnchor="middle" fill={color} fontSize="8.2" fontWeight="900">E</text>
      );
    default:
      return (
        <g stroke={color} strokeWidth="1.4" fill="none" strokeLinecap="round">
          <rect x="-3.8" y="-3.2" width="7.6" height="6.4" rx="1" />
          <line x1="-1.8" y1="-0.8" x2="1.8" y2="-0.8" />
          <line x1="-1.8" y1="1.4" x2="1.2" y2="1.4" />
        </g>
      );
  }
}

export function IndoorMapModal({
  open,
  initialFromNodeId,
  initialToNodeId,
  destinationTitle,
  voicePlayer,
  onClose,
  onAskSyncGuide,
}: IndoorMapModalProps) {
  const [fromId, setFromId] = useState<string>(initialFromNodeId || 'lobby_info');
  const [toId, setToId] = useState<string>(initialToNodeId || 'hall_b_bazaar');
  const [highlightedNodeId, setHighlightedNodeId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<MapCategoryFilter>('all');
  const [routeMode, setRouteMode] = useState<RouteAccessMode>('fastest');
  const [legendOpen, setLegendOpen] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const svgContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setFromId(initialFromNodeId || 'lobby_info');
      setToId(initialToNodeId || 'hall_b_bazaar');
      setHighlightedNodeId(null);
      setCategoryFilter('all');
      setRouteMode('fastest');
      setLegendOpen(false);
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  }, [open, initialFromNodeId, initialToNodeId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const route = useMemo(
    () => computeFloorRoute(fromId, toId, routeMode),
    [fromId, toId, routeMode]
  );

  const routeArrows = useMemo(() => {
    const arrows: Array<{ x: number; y: number; angle: number; key: string }> = [];
    for (let i = 0; i < route.pathNodes.length - 1; i += 1) {
      const a = route.pathNodes[i];
      const b = route.pathNodes[i + 1];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      if (dist < 62) continue;
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      arrows.push({
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        angle,
        key: `${a.id}-${b.id}`,
      });
    }
    return arrows;
  }, [route.pathNodes]);

  const fitToRoute = () => {
    if (route.pathNodes.length === 0) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const xs = route.pathNodes.map((n) => n.x);
    const ys = route.pathNodes.map((n) => n.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const spanX = Math.max(280, maxX - minX + 220);
    const spanY = Math.max(220, maxY - minY + 180);
    const nextZoom = clamp(Math.min(FLOOR_MAP_WIDTH / spanX, FLOOR_MAP_HEIGHT / spanY), 1, 2.1);
    setZoom(nextZoom);
    setPan({
      x: (FLOOR_MAP_WIDTH / 2 - cx) * 0.72,
      y: (FLOOR_MAP_HEIGHT / 2 - cy) * 0.72,
    });
  };

  const focusNode = (nodeId: string) => {
    const node = getMapNode(nodeId);
    setHighlightedNodeId(nodeId);
    setZoom((z) => Math.max(z, 1.55));
    setPan({
      x: (FLOOR_MAP_WIDTH / 2 - node.x) * 0.72,
      y: (FLOOR_MAP_HEIGHT / 2 - node.y) * 0.72,
    });
  };

  const handleSwapEndpoints = () => {
    const prevFrom = fromId;
    setFromId(toId);
    setToId(prevFrom);
    setHighlightedNodeId(null);
  };

  const handleNodeTap = (node: FloorMapNode) => {
    if (!node.selectable) return;
    if (node.id === toId) {
      focusNode(node.id);
      return;
    }
    setToId(node.id);
    setHighlightedNodeId(node.id);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, select')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current?.active || !svgContainerRef.current) return;
    const rect = svgContainerRef.current.getBoundingClientRect();
    const scaleX = FLOOR_MAP_WIDTH / Math.max(1, rect.width) / zoom;
    const scaleY = FLOOR_MAP_HEIGHT / Math.max(1, rect.height) / zoom;
    const dx = (e.clientX - dragRef.current.startX) * scaleX;
    const dy = (e.clientY - dragRef.current.startY) * scaleY;
    setPan({
      x: clamp(dragRef.current.origX + dx, -420, 420),
      y: clamp(dragRef.current.origY + dy, -300, 300),
    });
  };

  const handlePointerUp = () => {
    if (dragRef.current) dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.18 : -0.18;
    setZoom((z) => clamp(Number((z + delta).toFixed(2)), MIN_ZOOM, MAX_ZOOM));
  };

  if (!open) return null;

  const groupedNodes = SELECTABLE_MAP_NODES.reduce<Record<string, FloorMapNode[]>>((acc, node) => {
    if (!acc[node.building]) acc[node.building] = [];
    acc[node.building].push(node);
    return acc;
  }, {});

  const speakId = `map-route:${route.from.id}:${route.to.id}:${route.mode}`;
  const isSpeaking = voicePlayer.speakingId === speakId;
  const isLoadingSpeech = voicePlayer.loadingId === speakId;

  const pathNodeIdSet = new Set(route.pathNodes.map((n) => n.id));
  const highlightedNode = highlightedNodeId ? getMapNode(highlightedNodeId) : null;

  const viewBoxWidth = FLOOR_MAP_WIDTH / zoom;
  const viewBoxHeight = FLOOR_MAP_HEIGHT / zoom;
  const viewBoxX = (FLOOR_MAP_WIDTH - viewBoxWidth) / 2 - pan.x;
  const viewBoxY = (FLOOR_MAP_HEIGHT - viewBoxHeight) / 2 - pan.y;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="MASCON 2026 McCormick Place Multi-Level Venue Map"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex flex-col w-full h-full sm:h-[94dvh] sm:max-w-[1240px] sm:rounded-2xl bg-surface border border-line shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="px-3.5 sm:px-5 py-2.5 border-b border-line bg-surface space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0D7A67] text-white">
                <Navigation className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-semibold text-ink leading-tight truncate">
                  {destinationTitle ? `Route to ${destinationTitle}` : 'McCormick Place · MASCON 2026 Venue Map'}
                </h2>
                <p className="text-[11px] text-ink-muted truncate">
                  Multi-level official layout · Hall B, Hall A, Young Youth (S400/S500), Daycare, School, S100–S106 &amp; Hyatt
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                voicePlayer.stop();
                onClose();
              }}
              aria-label="Close venue map"
              className="min-h-[38px] min-w-[38px] rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
              <label className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 min-h-[38px] focus-within:border-accent focus-within:bg-surface transition-colors">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB] ring-2 ring-[#BFDBFE] shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-semibold text-ink-muted shrink-0">From</span>
                <select
                  value={fromId}
                  onChange={(e) => {
                    setFromId(e.target.value);
                    setHighlightedNodeId(null);
                  }}
                  aria-label="Starting location"
                  className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm font-medium text-ink focus:outline-none cursor-pointer"
                >
                  {Object.entries(groupedNodes).map(([building, nodes]) => (
                    <optgroup key={building} label={building}>
                      {nodes.map((node) => (
                        <option key={node.id} value={node.id}>
                          {node.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 min-h-[38px] focus-within:border-accent focus-within:bg-surface transition-colors">
                <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626] ring-2 ring-[#FECACA] shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-semibold text-ink-muted shrink-0">To</span>
                <select
                  value={toId}
                  onChange={(e) => {
                    setToId(e.target.value);
                    setHighlightedNodeId(null);
                  }}
                  aria-label="Destination"
                  className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm font-medium text-ink focus:outline-none cursor-pointer"
                >
                  {Object.entries(groupedNodes).map(([building, nodes]) => (
                    <optgroup key={building} label={building}>
                      {nodes.map((node) => (
                        <option key={node.id} value={node.id}>
                          {node.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            </div>

            <button
              type="button"
              onClick={handleSwapEndpoints}
              title="Swap start and destination"
              aria-label="Swap start and destination"
              className="min-h-[38px] min-w-[38px] rounded-xl border border-line bg-canvas text-ink-secondary hover:border-accent hover:text-accent flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted mr-1 shrink-0">
                Route:
              </span>
              {ROUTE_MODES.map((m) => {
                const active = routeMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setRouteMode(m.id)}
                    aria-pressed={active}
                    className={`min-h-[28px] px-2.5 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-accent border-accent text-white'
                        : 'bg-canvas border-line text-ink-secondary hover:border-accent/40 hover:text-accent'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted mr-1 shrink-0">
                Show:
              </span>
              {CATEGORY_FILTERS.map((f) => {
                const active = categoryFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCategoryFilter(f.id)}
                    aria-pressed={active}
                    className={`min-h-[28px] px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-ink border-ink text-white'
                        : 'bg-canvas border-line text-ink-secondary hover:border-ink/30 hover:text-ink'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Multi-Level Isometric Venue Map Canvas */}
        <div
          ref={svgContainerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className="relative flex-1 min-h-[300px] bg-[#FAF9F6] overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing"
        >
          {/* Floating ETA Pill */}
          <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 max-w-[80%]">
            <div className="rounded-xl bg-white/95 backdrop-blur-sm border border-line shadow-sm px-3 py-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0D9488]" aria-hidden="true" />
              <span className="font-mono-tabular text-xs sm:text-sm font-bold text-ink">
                {route.totalMinutes === 0 ? 'Here now' : `~${route.totalMinutes} min`}
              </span>
              {route.totalFeet > 0 && (
                <span className="font-mono-tabular text-[11px] text-ink-secondary">
                  · ~{route.totalFeet} ft
                </span>
              )}
              <span className="hidden sm:inline text-[11px] font-medium text-accent">
                · {route.accessibleNote}
              </span>
            </div>
          </div>

          {/* Toggleable Official Venue Directory Key */}
          <div className="absolute bottom-3 left-3 z-10 flex flex-col items-start gap-2">
            {legendOpen && (
              <div className="rounded-xl bg-white/98 backdrop-blur-sm border border-line shadow-xl p-3.5 text-[10px] text-ink grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5 max-w-[min(92vw,720px)] max-h-[42dvh] overflow-y-auto">
                <div className="space-y-1">
                  <p className="font-bold text-[10.5px] text-ink border-b border-line pb-0.5">Halls &amp; programs</p>
                  <p><span className="inline-block h-2 w-2 rounded-xs bg-[#0D7A67] mr-1.5" /><strong>Hall A</strong> · Prayer (S3)</p>
                  <p><span className="inline-block h-2 w-2 rounded-xs bg-[#C84C31] mr-1.5" /><strong>Hall B</strong> · Bazaar &amp; Stage (N3)</p>
                  <p><span className="inline-block h-2 w-2 rounded-xs bg-[#A8CBE8] mr-1.5" /><strong>Parallels &amp; Tracks</strong> · S100–S106</p>
                  <p><span className="inline-block h-2 w-2 rounded-xs bg-[#F4CE79] mr-1.5" /><strong>Young Youth</strong> · South L4 &amp; L5</p>
                  <p><span className="inline-block h-2 w-2 rounded-xs bg-[#97C99E] mr-1.5" /><strong>MUHSEN</strong> · N427 ABC</p>
                  <p><span className="inline-block h-2 w-2 rounded-xs bg-[#8EC4A8] mr-1.5" /><strong>Youth</strong> · N426 ABC</p>
                  <p><span className="inline-block h-2 w-2 rounded-xs bg-[#B6C7E8] mr-1.5" /><strong>Daycare</strong> · N226–N231</p>
                  <p><span className="inline-block h-2 w-2 rounded-xs bg-[#8DAFD6] mr-1.5" /><strong>School</strong> · N126–N140</p>
                </div>

                <div className="space-y-1">
                  <p className="font-bold text-[10.5px] text-ink border-b border-line pb-0.5">Services</p>
                  <p><strong>A</strong> · McCormick Info (Lobby L1)</p>
                  <p><strong>B</strong> · Scooter Rental (Main Ent. L1)</p>
                  <p><strong>C</strong> · First Aid (Level 2.5)</p>
                  <p><strong>D</strong> · Nursing Station (Level 2.5)</p>
                  <p><strong>E</strong> · Convention Info (Hall B · N3)</p>
                  <p><strong>F</strong> · Lost &amp; Found (Hall B · N3)</p>
                </div>

                <div className="space-y-1">
                  <p className="font-bold text-[10.5px] text-ink border-b border-line pb-0.5">Transportation &amp; Obstacles</p>
                  <p><strong>P</strong> · Parking Lot A</p>
                  <p><strong>H</strong> · Hyatt Hotel · Metra Train</p>
                  <p><span className="inline-block h-2 w-2 rounded-xs bg-[#BE123C] mr-1.5" /><strong>Elevator</strong> · Step-free L1–L5</p>
                  <p><span className="inline-block h-2 w-2 rounded-xs bg-[#475569] mr-1.5" /><strong>Escalator &amp; Stairs</strong> · Central spine</p>
                  <p><span className="inline-block h-2 w-2 rounded-xs bg-[#1D4ED8] mr-1.5" /><strong>Bathrooms</strong> · N3, N2, L2.5, S3</p>
                </div>

                <div className="space-y-1">
                  <p className="font-bold text-[10.5px] text-ink border-b border-line pb-0.5">Food outlets</p>
                  <p><strong>Hall B:</strong> Hello Shawarma, Food Concessions, Connie’s Pizza, Bawadi Restaurant</p>
                  <p><strong>Hyatt Hotel:</strong> Sixes &amp; Eights, Third Star, Arc Bar, Market</p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setLegendOpen((v) => !v)}
              className="min-h-[34px] px-3 py-1 rounded-xl bg-white/95 border border-line shadow-sm text-xs font-semibold text-ink hover:border-accent hover:text-accent inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Info className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>{legendOpen ? 'Hide Venue Key' : 'Venue Key'}</span>
            </button>
          </div>

          {/* Floating Zoom & Recenter */}
          <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={fitToRoute}
              title="Center on route"
              aria-label="Center on route"
              className="h-10 w-10 rounded-xl bg-white border border-line shadow-sm text-ink hover:border-accent hover:text-accent flex items-center justify-center cursor-pointer"
            >
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex flex-col rounded-xl bg-white border border-line shadow-sm overflow-hidden">
              <button
                type="button"
                onClick={() => setZoom((z) => clamp(Number((z + 0.3).toFixed(2)), MIN_ZOOM, MAX_ZOOM))}
                title="Zoom in"
                aria-label="Zoom in"
                className="h-10 w-10 text-ink hover:bg-surface-muted flex items-center justify-center cursor-pointer border-b border-line"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => clamp(Number((z - 0.3).toFixed(2)), MIN_ZOOM, MAX_ZOOM))}
                title="Zoom out"
                aria-label="Zoom out"
                className="h-10 w-10 text-ink hover:bg-surface-muted flex items-center justify-center cursor-pointer"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* ========== OFFICIAL-STYLE MULTI-LEVEL McCORMICK PLACE SVG ========== */}
          <svg
            viewBox={`${viewBoxX} ${viewBoxY} ${viewBoxWidth} ${viewBoxHeight}`}
            className="w-full h-full block"
            role="img"
            aria-label={`Multi-level McCormick Place venue map showing route from ${route.from.label} to ${route.to.label}`}
          >
            <defs>
              <filter id="plate-shadow" x="-5%" y="-5%" width="110%" height="118%">
                <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#1E293B" floodOpacity="0.12" />
              </filter>
              {/* Subtle Islamic geometric tile pattern for Hall A & Hall B */}
              <pattern id="hall-lattice" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M 14 0 L 28 14 L 14 28 L 0 14 Z" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.18" />
                <circle cx="14" cy="14" r="4" fill="none" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.16" />
              </pattern>
              <pattern id="esc-hatch" width="5" height="4" patternUnits="userSpaceOnUse">
                <rect width="5" height="4" fill="#E2E8F0" />
                <line x1="0" y1="2" x2="5" y2="2" stroke="#475569" strokeWidth="0.8" opacity="0.7" />
              </pattern>
            </defs>

            {/* Clean Venue Map Header Labels */}
            <text x="58" y="64" fill="#0F6B5C" fontSize="10" fontWeight="800" letterSpacing="1.6">
              VENUE MAP
            </text>
            <text x="58" y="92" fill="#11201C" fontSize="24" fontWeight="800" fontFamily="Georgia, serif">
              McCormick Place
            </text>
            <text x="530" y="54" fill="#1E293B" fontSize="13.5" fontWeight="800" textAnchor="middle">
              Young Youth
            </text>
            <text x="996" y="54" fill="#64748B" fontSize="10" fontWeight="700" textAnchor="end">
              South Level 4, Level 5
            </text>

            {/* ========== CENTRAL FLOOR CONCOURSE SLAB (subtle white architectural connectors) ========== */}
            <path
              d="M 390 120 L 590 120 L 660 440 L 720 620 L 380 620 L 365 440 Z"
              fill="#EAE8E3"
              stroke="#D1CEC7"
              strokeWidth="2"
              opacity="0.7"
            />

            {/* ========== VERTICAL ELEVATOR SHAFT (RED/ROSE ACCESSIBILITY SPINE L1–L5) ========== */}
            <rect
              x="396"
              y="72"
              width="28"
              height="480"
              rx="6"
              fill="#FFE4E6"
              stroke="#E11D48"
              strokeWidth="1.6"
              strokeDasharray="4 3"
              opacity="0.88"
            />
            <text
              x="410"
              y="366"
              fill="#BE123C"
              fontSize="7"
              fontWeight="800"
              letterSpacing="1.4"
              textAnchor="middle"
              transform="rotate(-90 410 366)"
            >
              ELEVATORS · L1 TO L5
            </text>

            {/* ========== ESCALATOR & STAIRS CENTRAL RAMPS ========== */}
            {[
              { y1: 96, y2: 170, label: 'L5↔L4' },
              { y1: 184, y2: 282, label: 'L4↔L3' },
              { y1: 304, y2: 412, label: 'L3↔L2.5' },
              { y1: 434, y2: 506, label: 'L2↔L1' },
            ].map((esc, i) => (
              <g key={`esc-ramp-${i}`}>
                <rect
                  x="484"
                  y={esc.y1}
                  width="32"
                  height={esc.y2 - esc.y1}
                  rx="4"
                  fill="url(#esc-hatch)"
                  stroke="#475569"
                  strokeWidth="1.4"
                />
                <line x1="500" y1={esc.y1} x2="500" y2={esc.y2} stroke="#334155" strokeWidth="1.1" />
                <text x="492" y={(esc.y1 + esc.y2) / 2 + 2} textAnchor="middle" fill="#1E293B" fontSize="6" fontWeight="900">▲</text>
                <text x="508" y={(esc.y1 + esc.y2) / 2 + 2} textAnchor="middle" fill="#1E293B" fontSize="6" fontWeight="900">▼</text>
                {/* Side Stairs shaft */}
                <rect
                  x="558"
                  y={esc.y1}
                  width="26"
                  height={esc.y2 - esc.y1}
                  rx="3"
                  fill="#FEF3C7"
                  stroke="#B45309"
                  strokeWidth="1.2"
                  opacity="0.88"
                />
              </g>
            ))}

            {/* ========== SOUTH LEVEL 5 · YOUNG YOUTH (GOLD ROOM ROW) ========== */}
            <g filter="url(#plate-shadow)">
              <rect x="556" y="66" width="452" height="58" rx="6" fill="#FDE6A6" stroke="#C59633" strokeWidth="1.8" />
              {S5_ROOMS.map((r) => (
                <g key={`s5-${r.label}-${r.sub}`}>
                  <rect x={r.x} y="71" width={r.w} height="48" rx="3" fill="#F7D57E" stroke="#C59633" strokeWidth="1" />
                  <text x={r.x + r.w / 2} y="92" textAnchor="middle" fill="#5A3E00" fontSize="7.4" fontWeight="800">{r.label}</text>
                  <text x={r.x + r.w / 2} y="104" textAnchor="middle" fill="#7A5600" fontSize="7" fontWeight="700">{r.sub}</text>
                </g>
              ))}
            </g>

            {/* ========== SOUTH LEVEL 4 · YOUNG YOUTH (GOLD ROOM ROW + VISTA S406) ========== */}
            <g filter="url(#plate-shadow)">
              <rect x="556" y="148" width="480" height="58" rx="6" fill="#FDE6A6" stroke="#C59633" strokeWidth="1.8" />
              {S4_ROOMS.map((r) => (
                <g key={`s4-${r.label}-${r.sub}`}>
                  <rect x={r.x} y="153" width={r.w} height="48" rx="3" fill="#F7D57E" stroke="#C59633" strokeWidth="1" />
                  <text x={r.x + r.w / 2} y="174" textAnchor="middle" fill="#5A3E00" fontSize="7.2" fontWeight="800">{r.label}</text>
                  <text x={r.x + r.w / 2} y="186" textAnchor="middle" fill="#7A5600" fontSize="6.8" fontWeight="700">{r.sub}</text>
                </g>
              ))}
            </g>

            {/* ========== NORTH LEVEL 4 · MUHSEN (N427 ABC) & YOUTH (N426 ABC) ========== */}
            <g filter="url(#plate-shadow)">
              <rect x="130" y="130" width="130" height="62" rx="6" fill="#A2CFA4" stroke="#3E7A48" strokeWidth="2" />
              <text x="195" y="156" textAnchor="middle" fill="#173D1E" fontSize="12" fontWeight="800">MUHSEN</text>
              <text x="195" y="172" textAnchor="middle" fill="#23542C" fontSize="8.8" fontWeight="700">N427 ABC</text>

              <rect x="266" y="130" width="120" height="62" rx="6" fill="#9BC9B1" stroke="#2D6E52" strokeWidth="2" />
              <text x="326" y="156" textAnchor="middle" fill="#123A2B" fontSize="12" fontWeight="800">Youth</text>
              <text x="326" y="172" textAnchor="middle" fill="#1D543E" fontSize="8.8" fontWeight="700">N426 ABC</text>
            </g>

            {/* ========== NORTH LEVEL 3 · HALL B (BAZAAR & MAIN STAGE — TERRACOTTA RED) ========== */}
            <g filter="url(#plate-shadow)">
              <rect x="66" y="228" width="320" height="134" rx="8" fill="#C84C31" stroke="#8C2B17" strokeWidth="2.4" />
              <rect x="66" y="228" width="320" height="134" rx="8" fill="url(#hall-lattice)" />
              {/* Extruded 3D bottom lip for authentic isometric look */}
              <rect x="66" y="346" width="320" height="16" rx="4" fill="#9A341E" opacity="0.88" />
              <text x="196" y="280" textAnchor="middle" fill="#FFFFFF" fontSize="22" fontWeight="800" fontFamily="Georgia, serif">
                Hall B
              </text>
              <text x="196" y="298" textAnchor="middle" fill="#FDE6DE" fontSize="10.2" fontWeight="700">
                Bazaar and Main Stage
              </text>
              <text x="196" y="357" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800" letterSpacing="0.8">
                North Level 3
              </text>

              {/* Bazaar Bathroom Bay (West wall inside Hall B) */}
              <rect x="76" y="292" width="44" height="44" rx="5" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="1.2" opacity="0.96" />
              <text x="98" y="330" textAnchor="middle" fill="#1E40AF" fontSize="6.5" fontWeight="800">WC</text>
            </g>

            {/* ========== SOUTH LEVEL 3 · HALL A (PRAYER — DEEP EMERALD TEAL) ========== */}
            <g filter="url(#plate-shadow)">
              <rect x="634" y="228" width="398" height="134" rx="8" fill="#0D7A67" stroke="#084E42" strokeWidth="2.4" />
              <rect x="634" y="228" width="398" height="134" rx="8" fill="url(#hall-lattice)" />
              <rect x="634" y="346" width="398" height="16" rx="4" fill="#095B4D" opacity="0.9" />
              <text x="820" y="280" textAnchor="middle" fill="#FFFFFF" fontSize="23" fontWeight="800" fontFamily="Georgia, serif">
                Hall A
              </text>
              <text x="820" y="299" textAnchor="middle" fill="#CCF3EA" fontSize="11" fontWeight="700">
                Prayer
              </text>
              <text x="820" y="357" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800" letterSpacing="0.8">
                South Level 3
              </text>
              {/* Wudu & Bathrooms bay (East wall inside Hall A) */}
              <rect x="942" y="294" width="76" height="44" rx="5" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="1.2" opacity="0.96" />
              <text x="980" y="332" textAnchor="middle" fill="#1E40AF" fontSize="6.5" fontWeight="800">WC &amp; WUDU</text>
            </g>

            {/* ========== NORTH LEVEL 2 · DAYCARE (N226–N231 — LAVENDER BLUE) ========== */}
            <g filter="url(#plate-shadow)">
              <rect x="118" y="388" width="234" height="72" rx="7" fill="#BCCDE9" stroke="#5372A6" strokeWidth="2" />
              <text x="220" y="422" textAnchor="middle" fill="#1E355A" fontSize="15" fontWeight="800">Daycare</text>
              <text x="220" y="440" textAnchor="middle" fill="#2E4C7D" fontSize="9" fontWeight="700">North Level 2 · (N226–N231)</text>
            </g>

            {/* ========== NORTH LEVEL 1 · SCHOOL (N126–N140 — STEEL BLUE) ========== */}
            <g filter="url(#plate-shadow)">
              <rect x="132" y="492" width="234" height="74" rx="7" fill="#9BBADE" stroke="#3F6291" strokeWidth="2" />
              <text x="234" y="528" textAnchor="middle" fill="#152E4D" fontSize="15" fontWeight="800">School</text>
              <text x="234" y="546" textAnchor="middle" fill="#22446E" fontSize="9" fontWeight="700">North Level 1 · (N126–N140)</text>
            </g>

            {/* ========== SOUTH LEVEL 1 · PARALLELS & TRACKS (S100–S106 — POWDER BLUE) ========== */}
            <g filter="url(#plate-shadow)">
              <text x="720" y="410" fill="#1E293B" fontSize="13.5" fontWeight="800">Parallels &amp; Tracks</text>
              <text x="720" y="424" fill="#64748B" fontSize="9" fontWeight="700">South Level 1 (S100–S106)</text>

              {/* Grand Ballroom S100BC & S100A */}
              <rect x="614" y="438" width="68" height="106" rx="5" fill="#B6D3EC" stroke="#4B7DA8" strokeWidth="1.8" />
              <text x="648" y="486" textAnchor="middle" fill="#173854" fontSize="8" fontWeight="800">Grand</text>
              <text x="648" y="496" textAnchor="middle" fill="#173854" fontSize="8" fontWeight="800">Ballroom</text>
              <text x="648" y="508" textAnchor="middle" fill="#1E4E79" fontSize="8" fontWeight="700">S100BC</text>

              <rect x="686" y="438" width="68" height="106" rx="5" fill="#B6D3EC" stroke="#4B7DA8" strokeWidth="1.8" />
              <text x="720" y="486" textAnchor="middle" fill="#173854" fontSize="8" fontWeight="800">Grand</text>
              <text x="720" y="496" textAnchor="middle" fill="#173854" fontSize="8" fontWeight="800">Ballroom</text>
              <text x="720" y="508" textAnchor="middle" fill="#1E4E79" fontSize="8" fontWeight="700">S100A</text>

              {/* S101 AB, S102 ABCD, S103 ABCD, S104 AB */}
              {[
                { label: 'S101', sub: 'AB', x: 760, w: 46, y: 438, h: 78 },
                { label: 'S102', sub: 'ABCD', x: 810, w: 50, y: 438, h: 78 },
                { label: 'S103', sub: 'ABCD', x: 864, w: 50, y: 438, h: 78 },
                { label: 'S104', sub: 'AB', x: 918, w: 48, y: 438, h: 78 },
                { label: 'S105', sub: 'AB', x: 970, w: 48, y: 468, h: 78 },
                { label: 'S106', sub: 'AB', x: 1022, w: 48, y: 506, h: 78 },
              ].map((rm) => (
                <g key={rm.label}>
                  <rect x={rm.x} y={rm.y} width={rm.w} height={rm.h} rx="4" fill="#A8CBE8" stroke="#4B7DA8" strokeWidth="1.6" />
                  <text x={rm.x + rm.w / 2} y={rm.y + rm.h / 2 - 2} textAnchor="middle" fill="#173854" fontSize="8" fontWeight="800">{rm.label}</text>
                  <text x={rm.x + rm.w / 2} y={rm.y + rm.h / 2 + 10} textAnchor="middle" fill="#1E4E79" fontSize="7" fontWeight="700">{rm.sub}</text>
                </g>
              ))}
            </g>

            {/* ========== BOTTOM LOBBY, MAIN ENTRANCE, GATE 3 & HYATT HOTEL ========== */}
            <g filter="url(#plate-shadow)">
              {/* Hyatt Hotel Connector */}
              <rect x="278" y="592" width="136" height="84" rx="8" fill="#EAE6DE" stroke="#9C9588" strokeWidth="2" />
              <text x="346" y="630" textAnchor="middle" fill="#334155" fontSize="13.5" fontWeight="800">Hyatt</text>
              <text x="346" y="646" textAnchor="middle" fill="#334155" fontSize="13.5" fontWeight="800">Hotel</text>
              <text x="346" y="664" textAnchor="middle" fill="#64748B" fontSize="6.8" fontWeight="700">6s &amp; 8s · Third Star · Market</text>

              {/* McCormick Place Main Lobby & Gate 3 */}
              <rect x="444" y="556" width="290" height="106" rx="10" fill="#F1F0EC" stroke="#B6B3A9" strokeWidth="2" />
              <text x="588" y="580" textAnchor="middle" fill="#334155" fontSize="11.5" fontWeight="800">McCormick Place Lobby</text>
              <text x="642" y="646" textAnchor="middle" fill="#475569" fontSize="9.5" fontWeight="800">Gate 3</text>
              <text x="588" y="680" textAnchor="middle" fill="#11201C" fontSize="11.5" fontWeight="800">
                McCormick Place Main Entrance
              </text>
            </g>

            {/* ========== DARK-SLATE LEVEL PILLS ALONG THE SPINE ========== */}
            {[
              { label: 'Level 5', x: 454, y: 90 },
              { label: 'Level 4', x: 454, y: 176 },
              { label: 'Level 3', x: 454, y: 292 },
              { label: 'Level 2.5', x: 526, y: 454 },
              { label: 'Level 2', x: 356, y: 472 },
              { label: 'Level 1', x: 586, y: 616 },
            ].map((lv) => (
              <g key={lv.label} transform={`translate(${lv.x}, ${lv.y})`}>
                <rect x="-25" y="-9" width="50" height="18" rx="9" fill="#1E293B" />
                <text y="3" textAnchor="middle" fill="#FFFFFF" fontSize="7.4" fontWeight="800">
                  {lv.label}
                </text>
              </g>
            ))}

            {/* ========== SUBTLE WALKABLE CONNECTOR GRAPH ========== */}
            <g fill="none" stroke="#94A3B8" strokeWidth="2.5" strokeDasharray="3 5" opacity="0.45">
              {FLOOR_MAP_EDGES.map((edge, idx) => {
                const a = getMapNode(edge.from);
                const b = getMapNode(edge.to);
                return <line key={`conn-${idx}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
              })}
            </g>

            {/* ========== ACTIVE ANIMATED ROUTE LINE ========== */}
            {route.pathNodes.length > 1 && (
              <g>
                <path
                  d={route.svgPath}
                  fill="none"
                  stroke="#0F6B5C"
                  strokeOpacity="0.24"
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={route.svgPath}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={route.svgPath}
                  fill="none"
                  stroke="#0D9488"
                  strokeWidth="6.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={route.svgPath}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="map-route-animated"
                  opacity="0.95"
                />
                {routeArrows.map((arrow) => (
                  <g
                    key={arrow.key}
                    transform={`translate(${arrow.x}, ${arrow.y}) rotate(${arrow.angle})`}
                    pointerEvents="none"
                  >
                    <path d="M -4 -4 L 4 0 L -4 4 Z" fill="#FFFFFF" stroke="#0F6B5C" strokeWidth="0.9" />
                  </g>
                ))}
              </g>
            )}

            {/* ========== INTERACTIVE ROOM, SERVICE, OBSTACLE & TRANSIT PINS ========== */}
            {FLOOR_MAP_NODES.map((node) => {
              if (!node.selectable) return null;
              const isFrom = node.id === route.from.id;
              const isTo = node.id === route.to.id;
              const isOnPath = pathNodeIdSet.has(node.id);
              const isHighlighted = node.id === highlightedNodeId;
              const matchesFilter = categoryFilter !== 'all' && node.category === categoryFilter;
              const dimmed = categoryFilter !== 'all' && !matchesFilter && !isFrom && !isTo;
              const style = getMarkerStyle(node.icon);

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  opacity={dimmed ? 0.3 : 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNodeTap(node);
                  }}
                  style={{ cursor: 'pointer', transition: 'opacity 180ms ease' }}
                  role="button"
                  tabIndex={0}
                  aria-label={`Route to ${node.label}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleNodeTap(node);
                    }
                  }}
                >
                  {(isHighlighted || matchesFilter) && (
                    <circle
                      r={matchesFilter ? 21 : 24}
                      fill={matchesFilter ? '#0D9488' : '#F59E0B'}
                      opacity={matchesFilter ? 0.28 : 0.3}
                    />
                  )}

                  {!isFrom && !isTo && (
                    <>
                      <circle
                        r={isOnPath || matchesFilter ? 13.5 : 11.5}
                        fill={style.bg}
                        stroke={isOnPath ? '#0D9488' : matchesFilter ? '#0F6B5C' : style.stroke}
                        strokeWidth={isOnPath || matchesFilter ? 2.4 : 1.7}
                      />
                      <MapPinGlyph icon={node.icon} color={style.stroke} />
                    </>
                  )}

                  {!isTo && (isFrom || isOnPath || isHighlighted || matchesFilter || node.kind === 'destination') && (
                    <g transform="translate(0, 21)">
                      <rect
                        x={-(node.shortLabel.length * 2.9 + 8)}
                        y="-8"
                        width={node.shortLabel.length * 5.8 + 16}
                        height="14.5"
                        rx="5"
                        fill={isFrom ? '#1D4ED8' : isOnPath ? '#0F6B5C' : '#FFFFFF'}
                        fillOpacity={isFrom || isOnPath ? 0.96 : 0.92}
                        stroke={isFrom ? '#1D4ED8' : isOnPath ? '#0F6B5C' : '#CBD5D0'}
                        strokeWidth="0.9"
                      />
                      <text
                        y="2.5"
                        textAnchor="middle"
                        fill={isFrom || isOnPath ? '#FFFFFF' : '#11201C'}
                        fontSize="7.8"
                        fontWeight="700"
                      >
                        {node.shortLabel}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* ========== PULSING BLUE "YOU ARE HERE" DOT ========== */}
            <g transform={`translate(${route.from.x}, ${route.from.y})`} pointerEvents="none">
              <circle r="13" fill="#2563EB" className="map-pulse-ring" />
              <circle r="10.5" fill="#FFFFFF" filter="url(#plate-shadow)" />
              <circle r="7.2" fill="#2563EB" />
            </g>

            {/* ========== BOLD RED TEARDROP DESTINATION PIN ========== */}
            <g transform={`translate(${route.to.x}, ${route.to.y})`} pointerEvents="none">
              <ellipse cx="0" cy="3" rx="8" ry="3.5" fill="#11201C" opacity="0.22" />
              <path
                d="M 0 2 C -9.5 -10.5 -15 -17 -15 -25 A 15 15 0 1 1 15 -25 C 15 -17 9.5 -10.5 0 2 Z"
                fill="#DC2626"
                stroke="#FFFFFF"
                strokeWidth="2.4"
              />
              <circle cx="0" cy="-25" r="5.5" fill="#FFFFFF" />
              <g transform="translate(0, 21)">
                <rect
                  x={-(route.to.shortLabel.length * 3.5 + 11)}
                  y="-9"
                  width={route.to.shortLabel.length * 7 + 22}
                  height="18"
                  rx="7"
                  fill="#DC2626"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <text
                  y="3.5"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="9.6"
                  fontWeight="800"
                >
                  {route.to.shortLabel}
                </text>
              </g>
            </g>
          </svg>
        </div>

        {/* Bottom Step-by-Step Sheet */}
        <div className="border-t border-line bg-surface px-4 sm:px-5 py-3 space-y-2 max-h-[34dvh] sm:max-h-[205px] overflow-y-auto shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-ink truncate">
                {route.to.label}{' '}
                <span className="font-normal text-ink-muted">· {route.to.levelLabel}</span>
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-secondary">
                <span className="truncate">
                  {highlightedNode?.visualCue ??
                    route.to.visualCue ??
                    'Tap any step below to zoom & highlight that landmark on the map.'}
                </span>
                {route.nearbyBathroom && (
                  <span className="inline-flex items-center rounded bg-[#DBEAFE] px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8] whitespace-nowrap">
                    {route.nearbyBathroom}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void voicePlayer.speak(speakId, route.spokenText)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  isSpeaking || isLoadingSpeech
                    ? 'bg-ink border-ink text-white'
                    : 'bg-accent border-accent text-white hover:bg-accent-hover'
                }`}
              >
                {isLoadingSpeech ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Loading…</span>
                  </>
                ) : isSpeaking ? (
                  <>
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Speak Route</span>
                  </>
                )}
              </button>

              {onAskSyncGuide && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAskSyncGuide(
                      `Give me super simple directions from ${route.from.label} to ${route.to.label} using the real MASCON levels and landmarks.`
                    );
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-line bg-canvas text-ink text-xs font-semibold hover:border-accent hover:text-accent inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Ask Sync Guide</span>
                </button>
              )}
            </div>
          </div>

          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {route.steps.map((step, idx) => {
              const active = highlightedNodeId === step.nodeId;
              return (
                <li key={`${step.nodeId}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => focusNode(step.nodeId)}
                    className={`w-full text-left rounded-xl border px-3 py-2 flex items-start gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-accent bg-accent-soft/70 text-ink'
                        : 'border-line bg-canvas hover:border-accent/40 text-ink'
                    }`}
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-mono-tabular font-bold text-white">
                      {idx + 1}
                    </span>
                    <span className="text-xs leading-snug">
                      {step.instruction}
                      {step.obstacle && (
                        <span
                          className={`ml-1.5 inline-block rounded px-1.5 py-0.2 text-[9.5px] font-bold uppercase tracking-wide align-middle ${
                            step.obstacle === 'elevator'
                              ? 'bg-[#FFE4E6] text-[#BE123C]'
                              : step.obstacle === 'stairs'
                              ? 'bg-warn-soft text-warn'
                              : 'bg-surface-muted text-ink-secondary'
                          }`}
                        >
                          {step.obstacle}
                        </span>
                      )}
                      {step.feetFromPrev ? (
                        <span className="ml-1 font-mono-tabular text-[10px] text-ink-muted">
                          (~{step.feetFromPrev} ft)
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {voicePlayer.lastTargetId === speakId && voicePlayer.statusNotice && (
            <p role="status" className="text-[11px] text-warn">
              {voicePlayer.statusNotice}
            </p>
          )}
          {voicePlayer.lastTargetId === speakId && voicePlayer.error && (
            <p role="alert" className="text-[11px] text-danger">
              {voicePlayer.error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
