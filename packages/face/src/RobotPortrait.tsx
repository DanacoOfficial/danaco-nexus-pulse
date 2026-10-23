import type * as React from "react";
// Twarz 2,5D: fotorealistyczny obraz z mapą głębi na płaszczyźnie. Ruch w shaderze: paralaksa głowy, gesty i mikroruchy,
// oddech, mruganie, ruchy gałek, brwi, uśmiech oraz usta z wizem mowy; poświata obwodów z koloru obrazu.
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Emocja, StanAsystenta } from "@nexus-ziko/contracts";
import { celeMimiki, type Gest, gestyDlaNastroju, gestyDlaStanu, mikroRuch, Mruganie, obrotGestu } from "./ekspresja";
import { pustaProbka } from "./harmonogram";
import type { SygnalyTwarzy } from "./sygnaly";

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uMap;
  uniform sampler2D uDepth;
  uniform sampler2D uFlow;
  uniform float uFlowPhase;
  uniform float uFlowAmt;
  uniform float uTime;
  uniform float uMouth;
  uniform float uWide;
  uniform float uSmile;
  uniform float uBrow;
  uniform float uBlink;
  uniform float uGlow;
  uniform float uRoll;
  uniform float uBreath;
  uniform float uImageAspect;
  uniform float uScreenAspect;
  uniform vec2 uLook;
  uniform vec2 uGaze;
  uniform vec2 uShift;
  uniform vec2 uMouthAt;
  uniform vec3 uEyesAt;

  vec2 coverUv(vec2 uv) {
    float k = uScreenAspect / uImageAspect;
    vec2 c = uv - 0.5;
    if (k > 1.0) c.y /= k; else { float s = max(k, 0.33); c.x *= s; c.y *= s / k; }
    return c * (k > 1.0 ? 0.94 : 1.0) + 0.5;
  }

  float blob(vec2 d, vec2 r) {
    return exp(-dot(d / r, d / r));
  }

  void main() {
    vec2 p = vUv - 0.5;
    p *= 1.0 / (1.0 + uBreath);
    p.x *= uScreenAspect;
    float cr = cos(uRoll);
    float sr = sin(uRoll);
    p = vec2(cr * p.x - sr * p.y, sr * p.x + cr * p.y);
    p.x /= uScreenAspect;
    p += uShift;
    vec2 uv = coverUv(p + 0.5);

    float depth = texture2D(uDepth, uv).r;
    uv += uLook * (depth - 0.45) * 0.022;

    vec2 dm = uv - uMouthAt;
    float mouthBand = blob(dm, vec2(0.14, 0.05));
    float jaw = smoothstep(0.34, 0.12, uv.y) * exp(-pow((uv.x - 0.5) / 0.28, 2.0));
    uv.y += uMouth * (0.018 * jaw + 0.012 * mouthBand);
    uv.x = uMouthAt.x + dm.x / (1.0 + uWide * 0.14 * blob(dm, vec2(0.17, 0.06)));
    float corner = exp(-pow((abs(dm.x) - 0.06) / 0.035, 2.0)) * exp(-pow(dm.y / 0.03, 2.0));
    uv.y -= uSmile * 0.012 * corner;

    vec2 eyeL = uEyesAt.xz;
    vec2 eyeR = uEyesAt.yz;
    float brow = blob(uv - eyeL - vec2(0.0, 0.085), vec2(0.07, 0.025)) + blob(uv - eyeR - vec2(0.0, 0.085), vec2(0.07, 0.025));
    uv.y -= uBrow * 0.012 * brow;
    float eyeBand = blob(uv - eyeL, vec2(0.08, 0.03)) + blob(uv - eyeR, vec2(0.08, 0.03));
    uv.y += uBlink * 0.02 * eyeBand;
    uv += uGaze * 0.0035 * (blob(uv - eyeL, vec2(0.012, 0.012)) + blob(uv - eyeR, vec2(0.012, 0.012)));

    vec3 col = texture2D(uMap, clamp(uv, 0.001, 0.999)).rgb;
    vec2 inside = smoothstep(0.0, 0.06, uv) * smoothstep(1.0, 0.94, uv);
    col = mix(vec3(0.02, 0.03, 0.06), col, inside.x * inside.y);
    float orange = smoothstep(0.35, 0.8, col.r - col.b) * step(0.45, col.r);
    float cyan = smoothstep(0.25, 0.7, col.b - col.r) * step(0.4, col.g);
    float wave = 0.5 + 0.5 * sin(uTime * 2.2 - uv.y * 14.0 + uv.x * 6.0);
    vec3 glow = vec3(1.0, 0.55, 0.15) * orange + vec3(0.2, 0.85, 1.0) * cyan;
    col += glow * uGlow * (0.18 + 0.08 * wave);

    vec3 fl = texture2D(uFlow, clamp(uv, 0.001, 0.999)).rgb;
    float dpx = fl.r * 255.0 * 6.0;
    float ph = fract(dpx / 150.0 - uFlowPhase);
    float head = pow(1.0 - ph, 9.0) * smoothstep(0.0, 0.04, ph);
    float ph2 = fract(dpx / 255.0 - uFlowPhase * 0.6 + 0.37);
    float head2 = pow(1.0 - ph2, 11.0) * smoothstep(0.0, 0.04, ph2);
    float pulse = clamp(head + 0.7 * head2, 0.0, 1.0) * fl.g;
    vec3 tint = mix(vec3(1.0, 0.62, 0.28), vec3(0.4, 0.9, 1.0), clamp(col.b - col.r + 0.5, 0.0, 1.0));
    col += tint * pulse * uFlowAmt * 0.85 * mix(0.55, 1.0, fl.b);

    float bgMask = 1.0 - fl.b;
    vec2 bp = (uv + uLook * 0.012) * vec2(16.0 * uImageAspect, 16.0);
    vec2 cell = floor(bp);
    float spark = 0.0;
    for (int ix = -1; ix <= 1; ix++) {
      for (int iy = -1; iy <= 1; iy++) {
        vec2 c = cell + vec2(float(ix), float(iy));
        float h1 = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453);
        float h2 = fract(sin(dot(c, vec2(269.5, 183.3))) * 43758.5453);
        float h3 = fract(sin(dot(c, vec2(419.2, 371.9))) * 43758.5453);
        vec2 pos = c + vec2(0.5 + 0.35 * sin(uTime * 0.25 + h1 * 6.28), 0.5 + 0.35 * cos(uTime * 0.21 + h2 * 6.28));
        float tw = 0.5 + 0.5 * sin(uTime * (0.8 + h3) + h1 * 20.0);
        spark += step(0.88, h3) * tw * exp(-dot(bp - pos, bp - pos) * 900.0);
      }
    }
    col += vec3(1.0, 0.6, 0.2) * spark * bgMask * 0.4 * (0.6 + 0.4 * uGlow);
    float v = smoothstep(1.2, 0.5, length(vUv - 0.5) * 1.1);
    col *= mix(0.75, 1.0, v);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export interface PortraitMarks {
  eyeLeftX: number;
  eyeRightX: number;
  eyeY: number;
  mouthX: number;
  mouthY: number;
}

const FLOW_SPEED: Record<StanAsystenta, number> = { bezczynny: 0.3, nasluch: 0.55, myslenie: 1.4, mowa: 0.9 };
const FLOW_AMT: Record<StanAsystenta, number> = { bezczynny: 0.75, nasluch: 0.95, myslenie: 1.35, mowa: 1.15 };

const GLOW_BY_STATE: Record<StanAsystenta, number> = { bezczynny: 0.55, nasluch: 0.8, myslenie: 1.2, mowa: 1.0 };

const approach = (current: number, target: number, rate: number, delta: number): number =>
  current + (target - current) * Math.min(1, delta * rate);

export function RobotPortrait({
  stan,
  mapUrl,
  depthUrl,
  flowUrl,
  levelRef,
  signals,
  marks,
  emocja = null,
}: {
  stan: StanAsystenta;
  mapUrl: string;
  depthUrl: string;
  flowUrl: string;
  levelRef: { current: number };
  signals: SygnalyTwarzy;
  marks: PortraitMarks;
  emocja?: (Emocja & { ts: number }) | null;
}): React.JSX.Element {
  const [map, depth, flow] = useLoader(THREE.TextureLoader, [mapUrl, depthUrl, flowUrl]) as [THREE.Texture, THREE.Texture, THREE.Texture];
  const { size } = useThree();
  const material = useRef<THREE.ShaderMaterial>(null);
  const stateRef = useRef(stan);
  stateRef.current = stan;
  const emotionRef = useRef(emocja);
  emotionRef.current = emocja;
  const gestures = useRef<Gest[]>([]);
  const lastState = useRef<StanAsystenta | null>(null);
  const lastEmotionTs = useRef(0);
  const blink = useRef(new Mruganie());
  const visemes = useRef(pustaProbka());
  const pose = useRef({ mouth: 0, wide: 0, smile: 0, brow: 0, roll: 0, lookX: 0, lookY: 0, gazeX: 0, gazeY: 0, shiftX: 0, shiftY: 0 });
  const gaze = useRef({ x: 0, y: 0, nextAt: 1.2 });
  const pointer = useRef(new THREE.Vector2());
  const flowPhase = useRef(0);
  const flowSpeed = useRef(0.3);

  useEffect(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    depth.colorSpace = THREE.NoColorSpace;
    flow.colorSpace = THREE.NoColorSpace;
  }, [map, depth, flow]);

  useEffect(() => {
    const onMove = (event: PointerEvent): void => {
      pointer.current.set((event.clientX / window.innerWidth) * 2 - 1, -((event.clientY / window.innerHeight) * 2 - 1));
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  const uniforms = useMemo(
    () => ({
      uMap: { value: map },
      uDepth: { value: depth },
      uFlow: { value: flow },
      uFlowPhase: { value: 0 },
      uFlowAmt: { value: 0.7 },
      uTime: { value: 0 },
      uMouth: { value: 0 },
      uWide: { value: 0 },
      uSmile: { value: 0 },
      uBrow: { value: 0 },
      uBlink: { value: 0 },
      uGlow: { value: 0.6 },
      uRoll: { value: 0 },
      uBreath: { value: 0 },
      uImageAspect: { value: 0.75 },
      uScreenAspect: { value: 1 },
      uLook: { value: new THREE.Vector2() },
      uGaze: { value: new THREE.Vector2() },
      uShift: { value: new THREE.Vector2() },
      uMouthAt: { value: new THREE.Vector2(marks.mouthX, marks.mouthY) },
      uEyesAt: { value: new THREE.Vector3(marks.eyeLeftX, marks.eyeRightX, marks.eyeY) },
    }),
    [map, depth, flow, marks],
  );

  useFrame((state, delta) => {
    const m = material.current;
    if (!m) return;
    const u = m.uniforms as Record<string, THREE.IUniform>;
    const t = state.clock.elapsedTime;
    const now = performance.now();
    const current = stateRef.current;
    const e = emotionRef.current;
    const image = map.image as { width?: number; height?: number } | undefined;
    if (image?.width && image.height) u.uImageAspect!.value = image.width / image.height;
    u.uScreenAspect!.value = size.width / Math.max(1, size.height);
    u.uTime!.value = t;

    if (lastState.current !== current) {
      lastState.current = current;
      gestures.current.push(...gestyDlaStanu(current, t));
    }
    if (e && e.ts !== lastEmotionTs.current) {
      lastEmotionTs.current = e.ts;
      gestures.current.push(...gestyDlaNastroju(e, t));
    }
    gestures.current = gestures.current.filter((g) => t <= g.start + g.czas);

    const targets = celeMimiki(current, e, e ? (now - e.ts) / 1000 : 99);
    const harm = signals.harmonogram;
    const talking = current === "mowa" || harm.aktywny(now);
    const p = harm.probka(now, visemes.current);
    const harmOpen = harm.otwarcie(now);
    const audioOpen = Math.min(1, levelRef.current * 1.5);
    const fallback = current === "mowa" && !signals.mowiAudio() && harmOpen === 0 ? 0.25 + 0.3 * Math.abs(Math.sin(t * 9)) : 0;
    const open = Math.min(1, Math.max(harmOpen, audioOpen, fallback) + targets.zuchwa);
    const wide = (p.I + p.E + p.SS * 0.5) * 0.9 - (p.U + p.O + p.PP * 0.5) * 0.9;
    const s = pose.current;
    s.mouth = approach(s.mouth, open, 22, delta);
    s.wide = approach(s.wide, Math.max(-1, Math.min(1, wide)), 18, delta);
    s.smile = approach(s.smile, targets.usmiech, 4, delta);
    s.brow = approach(s.brow, targets.brwi + (talking ? 0.25 * harm.akcent(now) : 0), 8, delta);

    let rx = targets.glowa[0];
    let ry = targets.glowa[1];
    let rz = targets.glowa[2];
    for (const g of gestures.current) {
      const r = obrotGestu(g, t);
      rx += r[0];
      ry += r[1];
      rz += r[2];
    }
    const micro = mikroRuch(t, 0.35);
    if (talking) {
      rx += 0.05 * harm.akcent(now);
      ry += 0.03 * Math.sin(t * 1.3);
    }
    rx += micro[0] * 0.2;
    ry += micro[1] * 0.2;
    rz += micro[2] * 0.15;
    s.lookX = approach(s.lookX, pointer.current.x * 0.7 + ry * 7, 3, delta);
    s.lookY = approach(s.lookY, pointer.current.y * 0.5 - rx * 7, 3, delta);
    s.roll = approach(s.roll, rz * 0.9, 4, delta);
    s.shiftX = approach(s.shiftX, ry * 0.05, 4, delta);
    s.shiftY = approach(s.shiftY, -rx * 0.04, 4, delta);

    if (t > gaze.current.nextAt) {
      const toUser = Math.random() < 0.6;
      gaze.current.x = toUser ? pointer.current.x * 0.5 : (Math.random() - 0.5) * 1.6;
      gaze.current.y = toUser ? pointer.current.y * 0.4 : (Math.random() - 0.5) * 0.8;
      gaze.current.nextAt = t + 0.6 + Math.random() * 2.2;
    }
    s.gazeX = approach(s.gazeX, gaze.current.x, 14, delta);
    s.gazeY = approach(s.gazeY, gaze.current.y, 14, delta);

    u.uMouth!.value = s.mouth;
    u.uWide!.value = s.wide;
    u.uSmile!.value = s.smile;
    u.uBrow!.value = s.brow;
    u.uBlink!.value = blink.current.wartosc(t, targets.mrugCo);
    u.uRoll!.value = s.roll;
    u.uBreath!.value = 0.004 * Math.sin(t * 1.5) + (current === "mowa" ? 0.002 * Math.sin(t * 3.1) : 0);
    (u.uLook!.value as THREE.Vector2).set(s.lookX, s.lookY);
    (u.uGaze!.value as THREE.Vector2).set(s.gazeX, s.gazeY);
    (u.uShift!.value as THREE.Vector2).set(s.shiftX, s.shiftY);
    flowSpeed.current = approach(flowSpeed.current, FLOW_SPEED[current] + (talking ? 0.5 * harm.akcent(now) : 0), 3, delta);
    flowPhase.current += delta * flowSpeed.current;
    u.uFlowPhase!.value = flowPhase.current;
    u.uFlowAmt!.value = approach(u.uFlowAmt!.value as number, FLOW_AMT[current], 3, delta);
    u.uGlow!.value = approach(u.uGlow!.value as number, GLOW_BY_STATE[current] * (0.8 + 0.4 * targets.oczySila), 3, delta);
  });

  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial ref={material} vertexShader={VERTEX} fragmentShader={FRAGMENT} uniforms={uniforms} depthTest={false} depthWrite={false} />
    </mesh>
  );
}
