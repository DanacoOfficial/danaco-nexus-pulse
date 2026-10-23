import type * as React from "react";
// Twarz 2,5D: fotorealistyczny obraz z mapą głębi na płaszczyźnie. Ruch w shaderze: paralaksa głowy, gesty i mikroruchy,
// oddech, mruganie, ruchy gałek, brwi, uśmiech oraz usta z wizem mowy; poświata obwodów z koloru obrazu.
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Emocja, StanAsystenta } from "@nexus-ziko/contracts";
import { celeMimiki, type Gest, gestyDlaNastroju, gestyDlaStanu, mikroRuch, Mruganie, obrotGestu } from "./ekspresja";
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
  uniform sampler2D uBg;
  uniform sampler2D uMouthAtlas;
  uniform sampler2D uEyeAtlas;
  uniform vec4 uMouthRect;
  uniform vec4 uEyeRect;
  uniform vec3 uMouthGrid;
  uniform float uMouthT;
  uniform float uMouthAmt;
  uniform float uSprites;
  uniform float uHeadScale;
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
    return c * (k > 1.0 ? 0.98 : 1.0) + 0.5;
  }

  vec2 fitUv(vec2 uv) {
    float k = uScreenAspect / uImageAspect;
    if (k <= 1.0) return coverUv(uv);
    vec2 c = uv - 0.5;
    c.x *= k;
    return c + 0.5;
  }

  float blob(vec2 d, vec2 r) {
    return exp(-dot(d / r, d / r));
  }

  vec2 rotAround(vec2 p, vec2 pivot, float a) {
    p.x *= uScreenAspect;
    pivot.x *= uScreenAspect;
    vec2 d = p - pivot;
    float c = cos(a);
    float s = sin(a);
    d = vec2(c * d.x - s * d.y, s * d.x + c * d.y);
    p = d + pivot;
    p.x /= uScreenAspect;
    return p;
  }

  vec3 flowPulse(vec3 fl, vec3 col, float weight) {
    float dpx = fl.r * 255.0 * 6.0;
    float ph = fract(dpx / 150.0 - uFlowPhase);
    float h1 = pow(1.0 - ph, 9.0) * smoothstep(0.0, 0.04, ph);
    float ph2 = fract(dpx / 255.0 - uFlowPhase * 0.6 + 0.37);
    float h2 = pow(1.0 - ph2, 11.0) * smoothstep(0.0, 0.04, ph2);
    float pulse = clamp(h1 + 0.7 * h2, 0.0, 1.0) * fl.g;
    vec3 tint = mix(vec3(1.0, 0.62, 0.28), vec3(0.4, 0.9, 1.0), clamp(col.b - col.r + 0.5, 0.0, 1.0));
    return tint * pulse * uFlowAmt * weight;
  }

  float sparks(vec2 uv) {
    vec2 bp = uv * vec2(16.0 * uImageAspect, 16.0);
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
    return spark;
  }

  void main() {
    vec2 uvB = clamp(coverUv(vUv) + uLook * 0.003, 0.001, 0.999);
    vec3 flB = texture2D(uFlow, uvB).rgb;
    vec3 bg = texture2D(uBg, uvB).rgb;
    bg += flowPulse(flB, bg, 0.6) * (1.0 - smoothstep(0.05, 0.4, flB.b));
    bg += vec3(1.0, 0.6, 0.2) * sparks(uvB) * 0.4 * (0.6 + 0.4 * uGlow);

    vec2 p = vUv - 0.5;
    p *= 1.0 / (1.0 + uBreath);
    p = (p - vec2(0.0, -0.5)) / uHeadScale + vec2(0.0, -0.5);
    p = rotAround(p, vec2(0.0, -0.45), uRoll);
    p += uShift;
    vec2 uv = fitUv(p + 0.5);

    float depth = texture2D(uDepth, clamp(uv, 0.001, 0.999)).r;
    uv += uLook * (depth - 0.45) * 0.018;
    vec2 uvP = uv;

    vec2 dm = uv - (uMouthAt - vec2(0.0, 0.006));
    float xm = exp(-pow(abs(dm.x) / 0.036, 3.0));
    float gapH = uMouth * 0.05 * xm;
    float halfGap = gapH * 0.5;
    float wUp = exp(-pow(max(dm.y, 0.0) / 0.05, 2.0));
    float wDn = exp(-pow(max(-dm.y, 0.0) / 0.11, 2.0));
    float gapMask = (1.0 - smoothstep(halfGap * 0.55, halfGap, abs(dm.y))) * smoothstep(0.002, 0.008, gapH);
    float gapT = clamp(dm.y / max(halfGap, 0.0001) * 0.5 + 0.5, 0.0, 1.0);
    uv.y -= dm.y >= 0.0 ? halfGap * wUp : -halfGap * wDn;
    float mouthBand = blob(dm, vec2(0.12, 0.04));
    float jaw = smoothstep(uMouthAt.y + 0.02, uMouthAt.y - 0.10, uv.y) * exp(-pow((uv.x - uMouthAt.x) / 0.22, 2.0));
    uv.y += uMouth * 0.012 * jaw;
    uv.x = uMouthAt.x + dm.x / (1.0 + uWide * 0.16 * blob(dm, vec2(0.14, 0.05)));
    float corner = exp(-pow((abs(dm.x) - 0.05) / 0.03, 2.0)) * exp(-pow(dm.y / 0.025, 2.0));
    uv.y -= uSmile * 0.016 * corner;

    vec2 eyeL = uEyesAt.xz;
    vec2 eyeR = uEyesAt.yz;
    float brow = blob(uv - eyeL - vec2(0.0, 0.07), vec2(0.06, 0.02)) + blob(uv - eyeR - vec2(0.0, 0.07), vec2(0.06, 0.02));
    uv.y -= uBrow * 0.02 * brow;
    uv += uGaze * 0.007 * (blob(uv - eyeL, vec2(0.014, 0.014)) + blob(uv - eyeR, vec2(0.014, 0.014)));

    vec2 uvC = clamp(uv, 0.001, 0.999);
    vec3 col = texture2D(uMap, uvC).rgb;
    float depthShade = 1.0 - smoothstep(0.0, 1.0, abs(gapT - 0.5) * 2.0);
    vec3 cavity = mix(vec3(0.16, 0.04, 0.05), vec3(0.04, 0.008, 0.012), depthShade);
    cavity = mix(cavity, vec3(0.42, 0.12, 0.14), smoothstep(0.55, 0.15, gapT) * smoothstep(0.02, 0.04, gapH) * 0.7);
    cavity = mix(cavity, vec3(0.66, 0.6, 0.57), smoothstep(0.78, 0.92, gapT) * smoothstep(0.02, 0.04, gapH) * 0.55);
    col = mix(col, cavity, gapMask);


    if (uSprites > 0.5) {
      vec2 rp = (uvP - uMouthRect.xy) / uMouthRect.zw;
      vec2 fe = smoothstep(0.0, 0.16, rp) * smoothstep(1.0, 0.84, rp);
      float nF = uMouthGrid.z;
      float pp = mod(uMouthT, 2.0 * nF);
      float fi = min(pp < nF ? pp : 2.0 * nF - pp, nF - 1.001);
      float f0 = floor(fi);
      float f1 = min(f0 + 1.0, nF - 1.0);
      float ft = fi - f0;
      vec2 a0 = vec2((mod(f0, uMouthGrid.x) + rp.x) / uMouthGrid.x, 1.0 - (floor(f0 / uMouthGrid.x) + 1.0 - rp.y) / uMouthGrid.y);
      vec2 a1 = vec2((mod(f1, uMouthGrid.x) + rp.x) / uMouthGrid.x, 1.0 - (floor(f1 / uMouthGrid.x) + 1.0 - rp.y) / uMouthGrid.y);
      vec3 s0 = texture2D(uMouthAtlas, clamp(a0, 0.001, 0.999)).rgb;
      vec3 s1 = texture2D(uMouthAtlas, clamp(a1, 0.001, 0.999)).rgb;
      col = mix(col, mix(s0, s1, ft), fe.x * fe.y * uMouthAmt);
      vec2 re = (uvP - uEyeRect.xy) / uEyeRect.zw;
      vec2 fe2 = smoothstep(0.0, 0.14, re) * smoothstep(1.0, 0.86, re);
      float fb = fe2.x * fe2.y;
      float bl = clamp(uBlink, 0.0, 1.0);
      float seg = bl < 0.5 ? 0.0 : 1.0;
      float bt = bl < 0.5 ? bl * 2.0 : (bl - 0.5) * 2.0;
      vec3 e0 = texture2D(uEyeAtlas, clamp(vec2((seg + re.x) / 3.0, re.y), 0.001, 0.999)).rgb;
      vec3 e1 = texture2D(uEyeAtlas, clamp(vec2((seg + 1.0 + re.x) / 3.0, re.y), 0.001, 0.999)).rgb;
      col = mix(col, mix(e0, e1, bt), fb * smoothstep(0.0, 0.06, bl));
    }

    float em = blob(uv - eyeL, vec2(0.04, 0.012)) + blob(uv - eyeR, vec2(0.04, 0.012));
    vec3 skin = texture2D(uMap, clamp(uv + vec2(0.0, 0.03), 0.001, 0.999)).rgb;
    col = mix(col, skin * 0.9, clamp(uBlink * em, 0.0, 1.0) * (1.0 - uSprites));

    float orange = smoothstep(0.35, 0.8, col.r - col.b) * step(0.45, col.r);
    float cyan = smoothstep(0.25, 0.7, col.b - col.r) * step(0.4, col.g);
    float wave = 0.5 + 0.5 * sin(uTime * 2.2 - uv.y * 14.0 + uv.x * 6.0);
    vec3 glow = vec3(1.0, 0.55, 0.15) * orange + vec3(0.2, 0.85, 1.0) * cyan;
    col += glow * uGlow * (0.18 + 0.08 * wave);

    vec3 fl = texture2D(uFlow, uvC).rgb;
    col += flowPulse(fl, col, 0.85);

    float inside = step(0.0, uv.x) * step(uv.x, 1.0);
    float m = smoothstep(0.25, 0.75, fl.b) * inside;
    vec3 outc = mix(bg, col, m);
    float v = smoothstep(1.2, 0.5, length(vUv - 0.5) * 1.1);
    outc *= mix(0.78, 1.0, v);
    gl_FragColor = vec4(outc, 1.0);
  }
`;

export interface PortraitSprites {
  mouthUrl: string;
  eyesUrl: string;
  mouth: { x: number; y: number; w: number; h: number; cols: number; rows: number; frames: number };
  eyes: { x: number; y: number; w: number; h: number };
}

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
  bgUrl,
  sprites,
  levelRef,
  signals,
  marks,
  emocja = null,
}: {
  stan: StanAsystenta;
  mapUrl: string;
  depthUrl: string;
  flowUrl: string;
  bgUrl: string;
  sprites: PortraitSprites | null;
  levelRef: { current: number };
  signals: SygnalyTwarzy;
  marks: PortraitMarks;
  emocja?: (Emocja & { ts: number }) | null;
}): React.JSX.Element {
  const [map, depth, flow, bg, mouthAtlas, eyeAtlas] = useLoader(THREE.TextureLoader, [mapUrl, depthUrl, flowUrl, bgUrl, sprites?.mouthUrl ?? bgUrl, sprites?.eyesUrl ?? bgUrl]) as THREE.Texture[] as [THREE.Texture, THREE.Texture, THREE.Texture, THREE.Texture, THREE.Texture, THREE.Texture];
  const demoTalk = useMemo(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "talk", []);
  const demoOpen = useMemo(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "open", []);
  const demo = useMemo(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("demo"), []);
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
  const pose = useRef({ mouthT: 0, mouthAmt: 0, mouth: 0, wide: 0, smile: 0, brow: 0, roll: 0, lookX: 0, lookY: 0, gazeX: 0, gazeY: 0, shiftX: 0, shiftY: 0 });
  const gaze = useRef({ x: 0, y: 0, nextAt: 1.2 });
  const pointer = useRef(new THREE.Vector2());
  const flowPhase = useRef(0);
  const flowSpeed = useRef(0.3);

  useEffect(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    depth.colorSpace = THREE.NoColorSpace;
    flow.colorSpace = THREE.NoColorSpace;
    for (const data of [depth, flow]) {
      data.generateMipmaps = false;
      data.minFilter = THREE.LinearFilter;
      data.magFilter = THREE.LinearFilter;
      data.needsUpdate = true;
    }
    bg.colorSpace = THREE.SRGBColorSpace;
    mouthAtlas.colorSpace = THREE.SRGBColorSpace;
    eyeAtlas.colorSpace = THREE.SRGBColorSpace;
  }, [map, depth, flow, bg, mouthAtlas, eyeAtlas]);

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
      uBg: { value: bg },
      uMouthAtlas: { value: mouthAtlas },
      uEyeAtlas: { value: eyeAtlas },
      uMouthRect: { value: new THREE.Vector4(sprites?.mouth.x ?? 0, sprites?.mouth.y ?? 0, sprites?.mouth.w ?? 1, sprites?.mouth.h ?? 1) },
      uEyeRect: { value: new THREE.Vector4(sprites?.eyes.x ?? 0, sprites?.eyes.y ?? 0, sprites?.eyes.w ?? 1, sprites?.eyes.h ?? 1) },
      uMouthGrid: { value: new THREE.Vector3(sprites?.mouth.cols ?? 1, sprites?.mouth.rows ?? 1, sprites?.mouth.frames ?? 1) },
      uSprites: { value: sprites ? 1 : 0 },
      uHeadScale: { value: 0.84 },
      uFlowPhase: { value: 0 },
      uFlowAmt: { value: 0.7 },
      uTime: { value: 0 },
      uMouth: { value: 0 },
      uMouthT: { value: 0 },
      uMouthAmt: { value: 0 },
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
    [map, depth, flow, bg, mouthAtlas, eyeAtlas, sprites, marks],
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
    const audioOpen = signals.mowiAudio() ? Math.min(1, levelRef.current * 1.8) : 0;
    const demoSpeech = demoTalk || Math.sin(t * 0.9) > -0.3;
    const open = demoOpen ? 1 : demo ? (demoSpeech ? 0.15 + 0.85 * Math.abs(Math.sin(t * 8.3)) : 0) : Math.min(1, audioOpen + targets.zuchwa);
    const wide = demo ? Math.sin(t * 5.1) : 0;
    const s = pose.current;
    s.mouth = approach(s.mouth, open, 22, delta);
    const speakGate = demoOpen ? 1 : demo ? (demoSpeech ? 1 : 0) : signals.mowiAudio() ? Math.min(1, Math.max(0, (levelRef.current * 2.4 - 0.08) / 0.3)) : 0;
    s.mouthAmt = approach(s.mouthAmt, speakGate, speakGate > s.mouthAmt ? 16 : 9, delta);
    s.mouthT += delta * 12.5;
    s.wide = approach(s.wide, Math.max(-1, Math.min(1, wide)), 18, delta);
    s.smile = approach(s.smile, targets.usmiech, 4, delta);
    s.brow = approach(s.brow, demo ? 0.5 + 0.5 * Math.sin(t * 1.3) : targets.brwi + (talking ? 0.25 * harm.akcent(now) : 0), 8, delta);

    let rx = targets.glowa[0];
    let ry = targets.glowa[1];
    let rz = targets.glowa[2];
    for (const g of gestures.current) {
      const r = obrotGestu(g, t);
      rx += r[0];
      ry += r[1];
      rz += r[2];
    }
    if (demo) {
      rx += 0.07 * Math.sin(t * 1.1);
      ry += 0.12 * Math.sin(t * 0.8);
      rz += 0.06 * Math.sin(t * 0.6);
    }
    const micro = mikroRuch(t, 0.35);
    if (talking) {
      rx += 0.05 * harm.akcent(now);
      ry += 0.03 * Math.sin(t * 1.3);
    }
    rx += micro[0] * 0.2;
    ry += micro[1] * 0.2;
    rz += micro[2] * 0.15;
    s.lookX = approach(s.lookX, Math.max(-1, Math.min(1, pointer.current.x * 0.9 + ry * 8)), 3, delta);
    s.lookY = approach(s.lookY, Math.max(-1, Math.min(1, pointer.current.y * 0.6 - rx * 8)), 3, delta);
    s.roll = approach(s.roll, Math.max(-0.12, Math.min(0.12, rz * 1.4)), 4, delta);
    s.shiftX = approach(s.shiftX, Math.max(-0.03, Math.min(0.03, ry * 0.12)), 4, delta);
    s.shiftY = approach(s.shiftY, Math.max(-0.02, Math.min(0.02, -rx * 0.1)), 4, delta);

    if (t > gaze.current.nextAt) {
      const toUser = Math.random() < 0.6;
      gaze.current.x = toUser ? pointer.current.x * 0.5 : (Math.random() - 0.5) * 1.6;
      gaze.current.y = toUser ? pointer.current.y * 0.4 : (Math.random() - 0.5) * 0.8;
      gaze.current.nextAt = t + 0.6 + Math.random() * 2.2;
    }
    s.gazeX = approach(s.gazeX, gaze.current.x, 14, delta);
    s.gazeY = approach(s.gazeY, gaze.current.y, 14, delta);

    u.uMouth!.value = sprites ? 0 : s.mouth;
    u.uMouthT!.value = s.mouthT;
    u.uMouthAmt!.value = sprites ? s.mouthAmt : 0;
    u.uWide!.value = s.wide;
    u.uSmile!.value = s.smile;
    u.uBrow!.value = s.brow;
    const demoBlink = (t % 2.6) < 0.2 ? Math.sin((Math.PI * (t % 2.6)) / 0.2) : 0;
    u.uBlink!.value = demo ? demoBlink : blink.current.wartosc(t, targets.mrugCo);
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
