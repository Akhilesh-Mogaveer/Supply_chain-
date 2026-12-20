import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  VERIFIED_GLOBE_ARCS,
  VERIFIED_GLOBE_NODES,
  type GlobeCategory,
} from "../../data/verifiedGlobeNodes";
import { useMotionCapabilities } from "./useMotionCapabilities";
import {
  INITIAL_GLOBE_ROTATION_X,
  INITIAL_GLOBE_ROTATION_Y,
  createInitialGlobeMotionState,
  stepGlobeMotion,
} from "./globeMotion";

interface GlobeEarthCanvasProps {
  activeCategory: GlobeCategory | null;
  pointerOffset: { x: number; y: number };
  onHoverNode?: (label: string | null) => void;
}

const GLOBE_RADIUS = 1.0;

function latLonToVector3(latDeg: number, lonDeg: number, radius: number): THREE.Vector3 {
  const phi = (90 - latDeg) * (Math.PI / 180);
  const theta = (lonDeg + 180) * (Math.PI / 180);
  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

/**
 * Real interactive 3D Earth powered by Three.js WebGL.
 * Uses locally hosted textures in `frontend/public/textures/`, animates verified
 * SCCS supply arcs and orbital rings, responds smoothly to pointer movement/drag,
 * and cleans up all GPU buffers/textures on unmount.
 */
function supportsWebGLContext(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const testCanvas = document.createElement("canvas");
    const gl =
      testCanvas.getContext("webgl2") ||
      testCanvas.getContext("webgl") ||
      testCanvas.getContext("experimental-webgl");
    return Boolean(gl && typeof (gl as WebGLRenderingContext).getExtension === "function");
  } catch {
    return false;
  }
}

export default function GlobeEarthCanvas({
  activeCategory,
  pointerOffset,
  onHoverNode,
}: GlobeEarthCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { reducedMotion } = useMotionCapabilities();
  const [webglFailed] = useState(() => !supportsWebGLContext());

  const activeCatRef = useRef<GlobeCategory | null>(activeCategory);
  const pointerTargetRef = useRef(pointerOffset);
  const onHoverNodeRef = useRef(onHoverNode);
  const triggerStaticRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    activeCatRef.current = activeCategory;
    if (reducedMotion) {
      triggerStaticRenderRef.current?.();
    }
  }, [activeCategory, reducedMotion]);

  useEffect(() => {
    pointerTargetRef.current = pointerOffset;
  }, [pointerOffset]);

  useEffect(() => {
    onHoverNodeRef.current = onHoverNode;
  }, [onHoverNode]);

  useEffect(() => {
    const host = containerRef.current;
    if (!host || webglFailed) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const width = Math.max(host.clientWidth, 320);
    const height = Math.max(host.clientHeight, 320);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x111111, 1);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.18, 3.18);
    camera.lookAt(0, 0, 0);

    // Lighting tailored to match midnight sapphire Earth with glowing Atlantic/Americas/Europe/Asia nodes
    const ambientLight = new THREE.AmbientLight(0x38bdf8, 0.85);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0x7dd3fc, 2.25);
    keyLight.position.set(-2.5, 2.1, 3.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x0ea5e9, 1.8);
    rimLight.position.set(3.2, -1.0, -2.5);
    scene.add(rimLight);

    // Root globe group (centered facing Atlantic + Americas + Europe/Africa on initial load)
    const globeGroup = new THREE.Group();
    globeGroup.rotation.y = INITIAL_GLOBE_ROTATION_Y;
    globeGroup.rotation.x = INITIAL_GLOBE_ROTATION_X;
    scene.add(globeGroup);

    const disposables: Array<{ dispose: () => void }> = [];
    const textureLoader = new THREE.TextureLoader();

    const loadTex = (url: string, srgb = false) => {
      const tex = textureLoader.load(url);
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
      disposables.push(tex);
      return tex;
    };

    const earthColorTex = loadTex("/textures/earth_atmos_2048.jpg", true);
    const earthLightsTex = loadTex("/textures/earth_lights_2048.png", true);
    const earthNormalTex = loadTex("/textures/earth_normal_2048.jpg");
    const earthSpecularTex = loadTex("/textures/earth_specular_2048.jpg");
    const cloudsTex = loadTex("/textures/earth_clouds_1024.png", true);

    // 1. Primary Earth Sphere
    const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 64);
    const earthMat = new THREE.MeshPhongMaterial({
      map: earthColorTex,
      color: new THREE.Color(0x1f629c),
      emissiveMap: earthLightsTex,
      emissive: new THREE.Color(0xffb563),
      emissiveIntensity: 1.45,
      normalMap: earthNormalTex,
      normalScale: new THREE.Vector2(0.55, 0.55),
      specularMap: earthSpecularTex,
      specular: new THREE.Color(0x38bdf8),
      shininess: 24,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    globeGroup.add(earthMesh);
    disposables.push(earthGeo, earthMat);

    // 2. Subtle Rotating Cloud Sphere
    const cloudGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.012, 48, 48);
    const cloudMat = new THREE.MeshPhongMaterial({
      map: cloudsTex,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    globeGroup.add(cloudMesh);
    disposables.push(cloudGeo, cloudMat);

    // 3. Electric Blue / Cyan Fresnel Atmospheric Halo
    const atmosGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.08, 64, 64);
    const atmosMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
          gl_FragColor = vec4(0.15, 0.72, 1.0, 1.0) * intensity * 1.35;
        }
      `,
    });
    const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
    // Keep atmospheric glow centered in scene space so it stays visually stable
    scene.add(atmosMesh);
    disposables.push(atmosGeo, atmosMat);

    // 4. Orbital Telemetry Rings around & beneath the Globe (kept visually stable)
    const orbitGroup = new THREE.Group();
    scene.add(orbitGroup);

    const buildOrbitRing = (
      inner: number,
      outer: number,
      tiltX: number,
      tiltZ: number,
      opacity: number,
      color = 0x38bdf8
    ) => {
      const rGeo = new THREE.RingGeometry(inner, outer, 128);
      const rMat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const rMesh = new THREE.Mesh(rGeo, rMat);
      rMesh.rotation.x = tiltX;
      rMesh.rotation.z = tiltZ;
      orbitGroup.add(rMesh);
      disposables.push(rGeo, rMat);
      return rMesh;
    };

    // Tilted equatorial satellite/network rings
    const tiltedRingA = buildOrbitRing(1.19, 1.196, Math.PI * 0.44, 0.25, 0.34, 0x38bdf8);
    const tiltedRingB = buildOrbitRing(1.27, 1.274, Math.PI * 0.38, -0.35, 0.22, 0x0ea5e9);

    // Glowing holographic base rings anchored beneath the globe (visual motif from reference)
    const baseRingSpecs = [
      { rIn: 0.56, rOut: 0.585, op: 0.52 },
      { rIn: 0.74, rOut: 0.755, op: 0.38 },
      { rIn: 0.94, rOut: 0.955, op: 0.28 },
      { rIn: 1.14, rOut: 1.15, op: 0.16 },
    ];
    for (const spec of baseRingSpecs) {
      const mesh = buildOrbitRing(spec.rIn, spec.rOut, Math.PI / 2, 0, spec.op, 0x38bdf8);
      mesh.position.set(0, -1.03, 0);
    }

    // 5. Verified SCCS Geographic Nodes
    const nodePosMap = new Map<string, THREE.Vector3>();
    const nodeMeshes: Array<{
      category: GlobeCategory;
      dot: THREE.Mesh;
      halo: THREE.Mesh;
      baseColor: number;
    }> = [];

    const dotGeo = new THREE.SphereGeometry(0.017, 12, 12);
    const haloGeo = new THREE.RingGeometry(0.022, 0.038, 24);
    disposables.push(dotGeo, haloGeo);

    for (const node of VERIFIED_GLOBE_NODES) {
      const pos = latLonToVector3(node.lat, node.lon, GLOBE_RADIUS * 1.008);
      nodePosMap.set(node.id, pos);

      const baseColor = node.provenance === "operational_facility" ? 0x38bdf8 : 0xfbbf24;
      const dotMat = new THREE.MeshBasicMaterial({ color: baseColor });
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.position.copy(pos);
      globeGroup.add(dot);

      const haloMat = new THREE.MeshBasicMaterial({
        color: baseColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.copy(pos.clone().multiplyScalar(1.004));
      halo.lookAt(pos.clone().multiplyScalar(2));
      globeGroup.add(halo);

      disposables.push(dotMat, haloMat);
      nodeMeshes.push({ category: node.category, dot, halo, baseColor });
    }

    // 6. Verified Connection Arcs + Moving Light Pulses
    const arcPulses: Array<{
      curve: THREE.QuadraticBezierCurve3;
      pulse: THREE.Mesh;
      progress: number;
      speed: number;
      fromCat: GlobeCategory | null;
      toCat: GlobeCategory | null;
    }> = [];

    const pulseGeo = new THREE.SphereGeometry(0.014, 10, 10);
    disposables.push(pulseGeo);

    const nodeLookup = new Map(VERIFIED_GLOBE_NODES.map((n) => [n.id, n]));

    VERIFIED_GLOBE_ARCS.forEach((arc, idx) => {
      const start = nodePosMap.get(arc.fromNodeId);
      const end = nodePosMap.get(arc.toNodeId);
      if (!start || !end) return;

      const dist = start.distanceTo(end);
      const mid = start.clone().add(end).multiplyScalar(0.5);
      const arcElevation = GLOBE_RADIUS + Math.min(0.36, 0.08 + dist * 0.24);
      mid.normalize().multiplyScalar(arcElevation);

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const points = curve.getPoints(48);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(points);

      const lineColor =
        arc.evidenceStatus === "disclosed"
          ? 0x38bdf8
          : arc.evidenceStatus === "candidate"
            ? 0xf59e0b
            : 0x60a5fa;

      const lineMat = new THREE.LineBasicMaterial({
        color: lineColor,
        transparent: true,
        opacity: arc.evidenceStatus === "disclosed" ? 0.85 : 0.45,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      globeGroup.add(line);
      disposables.push(lineGeo, lineMat);

      const pulseMat = new THREE.MeshBasicMaterial({
        color: arc.evidenceStatus === "disclosed" ? 0xa5f3fc : lineColor,
        transparent: true,
        opacity: 0.95,
      });
      const pulse = new THREE.Mesh(pulseGeo, pulseMat);
      const startPt = curve.getPointAt((idx * 0.19) % 1);
      pulse.position.copy(startPt);
      globeGroup.add(pulse);
      disposables.push(pulseMat);

      arcPulses.push({
        curve,
        pulse,
        progress: (idx * 0.19) % 1,
        speed: 0.0022 + (idx % 3) * 0.0007,
        fromCat: nodeLookup.get(arc.fromNodeId)?.category ?? null,
        toCat: nodeLookup.get(arc.toNodeId)?.category ?? null,
      });
    });

    // Drag & Pointer interaction + continuous automatic spin state
    const motionState = createInitialGlobeMotionState();
    let isDragging = false;
    let activePointerId: number | null = null;
    let prevDragX = 0;
    let prevDragY = 0;
    let rafId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const canvasEl = renderer.domElement;
    canvasEl.style.touchAction = "pan-y";

    const renderSingleFrame = () => {
      if (disposed || !renderer) return;
      const now = performance.now();
      const dt = Math.max(0, Math.min(now - lastTime, 50));
      lastTime = now;

      const { targetRotationX, targetRotationY, blendFactor } = stepGlobeMotion(motionState, {
        dtMs: dt,
        isDragging,
        reducedMotion,
        pointerOffset: pointerTargetRef.current,
      });

      globeGroup.rotation.y += (targetRotationY - globeGroup.rotation.y) * blendFactor;
      globeGroup.rotation.x += (targetRotationX - globeGroup.rotation.x) * blendFactor;
      cloudMesh.rotation.y = motionState.cloudDriftAngle;

      if (!reducedMotion) {
        tiltedRingA.rotation.z += dt * 0.00008;
        tiltedRingB.rotation.z -= dt * 0.00006;
      }

      const selectedCat = activeCatRef.current;

      // Update node emphasis smoothly when a category badge is hovered/selected
      for (const item of nodeMeshes) {
        const isMatched = !selectedCat || item.category === selectedCat;
        const scale = selectedCat ? (isMatched ? 1.45 : 0.72) : 1.0;
        item.dot.scale.setScalar(scale);
        item.halo.scale.setScalar(
          reducedMotion ? scale : scale * (0.92 + Math.sin(now * 0.003 + item.dot.position.x) * 0.14)
        );
        (item.halo.material as THREE.MeshBasicMaterial).opacity = isMatched ? 0.75 : 0.2;
      }

      // Advance signal pulses along verified supply arcs
      for (const ap of arcPulses) {
        if (!reducedMotion) {
          ap.progress = (ap.progress + ap.speed * (dt / 16.6667)) % 1;
        }
        ap.pulse.position.copy(ap.curve.getPointAt(ap.progress));
        const highlighted =
          !selectedCat || ap.fromCat === selectedCat || ap.toCat === selectedCat;
        (ap.pulse.material as THREE.MeshBasicMaterial).opacity = highlighted ? 0.96 : 0.22;
      }

      renderer.render(scene, camera);
    };

    triggerStaticRenderRef.current = () => {
      renderSingleFrame();
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      activePointerId = e.pointerId;
      prevDragX = e.clientX;
      prevDragY = e.clientY;
      motionState.dragVelocityX = 0;
      motionState.dragVelocityY = 0;
      try {
        canvasEl.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore pointer capture errors on synthetic events
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      const dx = e.clientX - prevDragX;
      const dy = e.clientY - prevDragY;
      prevDragX = e.clientX;
      prevDragY = e.clientY;
      const deltaY = dx * 0.006;
      const deltaX = dy * 0.004;
      motionState.manualRotOffsetY += deltaY;
      motionState.manualRotOffsetX = Math.max(
        -0.45,
        Math.min(0.45, motionState.manualRotOffsetX + deltaX)
      );
      motionState.dragVelocityY = Math.max(-0.08, Math.min(0.08, deltaY));
      motionState.dragVelocityX = Math.max(-0.04, Math.min(0.04, deltaX));

      if (reducedMotion) {
        renderSingleFrame();
      }
    };

    const endDrag = (e?: PointerEvent) => {
      if (!isDragging) return;
      if (e && activePointerId !== null && e.pointerId !== activePointerId) return;
      if (activePointerId !== null) {
        try {
          if (canvasEl.hasPointerCapture?.(activePointerId)) {
            canvasEl.releasePointerCapture(activePointerId);
          }
        } catch {
          // Ignore pointer capture release errors
        }
      }
      isDragging = false;
      activePointerId = null;
    };

    const onWindowBlur = () => endDrag();

    canvasEl.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    window.addEventListener("blur", onWindowBlur);

    const onResize = () => {
      if (disposed || !host || !renderer) return;
      const w = Math.max(host.clientWidth, 280);
      const h = Math.max(host.clientHeight, 280);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (reducedMotion) {
        renderSingleFrame();
      }
    };
    window.addEventListener("resize", onResize);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(host);
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        lastTime = performance.now();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const animate = () => {
      if (disposed) return;
      renderSingleFrame();
      rafId = window.requestAnimationFrame(animate);
    };

    renderSingleFrame();
    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      triggerStaticRenderRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvasEl.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("resize", onResize);
      onHoverNodeRef.current?.(null);

      for (const item of disposables) {
        item.dispose();
      }
      renderer?.renderLists?.dispose?.();
      renderer?.dispose();
      if (renderer?.domElement && renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [reducedMotion, webglFailed]);

  if (webglFailed) {
    return (
      <div
        role="img"
        aria-label="Global supply-chain globe telemetry visualizer (WebGL fallback)"
        className="relative grid h-full w-full place-items-center bg-[var(--ink)] p-4"
      >
        <div className="relative aspect-square h-[min(88%,18rem)] max-w-[88%] rounded-full border-2 border-[var(--accent)] bg-[var(--ink)]">
          <div className="absolute inset-6 rounded-full border-2 border-dashed border-[var(--risk-moderate)]" />
          <div className="absolute inset-12 rounded-full border border-[var(--surface)]/30" />
          <div className="grid h-full w-full place-items-center px-6 text-center">
            <div>
              <p className="inline-block border-2 border-[var(--ink)] bg-[var(--accent)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--ink)]">
                Global Network Atlas
              </p>
              <p className="mt-2 font-mono text-xs text-[var(--surface)]">
                {VERIFIED_GLOBE_NODES.length} verified facility &amp; hub pins ·{" "}
                {VERIFIED_GLOBE_ARCS.length} recorded connections
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label="Interactive 3D Earth showing verified SupplySight company locations and supply-chain connections"
      role="img"
      className="h-full w-full cursor-grab active:cursor-grabbing"
    />
  );
}
