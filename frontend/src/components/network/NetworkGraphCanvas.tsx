import { useEffect, useMemo, useRef, useState } from "react";
import { LocateFixed, ZoomIn, ZoomOut } from "lucide-react";
import type { GraphEdgeItem, GraphNodeItem } from "../../types/sccs";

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
}: NetworkGraphCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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
    const width = canvas.clientWidth || 760;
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

      let stroke = "rgba(139, 155, 180, 0.22)";
      let lineWidth = 0.85;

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

      const showLabel =
        node.company_id === selectedCompanyId ||
        hoveredNode?.node.company_id === node.company_id ||
        simulationOverlay?.targetIds.has(node.company_id) ||
        (zoom >= 1.2 && node.total_degree >= 8) ||
        (node.criticality_score ?? 0) >= 48;

      if (showLabel && alpha > 0.35) {
        ctx.font = "500 10.5px 'Public Sans', sans-serif";
        ctx.fillStyle = "#F1F5F9";
        ctx.fillText(node.company_name, sx + radius + 5, sy + 3.5);
      }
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
      className="relative w-full overflow-hidden rounded-lg border border-seam bg-[radial-gradient(circle_at_50%_45%,#0F172A_0%,#070B12_100%)]"
      style={{ height }}
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-grab active:cursor-grabbing"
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
        onWheel={(e) => {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 1.12 : 0.9;
          setZoom((prev) => Math.min(3.5, Math.max(0.45, prev * delta)));
        }}
      />

      <div className="absolute right-3 top-3 flex flex-col gap-1.5">
        <button
          type="button"
          aria-label="Zoom in network graph"
          onClick={() => setZoom((z) => Math.min(3.5, z * 1.2))}
          className="grid h-8 w-8 place-items-center rounded-md border border-seam-strong bg-basalt/90 text-slate-200 hover:border-teal-400/50 hover:text-teal-300"
        >
          <ZoomIn size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Zoom out network graph"
          onClick={() => setZoom((z) => Math.max(0.45, z * 0.85))}
          className="grid h-8 w-8 place-items-center rounded-md border border-seam-strong bg-basalt/90 text-slate-200 hover:border-teal-400/50 hover:text-teal-300"
        >
          <ZoomOut size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Reset network graph view"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className="grid h-8 w-8 place-items-center rounded-md border border-seam-strong bg-basalt/90 text-slate-200 hover:border-teal-400/50 hover:text-teal-300"
        >
          <LocateFixed size={15} aria-hidden="true" />
        </button>
      </div>

      {hoveredNode ? (
        <div
          className="pointer-events-none absolute z-10 max-w-60 rounded-md border border-seam-strong bg-abyss/95 px-3 py-2 text-xs shadow-xl"
          style={{
            left: Math.min(hoveredNode.screenX + 12, 460),
            top: Math.max(12, hoveredNode.screenY - 12),
          }}
        >
          <div className="font-semibold text-slate-100">
            {hoveredNode.node.company_name}{" "}
            <span className="font-mono text-teal-300">({hoveredNode.node.company_id})</span>
          </div>
          <div className="text-[11px] text-[#8B9BB4]">
            {hoveredNode.node.sector ?? "Unknown sector"} • {hoveredNode.node.country ?? "—"}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-200">
            Suppliers: {hoveredNode.node.in_degree} | Customers: {hoveredNode.node.out_degree}
          </div>
          {hoveredNode.node.criticality_score !== null ? (
            <div className="font-mono text-[11px] tabular-nums text-teal-200">
              Crit: {hoveredNode.node.criticality_score.toFixed(1)} | Vuln:{" "}
              {hoveredNode.node.vulnerability_score?.toFixed(1) ?? "—"}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
