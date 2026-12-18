import { useEffect, useMemo, useRef, useState } from "react";
import { LocateFixed, ZoomIn, ZoomOut } from "lucide-react";
import type { GraphEdgeItem, GraphNodeItem } from "../../types/sccs";
import {
  placeNonOverlappingLabels,
  type LabelCandidate,
  type NodeCircleObstacle,
} from "./graphLabelLayout";

interface PositionedNode extends GraphNodeItem {
  x: number;
  y: number;
}

export interface SimulationOverlay {
  targetIds: Set<string>;
  directIds: Set<string>;
  indirectIds: Set<string>;
  unbufferedIds: Set<string>;
}

interface NetworkGraphCanvasProps {
  nodes: GraphNodeItem[];
  edges: GraphEdgeItem[];
  selectedCompanyId: string | null;
  onSelectCompany: (companyId: string) => void;
  simulationOverlay?: SimulationOverlay | null;
  highlightIds?: Set<string> | null;
  height?: number;
  variant?: "default" | "cosmic";
}

function categoryColor(cat: string | null): string {
  switch (cat) {
    case "Critical":
      return "#F43F5E";
    case "High":
      return "#F59E0B";
    case "Moderate":
      return "#2DD4BF";
    case "Low":
      return "#10B981";
    default:
      return "#64748B";
  }
}

function computeGraphLayout(
  nodes: GraphNodeItem[],
  edges: GraphEdgeItem[]
): Map<string, PositionedNode> {
  const count = nodes.length;
  const posMap = new Map<string, PositionedNode>();
  if (count === 0) return posMap;

  const sorted = [...nodes].sort(
    (a, b) =>
      (b.criticality_score ?? 0) - (a.criticality_score ?? 0) ||
      a.company_id.localeCompare(b.company_id)
  );

  const xs = new Float64Array(count);
  const ys = new Float64Array(count);
  const idToIdx = new Map<string, number>();

  for (let i = 0; i < count; i++) {
    const node = sorted[i];
    idToIdx.set(node.company_id, i);
    const angle = i * 2.399963229728653;
    const radius = node.total_degree === 0 ? 315 : 44 + Math.sqrt(i + 1) * 18.5;
    xs[i] = Math.cos(angle) * radius;
    ys[i] = Math.sin(angle) * radius;
  }

  const edgePairs: Array<[number, number]> = [];
  for (const e of edges) {
    const s = idToIdx.get(e.source_company_id);
    const t = idToIdx.get(e.target_company_id);
    if (s !== undefined && t !== undefined && s !== t) {
      edgePairs.push([s, t]);
    }
  }

  const iterations = Math.min(85, count > 180 ? 70 : 85);
  const k = Math.sqrt((640 * 500) / Math.max(count, 1)) * 0.72;
  const dx = new Float64Array(count);
  const dy = new Float64Array(count);

  for (let iter = 0; iter < iterations; iter++) {
    dx.fill(0);
    dy.fill(0);
    const temp = Math.max(1.2, 18 * (1 - iter / iterations));

    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const vx = xs[i] - xs[j];
        const vy = ys[i] - ys[j];
        const distSq = vx * vx + vy * vy + 0.01;
        if (distSq > 26000) continue;
        const dist = Math.sqrt(distSq);
        const force = (k * k) / dist;
        const fx = (vx / dist) * force * 0.36;
        const fy = (vy / dist) * force * 0.36;
        dx[i] += fx;
        dy[i] += fy;
        dx[j] -= fx;
        dy[j] -= fy;
      }
    }

    for (let e = 0; e < edgePairs.length; e++) {
      const [s, t] = edgePairs[e];
      const vx = xs[t] - xs[s];
      const vy = ys[t] - ys[s];
      const dist = Math.sqrt(vx * vx + vy * vy + 0.01);
      const force = (dist * dist) / Math.max(k * 1.45, 1);
      const fx = (vx / dist) * force * 0.14;
      const fy = (vy / dist) * force * 0.14;
      dx[s] += fx - 0.18;
      dy[s] += fy;
      dx[t] -= fx - 0.18;
      dy[t] -= fy;
    }

    for (let i = 0; i < count; i++) {
      dx[i] -= xs[i] * 0.032;
      dy[i] -= ys[i] * 0.032;
      const disp = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]);
      if (disp > 0) {
        const capped = Math.min(disp, temp);
        xs[i] += (dx[i] / disp) * capped;
        ys[i] += (dy[i] / disp) * capped;
      }
    }
  }

  for (let i = 0; i < count; i++) {
    const node = sorted[i];
    posMap.set(node.company_id, {
      ...node,
      x: xs[i],
      y: ys[i],
    });
  }
  return posMap;
}

export function NetworkGraphCanvas({
  nodes,
  edges,
  selectedCompanyId,
  onSelectCompany,
  simulationOverlay,
  highlightIds,
  height = 540,
  variant = "default",
}: NetworkGraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState(760);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; moved: boolean }>({
    x: 0,
    y: 0,
    moved: false,
  });
  const [hoveredNode, setHoveredNode] = useState<{
    node: PositionedNode;
    screenX: number;
    screenY: number;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const nextW = Math.round(entries[0]?.contentRect.width ?? 0);
      if (nextW > 0) {
        setViewportWidth((prev) => (prev === nextW ? prev : nextW));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 1.12 : 0.9;
      setZoom((prev) => Math.min(3.5, Math.max(0.45, prev * delta)));
    };
    canvas.addEventListener("wheel", onWheelNative, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheelNative);
  }, []);

  const layoutMap = useMemo(() => computeGraphLayout(nodes, edges), [nodes, edges]);

  const connectedToSelected = useMemo(() => {
    const set = new Set<string>();
    if (!selectedCompanyId) return set;
    set.add(selectedCompanyId);
    for (const e of edges) {
      if (e.source_company_id === selectedCompanyId) set.add(e.target_company_id);
      if (e.target_company_id === selectedCompanyId) set.add(e.source_company_id);
    }
    return set;
  }, [edges, selectedCompanyId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || viewportWidth || 760;
    const h = canvas.clientHeight || height;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(h * dpr);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, h);

    const cx = width / 2 + pan.x;
    const cy = h / 2 + pan.y;

    for (const edge of edges) {
      const src = layoutMap.get(edge.source_company_id);
      const dst = layoutMap.get(edge.target_company_id);
      if (!src || !dst) continue;

      const x1 = cx + src.x * zoom;
      const y1 = cy + src.y * zoom;
      const x2 = cx + dst.x * zoom;
      const y2 = cy + dst.y * zoom;

      let stroke =
        variant === "cosmic" ? "rgba(56, 189, 248, 0.28)" : "rgba(139, 155, 180, 0.22)";
      let lineWidth = variant === "cosmic" ? 0.95 : 0.85;

      if (simulationOverlay) {
        const srcIn =
          simulationOverlay.targetIds.has(src.company_id) ||
          simulationOverlay.directIds.has(src.company_id) ||
          simulationOverlay.indirectIds.has(src.company_id);
        const dstExposed =
          simulationOverlay.directIds.has(dst.company_id) ||
          simulationOverlay.indirectIds.has(dst.company_id);
        if (srcIn && dstExposed) {
          stroke = simulationOverlay.targetIds.has(src.company_id)
            ? "rgba(245, 158, 11, 0.78)"
            : "rgba(45, 212, 191, 0.62)";
          lineWidth = 1.45;
        } else {
          stroke = "rgba(71, 85, 105, 0.10)";
        }
      } else if (selectedCompanyId) {
        if (src.company_id === selectedCompanyId || dst.company_id === selectedCompanyId) {
          stroke =
            src.company_id === selectedCompanyId
              ? "rgba(245, 158, 11, 0.84)"
              : "rgba(45, 212, 191, 0.84)";
          lineWidth = 1.65;
        } else {
          stroke = "rgba(100, 116, 139, 0.08)";
        }
      }

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();

      if (lineWidth > 1.0 && zoom >= 0.65) {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const ax = x2 - Math.cos(angle) * 7;
        const ay = y2 - Math.sin(angle) * 7;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax - Math.cos(angle - 0.45) * 6, ay - Math.sin(angle - 0.45) * 6);
        ctx.lineTo(ax - Math.cos(angle + 0.45) * 6, ay - Math.sin(angle + 0.45) * 6);
        ctx.closePath();
        ctx.fillStyle = stroke;
        ctx.fill();
      }
    }

    const labelCandidates: LabelCandidate[] = [];
    const circleObstacles: NodeCircleObstacle[] = [];

    for (const node of layoutMap.values()) {
      const sx = cx + node.x * zoom;
      const sy = cy + node.y * zoom;

      let fill = categoryColor(node.criticality_category);
      let radius = 3.8 + Math.min(7, Math.sqrt(node.total_degree + 1) * 1.15);
      let alpha = 0.94;
      let stroke = "#070B12";
      let strokeW = 1.2;

      if (simulationOverlay) {
        if (simulationOverlay.targetIds.has(node.company_id)) {
          fill = "#F43F5E";
          radius = 10.5;
          stroke = "#FFF1F2";
          strokeW = 2.4;
        } else if (simulationOverlay.directIds.has(node.company_id)) {
          fill = "#F59E0B";
          radius = 7;
          stroke = simulationOverlay.unbufferedIds.has(node.company_id)
            ? "#FDA4AF"
            : "#10B981";
          strokeW = 1.8;
        } else if (simulationOverlay.indirectIds.has(node.company_id)) {
          fill = "#2DD4BF";
          radius = 6;
          stroke = simulationOverlay.unbufferedIds.has(node.company_id)
            ? "#FDA4AF"
            : "#10B981";
          strokeW = 1.6;
        } else {
          alpha = 0.15;
          radius = 3.4;
        }
      } else if (highlightIds && highlightIds.size > 0) {
        if (!highlightIds.has(node.company_id)) {
          alpha = 0.16;
        } else {
          radius += 1.5;
          stroke = "#F1F5F9";
        }
      } else if (selectedCompanyId && !connectedToSelected.has(node.company_id)) {
        alpha = 0.2;
      }

      if (node.company_id === selectedCompanyId) {
        stroke = "#F1F5F9";
        strokeW = 2.6;
        radius = Math.max(radius, 8.5);
        alpha = 1;
      }

      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = strokeW;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      if (alpha > 0.35) {
        circleObstacles.push({ id: node.company_id, sx, sy, radius });
      }

      const isFocused =
        node.company_id === selectedCompanyId ||
        hoveredNode?.node.company_id === node.company_id ||
        Boolean(simulationOverlay?.targetIds.has(node.company_id));
      const isCriticalHub = (node.criticality_score ?? 0) >= 62;
      const isZoomHub = zoom >= 1.25 && node.total_degree >= 8;

      if ((isFocused || isCriticalHub || isZoomHub) && alpha > 0.35) {
        labelCandidates.push({
          id: node.company_id,
          text: node.company_name,
          sx,
          sy,
          radius,
          priority: isFocused ? 3000 : isCriticalHub ? 2000 + (node.criticality_score ?? 0) : 1000 + node.total_degree,
          alpha,
        });
      }
      ctx.globalAlpha = 1;
    }

    ctx.font = "500 10.5px 'Public Sans', sans-serif";
    const placedLabels = placeNonOverlappingLabels(
      labelCandidates,
      circleObstacles,
      width,
      h,
      (t) => (typeof ctx.measureText === "function" ? ctx.measureText(t).width : t.length * 6.4)
    );

    for (const lbl of placedLabels) {
      ctx.globalAlpha = lbl.alpha;
      if (lbl.needsLeader) {
        const edgeX = Math.max(lbl.boxX, Math.min(lbl.sx, lbl.boxX + lbl.boxW));
        const edgeY = Math.max(lbl.boxY, Math.min(lbl.sy, lbl.boxY + lbl.boxH));
        const theta = Math.atan2(edgeY - lbl.sy, edgeX - lbl.sx);
        const startX = lbl.sx + Math.cos(theta) * (lbl.radius + 1.5);
        const startY = lbl.sy + Math.sin(theta) * (lbl.radius + 1.5);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(edgeX, edgeY);
        ctx.strokeStyle = "rgba(241, 245, 249, 0.28)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      if (typeof ctx.fillRect === "function") {
        ctx.fillStyle = "rgba(7, 11, 18, 0.84)";
        ctx.fillRect(lbl.boxX, lbl.boxY, lbl.boxW, lbl.boxH);
      }

      ctx.fillStyle = "#F1F5F9";
      ctx.fillText(lbl.text, lbl.textX, lbl.textY);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }, [
    layoutMap,
    edges,
    zoom,
    pan,
    selectedCompanyId,
    connectedToSelected,
    hoveredNode,
    simulationOverlay,
    highlightIds,
    height,
    viewportWidth,
    variant,
  ]);

  const findNodeAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const cx = rect.width / 2 + pan.x;
    const cy = rect.height / 2 + pan.y;

    let best: PositionedNode | null = null;
    let bestDist = 14;
    for (const node of layoutMap.values()) {
      const sx = cx + node.x * zoom;
      const sy = cy + node.y * zoom;
      const dist = Math.hypot(px - sx, py - sy);
      if (dist <= bestDist) {
        best = node;
        bestDist = dist;
      }
    }
    return best ? { node: best, screenX: px, screenY: py } : null;
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden rounded-xl border ${
        variant === "cosmic"
          ? "border-cyan-300/26 bg-[#041024]/48 backdrop-blur-md shadow-[inset_0_1px_0_rgba(165,243,252,0.12),inset_0_0_32px_rgba(14,165,233,0.06)]"
          : "border-seam bg-abyss"
      }`}
      style={{ height }}
    >
      {variant === "cosmic" ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 600 400"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        >
          <defs>
            <radialGradient id="sccs-radar-glow" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="rgba(56, 189, 248, 0.22)" />
              <stop offset="65%" stopColor="rgba(56, 189, 248, 0.04)" />
              <stop offset="100%" stopColor="rgba(2, 8, 22, 0)" />
            </radialGradient>
          </defs>
          <rect width="600" height="400" fill="url(#sccs-radar-glow)" />
          <circle
            cx="300"
            cy="200"
            r="96"
            fill="none"
            stroke="rgba(125, 211, 252, 0.28)"
            strokeWidth="0.8"
            strokeDasharray="3 5"
          />
          <circle
            cx="300"
            cy="200"
            r="164"
            fill="none"
            stroke="rgba(56, 189, 248, 0.22)"
            strokeWidth="0.8"
          />
          <line
            x1="40"
            y1="200"
            x2="560"
            y2="200"
            stroke="rgba(56, 189, 248, 0.14)"
            strokeWidth="0.7"
          />
          <line
            x1="300"
            y1="24"
            x2="300"
            y2="376"
            stroke="rgba(56, 189, 248, 0.14)"
            strokeWidth="0.7"
          />
        </svg>
      ) : null}

      <canvas
        ref={canvasRef}
        className="relative z-10 block h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive supply chain directed network graph canvas. Drag to pan, scroll or use zoom buttons, click a node to inspect."
        onMouseDown={(e) => {
          setDragging(true);
          dragStartRef.current = { x: e.clientX, y: e.clientY, moved: false };
        }}
        onMouseMove={(e) => {
          if (dragging) {
            const dx = e.clientX - dragStartRef.current.x;
            const dy = e.clientY - dragStartRef.current.y;
            if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
              dragStartRef.current.moved = true;
            }
            dragStartRef.current.x = e.clientX;
            dragStartRef.current.y = e.clientY;
            setPan((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
            return;
          }
          setHoveredNode(findNodeAt(e.clientX, e.clientY));
        }}
        onMouseUp={(e) => {
          setDragging(false);
          if (!dragStartRef.current.moved) {
            const hit = findNodeAt(e.clientX, e.clientY);
            if (hit) {
              onSelectCompany(hit.node.company_id);
            }
          }
        }}
        onMouseLeave={() => {
          setDragging(false);
          setHoveredNode(null);
        }}
      />

      <div className="absolute right-3 top-3 z-20 flex flex-col gap-1.5">
        <button
          type="button"
          aria-label="Zoom in network graph"
          onClick={() => setZoom((z) => Math.min(3.5, z * 1.2))}
          className={`grid h-8 w-8 place-items-center rounded-lg border transition-colors duration-150 ${
            variant === "cosmic"
              ? "border-cyan-300/28 bg-[#071936]/72 text-cyan-200 backdrop-blur-md hover:border-cyan-300/60 hover:text-white"
              : "border-seam-strong bg-basalt/95 text-[#A8B5C8] hover:border-white/25 hover:text-slate-100"
          }`}
        >
          <ZoomIn size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Zoom out network graph"
          onClick={() => setZoom((z) => Math.max(0.45, z * 0.85))}
          className={`grid h-8 w-8 place-items-center rounded-lg border transition-colors duration-150 ${
            variant === "cosmic"
              ? "border-cyan-300/28 bg-[#071936]/72 text-cyan-200 backdrop-blur-md hover:border-cyan-300/60 hover:text-white"
              : "border-seam-strong bg-basalt/95 text-[#A8B5C8] hover:border-white/25 hover:text-slate-100"
          }`}
        >
          <ZoomOut size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Reset network graph view"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className={`grid h-8 w-8 place-items-center rounded-lg border transition-colors duration-150 ${
            variant === "cosmic"
              ? "border-cyan-300/28 bg-[#071936]/72 text-cyan-200 backdrop-blur-md hover:border-cyan-300/60 hover:text-white"
              : "border-seam-strong bg-basalt/95 text-[#A8B5C8] hover:border-white/25 hover:text-slate-100"
          }`}
        >
          <LocateFixed size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      {hoveredNode ? (
        <div
          className="pointer-events-none absolute z-10 max-w-60 rounded-lg border border-seam-strong bg-abyss/95 px-3 py-2 text-xs"
          style={{
            left: Math.min(hoveredNode.screenX + 12, Math.max(12, viewportWidth - 252)),
            top: Math.max(12, hoveredNode.screenY - 12),
          }}
        >
          <div className="font-medium text-slate-100">
            {hoveredNode.node.company_name}{" "}
            <span className="font-mono text-[#7C8CA4]">({hoveredNode.node.company_id})</span>
          </div>
          <div className="text-xs text-[#7C8CA4]">
            {hoveredNode.node.sector ?? "Unknown sector"} · {hoveredNode.node.country ?? "—"}
          </div>
          <div className="mt-1 font-mono text-xs tabular-nums text-[#A8B5C8]">
            Suppliers {hoveredNode.node.in_degree} · Customers {hoveredNode.node.out_degree}
          </div>
          {hoveredNode.node.criticality_score !== null ? (
            <div className="font-mono text-xs tabular-nums text-slate-200">
              Criticality {hoveredNode.node.criticality_score.toFixed(1)} · Vuln{" "}
              {hoveredNode.node.vulnerability_score?.toFixed(1) ?? "—"}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
