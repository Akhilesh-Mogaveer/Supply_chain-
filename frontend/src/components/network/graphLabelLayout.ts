export interface LabelCandidate {
  id: string;
  text: string;
  sx: number;
  sy: number;
  radius: number;
  priority: number;
  alpha: number;
}

export interface NodeCircleObstacle {
  id: string;
  sx: number;
  sy: number;
  radius: number;
}

export interface PlacedLabel {
  id: string;
  text: string;
  sx: number;
  sy: number;
  radius: number;
  textX: number;
  textY: number;
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  anchorX: number;
  anchorY: number;
  alpha: number;
  needsLeader: boolean;
}

interface LabelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

function boxesOverlap(a: LabelBox, b: LabelBox, gap = 3): boolean {
  return !(
    a.x + a.w + gap <= b.x ||
    b.x + b.w + gap <= a.x ||
    a.y + a.h + gap <= b.y ||
    b.y + b.h + gap <= a.y
  );
}

function boxCirclePenalty(box: LabelBox, circles: NodeCircleObstacle[], ownerId: string): number {
  let penalty = 0;
  for (const c of circles) {
    if (c.id === ownerId) continue;
    const nearestX = Math.max(box.x, Math.min(c.sx, box.x + box.w));
    const nearestY = Math.max(box.y, Math.min(c.sy, box.y + box.h));
    const dx = c.sx - nearestX;
    const dy = c.sy - nearestY;
    const padRadius = c.radius + 2.5;
    if (dx * dx + dy * dy <= padRadius * padRadius) {
      penalty += 1;
    }
  }
  return penalty;
}

const COMPASS_ANGLES = [
  0,
  Math.PI,
  -Math.PI / 4,
  Math.PI / 4,
  (-3 * Math.PI) / 4,
  (3 * Math.PI) / 4,
  -Math.PI / 2,
  Math.PI / 2,
  -Math.PI / 6,
  Math.PI / 6,
  (-5 * Math.PI) / 6,
  (5 * Math.PI) / 6,
];

/**
 * Resolve collision-free screen placements for visible node labels using
 * multi-direction anchors and radial escape rings without altering node positions.
 */
export function placeNonOverlappingLabels(
  candidates: LabelCandidate[],
  circles: NodeCircleObstacle[],
  viewportWidth: number,
  viewportHeight: number,
  measureText: (text: string) => number = (t) => t.length * 6.4
): PlacedLabel[] {
  const ordered = [...candidates].sort(
    (a, b) => b.priority - a.priority || a.id.localeCompare(b.id)
  );
  const placed: PlacedLabel[] = [];
  const placedBoxes: LabelBox[] = [];
  const boxH = 16;
  const padX = 4;

  for (const cand of ordered) {
    if (
      cand.sx < -40 ||
      cand.sx > viewportWidth + 40 ||
      cand.sy < -30 ||
      cand.sy > viewportHeight + 30
    ) {
      continue;
    }

    const textW = measureText(cand.text);
    const boxW = textW + padX * 2;
    const ringOffsets =
      cand.priority >= 2000
        ? [
            cand.radius + 5,
            cand.radius + 18,
            cand.radius + 34,
            cand.radius + 52,
            cand.radius + 72,
            cand.radius + 94,
          ]
        : [cand.radius + 5, cand.radius + 18, cand.radius + 34];

    let bestChoice: {
      box: LabelBox;
      anchorX: number;
      anchorY: number;
      cost: number;
      ringIdx: number;
    } | null = null;

    for (let ringIdx = 0; ringIdx < ringOffsets.length; ringIdx++) {
      const dist = ringOffsets[ringIdx];
      for (let angleIdx = 0; angleIdx < COMPASS_ANGLES.length; angleIdx++) {
        const theta = COMPASS_ANGLES[angleIdx];
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        const ax = cand.sx + cos * dist;
        const ay = cand.sy + sin * dist;

        let boxX: number;
        if (cos > 0.25) {
          boxX = ax;
        } else if (cos < -0.25) {
          boxX = ax - boxW;
        } else {
          boxX = ax - boxW / 2;
        }

        let boxY: number;
        if (sin < -0.45) {
          boxY = ay - boxH;
        } else if (sin > 0.45) {
          boxY = ay;
        } else {
          boxY = ay - boxH / 2;
        }

        const box: LabelBox = { x: boxX, y: boxY, w: boxW, h: boxH };
        if (
          box.x < 4 ||
          box.y < 4 ||
          box.x + box.w > viewportWidth - 4 ||
          box.y + box.h > viewportHeight - 4
        ) {
          continue;
        }

        const collides = placedBoxes.some((prev) => boxesOverlap(box, prev, 3));
        if (collides) continue;

        const circleHits = boxCirclePenalty(box, circles, cand.id);
        const cost = circleHits * 40 + ringIdx * 12 + angleIdx * 0.4;
        if (!bestChoice || cost < bestChoice.cost) {
          bestChoice = { box, anchorX: ax, anchorY: ay, cost, ringIdx };
          if (circleHits === 0 && ringIdx === 0) break;
        }
      }
      if (bestChoice && bestChoice.cost < 40 && bestChoice.ringIdx === ringIdx) {
        break;
      }
    }

    if (!bestChoice) {
      if (cand.priority < 2000) continue;
      const fallbackY = Math.max(4, Math.min(viewportHeight - boxH - 4, cand.sy - boxH / 2));
      const fallbackX = Math.max(4, Math.min(viewportWidth - boxW - 4, cand.sx + cand.radius + 6));
      bestChoice = {
        box: { x: fallbackX, y: fallbackY, w: boxW, h: boxH },
        anchorX: fallbackX,
        anchorY: fallbackY + boxH / 2,
        cost: 999,
        ringIdx: ringOffsets.length,
      };
    }

    const { box, anchorX, anchorY, ringIdx } = bestChoice;
    placedBoxes.push(box);
    placed.push({
      id: cand.id,
      text: cand.text,
      sx: cand.sx,
      sy: cand.sy,
      radius: cand.radius,
      textX: box.x + padX,
      textY: box.y + boxH - 4.5,
      boxX: box.x,
      boxY: box.y,
      boxW: box.w,
      boxH: box.h,
      anchorX,
      anchorY,
      alpha: cand.alpha,
      needsLeader: ringIdx > 0,
    });
  }

  return placed;
}
