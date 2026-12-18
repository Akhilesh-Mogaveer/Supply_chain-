export interface GlobeMotionState {
  autoSpinAngle: number;
  cloudDriftAngle: number;
  manualRotOffsetX: number;
  manualRotOffsetY: number;
  dragVelocityX: number;
  dragVelocityY: number;
  autoSpinBlend: number;
  smoothCursorX: number;
  smoothCursorY: number;
}

export interface GlobeMotionStepInput {
  dtMs: number;
  isDragging: boolean;
  reducedMotion: boolean;
  pointerOffset: { x: number; y: number };
}

export const INITIAL_GLOBE_ROTATION_Y = 1.82;
export const INITIAL_GLOBE_ROTATION_X = 0.24;
export const AUTO_SPIN_RAD_PER_MS = 0.00022;
export const CLOUD_DRIFT_RAD_PER_MS = 0.000065;

export function createInitialGlobeMotionState(): GlobeMotionState {
  return {
    autoSpinAngle: 0,
    cloudDriftAngle: 0,
    manualRotOffsetX: 0,
    manualRotOffsetY: 0,
    dragVelocityX: 0,
    dragVelocityY: 0,
    autoSpinBlend: 1,
    smoothCursorX: 0,
    smoothCursorY: 0,
  };
}

/**
 * Pure frame-step helper for the 3D Earth rotation state.
 * Keeps automatic rotation independent of cursor movement, smoothly blends back
 * into automatic spin after manual dragging, and respects `prefers-reduced-motion`.
 */
export function stepGlobeMotion(
  state: GlobeMotionState,
  input: GlobeMotionStepInput
): { targetRotationX: number; targetRotationY: number; blendFactor: number } {
  const dt = Math.max(0, Math.min(input.dtMs, 250));
  const dtSec = dt / 1000;

  if (input.isDragging) {
    state.autoSpinBlend = Math.max(0, state.autoSpinBlend - dtSec * 8);
  } else {
    const recovery = 1 - Math.exp(-2.8 * dtSec);
    state.autoSpinBlend += (1 - state.autoSpinBlend) * recovery;
    const motionScale = input.reducedMotion ? 0.75 : 1;
    state.autoSpinAngle += dt * AUTO_SPIN_RAD_PER_MS * motionScale * state.autoSpinBlend;

    if (!input.reducedMotion && Math.abs(state.dragVelocityY) > 1e-5) {
      state.manualRotOffsetY += state.dragVelocityY * (dt / 16.6667);
      state.dragVelocityY *= Math.exp(-4.5 * dtSec);
    } else {
      state.dragVelocityY = 0;
    }

    if (!input.reducedMotion && Math.abs(state.dragVelocityX) > 1e-5) {
      state.manualRotOffsetX = Math.max(
        -0.45,
        Math.min(0.45, state.manualRotOffsetX + state.dragVelocityX * (dt / 16.6667))
      );
      state.dragVelocityX *= Math.exp(-4.5 * dtSec);
    } else {
      state.dragVelocityX = 0;
    }

    // Gently relax vertical tilt offset back to natural axial tilt
    state.manualRotOffsetX *= Math.exp(-1.2 * dtSec);
  }

  // Cloud layer rotates continuously at an independent relative angular speed
  const cloudScale = input.reducedMotion ? 0.75 : 1;
  state.cloudDriftAngle += dt * CLOUD_DRIFT_RAD_PER_MS * cloudScale;

  const cursorTargetY = input.reducedMotion ? 0 : input.pointerOffset.x * 0.22;
  const cursorTargetX = input.reducedMotion ? 0 : input.pointerOffset.y * 0.14;
  const cursorBlend = input.reducedMotion ? 1 : 1 - Math.exp(-7 * dtSec);

  state.smoothCursorY += (cursorTargetY - state.smoothCursorY) * cursorBlend;
  state.smoothCursorX += (cursorTargetX - state.smoothCursorX) * cursorBlend;

  const targetRotationY =
    INITIAL_GLOBE_ROTATION_Y +
    state.autoSpinAngle +
    state.manualRotOffsetY +
    state.smoothCursorY;

  const targetRotationX =
    INITIAL_GLOBE_ROTATION_X + state.manualRotOffsetX + state.smoothCursorX;

  const blendFactor = input.isDragging
    ? Math.min(1, 1 - Math.exp(-22 * dtSec))
    : Math.min(1, 1 - Math.exp(-9 * dtSec));

  return { targetRotationX, targetRotationY, blendFactor };
}
