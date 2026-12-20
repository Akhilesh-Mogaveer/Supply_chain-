import { useEffect, useMemo, useRef, useState } from "react";
import { LocateFixed, ZoomIn, ZoomOut } from "lucide-react";
import {
  NB_RISK_COLORS,
  NB_THEME,
  getRiskCategoryColor,
} from "../../constants/theme";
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
  variant?: "default" | "cosmic" | "executive";
  transparentBackground?: boolean;
}

function categoryColor(cat: string | null): string {
  return getRiskCategoryColor(cat ?? undefined);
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

    const rootStyle =
      typeof window !== "undefined" && typeof getComputedStyle === "function"
        ? getComputedStyle(document.documentElement)
        : null;
    const paperColor = rootStyle?.getPropertyValue("--paper").trim() || NB_THEME.paper;
    const accent2Color = rootStyle?.getPropertyValue("--accent-2").trim() || NB_THEME.accent2;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, h);
    if (typeof ctx.fillRect === "function") {
      ctx.fillStyle = paperColor;
      ctx.fillRect(0, 0, width, h);
    }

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

      let stroke = "rgba(17, 17, 17, 0.22)";
      let lineWidth = 1;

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
            ? "rgba(255, 159, 28, 0.9)"
            : "rgba(77, 157, 255, 0.75)";
          lineWidth = simulationOverlay.targetIds.has(src.company_id) ? 2 : 1.6;
        } else {
          stroke = "rgba(17, 17, 17, 0.06)";
        }
      } else if (selectedCompanyId) {
        if (src.company_id === selectedCompanyId || dst.company_id === selectedCompanyId) {
          stroke =
            src.company_id === selectedCompanyId
              ? "rgba(255, 159, 28, 0.95)"
              : "rgba(77, 157, 255, 0.95)";
          lineWidth = 2.5;
        } else {
          stroke = "rgba(17, 17, 17, 0.06)";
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
      if ((node.criticality_score ?? 0) >= 62) {
        radius += 2;
      }
      let alpha = 1;
      const stroke = NB_THEME.ink;
      let strokeW = 2;
      let isExposedSimNode = false;
      let isUnbufferedSimNode = false;

      if (simulationOverlay) {
        if (simulationOverlay.targetIds.has(node.company_id)) {
          fill = NB_RISK_COLORS.critical;
          radius = 10.5;
          strokeW = 3.5;
        } else if (simulationOverlay.directIds.has(node.company_id)) {
          fill = NB_RISK_COLORS.high;
          radius = 7;
          strokeW = 2;
          isExposedSimNode = true;
          isUnbufferedSimNode = simulationOverlay.unbufferedIds.has(node.company_id);
        } else if (simulationOverlay.indirectIds.has(node.company_id)) {
          fill = NB_RISK_COLORS.moderate;
          radius = 6;
          strokeW = 2;
          isExposedSimNode = true;
          isUnbufferedSimNode = simulationOverlay.unbufferedIds.has(node.company_id);
        } else {
          alpha = 0.25;
          radius = 3.4;
        }
      } else if (highlightIds && highlightIds.size > 0) {
        if (!highlightIds.has(node.company_id)) {
          alpha = 0.25;
        } else {
          radius += 1.5;
          strokeW = 2.5;
        }
      } else if (selectedCompanyId && !connectedToSelected.has(node.company_id)) {
        alpha = 0.25;
      }

      const isSelected = node.company_id === selectedCompanyId;
      if (isSelected) {
        strokeW = 3.5;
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

      if (isExposedSimNode) {
        ctx.beginPath();
        ctx.arc(sx, sy, radius + 3.5, 0, Math.PI * 2);
        ctx.lineWidth = 3;
        if (isUnbufferedSimNode) {
          if (typeof ctx.setLineDash === "function") ctx.setLineDash([4, 3]);
          ctx.strokeStyle = NB_THEME.ink;
        } else {
          ctx.strokeStyle = NB_RISK_COLORS.low;
        }
        ctx.stroke();
        if (isUnbufferedSimNode && typeof ctx.setLineDash === "function") {
          ctx.setLineDash([]);
        }
      }

      if (isSelected) {
        ctx.beginPath();
        ctx.arc(sx, sy, radius + 4, 0, Math.PI * 2);
        ctx.lineWidth = 3;
        ctx.strokeStyle = accent2Color;
        ctx.stroke();
      }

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

    ctx.font = "700 11px 'JetBrains Mono', 'Inter', monospace";
    const placedLabels = placeNonOverlappingLabels(
      labelCandidates,
      circleObstacles,
      width,
      h,
      (t) => (typeof ctx.measureText === "function" ? ctx.measureText(t).width : t.length * 6.8)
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
        ctx.strokeStyle = "rgba(17, 17, 17, 0.45)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      if (typeof ctx.fillRect === "function") {
        ctx.fillStyle = NB_THEME.surface;
        ctx.strokeStyle = NB_THEME.ink;
        ctx.lineWidth = 2;
        if (typeof ctx.roundRect === "function") {
          ctx.beginPath();
          ctx.roundRect(lbl.boxX, lbl.boxY, lbl.boxW, lbl.boxH, 3);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillRect(lbl.boxX, lbl.boxY, lbl.boxW, lbl.boxH);
          if (typeof ctx.strokeRect === "function") {
            ctx.strokeRect(lbl.boxX, lbl.boxY, lbl.boxW, lbl.boxH);
          }
        }
      }

      ctx.fillStyle = NB_THEME.ink;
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
      className="nb-well relative w-full overflow-hidden"
      style={{ height }}
    >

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
          className="nb-button grid h-8 w-8 place-items-center !bg-[var(--surface)] hover:!bg-[var(--accent)]"
        >
          <ZoomIn size={16} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Zoom out network graph"
          onClick={() => setZoom((z) => Math.max(0.45, z * 0.85))}
          className="nb-button grid h-8 w-8 place-items-center !bg-[var(--surface)] hover:!bg-[var(--accent)]"
        >
          <ZoomOut size={16} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Reset network graph view"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className="nb-button grid h-8 w-8 place-items-center !bg-[var(--surface)] hover:!bg-[var(--accent)]"
        >
          <LocateFixed size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      {hoveredNode ? (
        <div
          className="nb-panel-alt pointer-events-none absolute z-20 max-w-60 px-3 py-2 text-xs text-[var(--ink)]"
          style={{
            left: Math.min(hoveredNode.screenX + 12, Math.max(12, viewportWidth - 252)),
            top: Math.max(12, hoveredNode.screenY - 12),
          }}
        >
          <div className="font-bold text-[var(--ink)]">
            {hoveredNode.node.company_name}{" "}
            <span className="font-mono font-medium text-[var(--ink-muted)]">
              ({hoveredNode.node.company_id})
            </span>
          </div>
          <div className="text-xs text-[var(--ink-soft)]">
            {hoveredNode.node.sector ?? "Unknown sector"} · {hoveredNode.node.country ?? "—"}
          </div>
          <div className="mt-1 font-mono text-xs tabular-nums text-[var(--ink-soft)]">
            Suppliers {hoveredNode.node.in_degree} · Customers {hoveredNode.node.out_degree}
          </div>
          {hoveredNode.node.criticality_score !== null ? (
            <div className="font-mono text-xs font-bold tabular-nums text-[var(--ink)]">
              Criticality {hoveredNode.node.criticality_score.toFixed(1)} · Vuln{" "}
              {hoveredNode.node.vulnerability_score?.toFixed(1) ?? "—"}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
