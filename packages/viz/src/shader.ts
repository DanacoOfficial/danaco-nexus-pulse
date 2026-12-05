// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/viz/src/shader.ts
// Responsibility:   GLSL vertex and fragment shader sources of the visualizer: recording dot with sound-wave rings driven by spectrum bands.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Shadery wizualizatora głosu (WebGL 1, GLSL ES 1.00): pełnoekranowy czworokąt i jeden shader fragmentów.
// Motyw: „kropka nagrywania” otoczona pierścieniami fali dźwiękowej. Pierścienie falują według widma głosu
// (tekstura 16×1), rdzeń oddycha, a kolory i kształty płynnie zmieniają się z stanem rozmowy.

export const VERTEX = /* glsl */ `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const FRAGMENT = /* glsl */ `
precision highp float;

uniform vec2 uRes;
uniform float uT;
uniform float uMotion;
uniform float uIdle;
uniform float uListen;
uniform float uThink;
uniform float uSpeak;
uniform float uIn;
uniform float uOut;
uniform sampler2D uBands;

const float TAU = 6.28318530718;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v;
}

void main() {
  // środek orbity: 36% wysokości od góry (pod nim miejsce na tytuł stanu i sterowanie)
  float m = min(uRes.x, 0.78 * uRes.y);
  vec2 uv = (gl_FragCoord.xy - vec2(0.5 * uRes.x, 0.64 * uRes.y)) / (0.5 * m);
  float r = length(uv);
  float ang = atan(uv.y, uv.x) / TAU + 0.5;
  float t = uT * uMotion;

  // energia głosu: mikrofon w nasłuchu, wyjście w mowie, lekki puls w myśleniu
  float lvl = clamp(uListen * uIn + uSpeak * uOut + uThink * 0.18 + uIdle * 0.05, 0.0, 1.0);
  float active = clamp(uListen + uSpeak, 0.0, 1.0);

  // paleta stanów: kolor główny i dopełniający
  vec3 cIdle = vec3(0.50, 0.58, 0.95);
  vec3 cRec = vec3(1.00, 0.22, 0.36);
  vec3 cThink = vec3(0.52, 0.38, 1.00);
  vec3 cSpeak = vec3(0.28, 0.86, 1.00);
  vec3 col = cIdle * uIdle + cRec * uListen + cThink * uThink + cSpeak * uSpeak;
  vec3 aIdle = vec3(0.95, 0.45, 0.80);
  vec3 aRec = vec3(1.00, 0.62, 0.26);
  vec3 aThink = vec3(0.30, 0.88, 1.00);
  vec3 aSpeak = vec3(0.78, 0.40, 1.00);
  vec3 col2 = aIdle * uIdle + aRec * uListen + aThink * uThink + aSpeak * uSpeak;

  // tło: ciemna głębia z mgławicą w kolorach stanu
  vec3 bg = vec3(0.020, 0.024, 0.045);
  float neb = fbm(uv * 1.3 + vec2(t * 0.045, -t * 0.03));
  float neb2 = fbm(uv * 2.1 - vec2(t * 0.03, t * 0.05) + 4.0);
  vec3 outc = bg;
  outc += col * (0.040 + 0.10 * lvl) * smoothstep(1.35, 0.0, r) * (0.55 + neb);
  outc += col2 * 0.05 * smoothstep(1.4, 0.2, r) * neb2 * (0.4 + lvl);

  // pył świetlny
  vec2 g = uv * 11.0 + vec2(t * 0.06, t * 0.035);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float rnd = hash(cell);
  vec2 off = (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.7;
  float star = smoothstep(0.075, 0.0, length(f - off)) * step(0.62, rnd);
  star *= 0.5 + 0.5 * sin(t * (1.0 + rnd * 3.0) + rnd * 20.0);
  outc += mix(col, col2, rnd) * star * 0.55 * smoothstep(1.2, 0.25, r) * (0.35 + lvl);

  // rdzeń: „kropka nagrywania”
  float breath = 0.5 + 0.5 * sin(uT * 1.15);
  float r0 = 0.165 + 0.012 * breath * (1.0 - active) + 0.085 * lvl;
  float d = r - r0;
  float coreMask = smoothstep(0.010, -0.010, d);
  vec3 coreCol = mix(col * 1.25, col2, smoothstep(0.0, r0, r) * 0.55);
  float spec = pow(max(0.0, 1.0 - length(uv - vec2(-0.055, 0.07)) / (r0 * 0.95)), 3.0);
  coreCol += vec3(1.0) * spec * 0.55;
  coreCol *= 1.0 + 0.10 * sin(r * 38.0 - t * 2.4) * uThink;
  outc = mix(outc, coreCol, coreMask);
  outc += col * exp(-max(d, 0.0) * 9.0) * (0.35 + 0.65 * lvl) * (1.0 - coreMask * 0.5);

  // pierścienie fali: falują według widma głosu
  float bnd = texture2D(uBands, vec2(abs(ang * 2.0 - 1.0), 0.5)).r;
  vec3 ringAcc = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float k = fi / 6.0;
    float base = r0 + 0.085 + fi * 0.075 + lvl * 0.015 * fi;
    vec2 dir2 = vec2(cos(ang * TAU), sin(ang * TAU));
    float wob = (fbm(dir2 * 1.7 + vec2(fi * 3.1 + t * 0.22, fi * 1.7 - t * 0.17)) - 0.5) * 0.06 * (0.5 + 2.4 * lvl);
    wob += bnd * 0.085 * (1.0 - k * 0.55) * active;
    wob += sin(ang * TAU * (2.0 + fi) + t * (0.6 + fi * 0.15)) * 0.006 * (0.4 + lvl);
    float dist = abs(r - (base + wob));
    float thick = 0.0032 + 0.0038 * (1.0 - k) + bnd * 0.0045 * active;
    float line = smoothstep(thick, 0.0, dist);
    float halo = exp(-dist * 55.0) * 0.30;
    // w myśleniu pierścienie rozpadają się na obracające się łuki
    float spin = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    float arcs = smoothstep(-0.15, 0.55, sin(TAU * (ang * (2.0 + fi) + t * spin * (0.12 + 0.05 * fi))));
    float gate = mix(1.0, arcs, uThink);
    float haloGate = mix(1.0, 0.25 + 0.75 * arcs, uThink);
    float vis = (1.0 - 0.80 * k) * (0.55 + 0.45 * smoothstep(0.0, 0.4, lvl + uThink * 0.5 + uIdle * 0.25));
    vec3 rc = mix(col, col2, k * 0.9 + 0.1 * sin(ang * TAU + t * 0.5));
    ringAcc += rc * (line * gate + halo * haloGate) * vis;
  }
  outc += ringAcc;

  // fale rozchodzące się od rdzenia podczas mowy i nasłuchu
  for (int j = 0; j < 3; j++) {
    float ph = fract(uT * 0.32 + float(j) / 3.0);
    float rr = r0 + 0.06 + ph * 0.80;
    float amp = (1.0 - ph) * (1.0 - ph) * active * (0.25 + 1.1 * lvl);
    float w = smoothstep(0.022, 0.0, abs(r - rr));
    outc += mix(col, col2, ph) * w * amp * 0.9;
  }

  // winieta i mapowanie tonów
  outc *= smoothstep(1.85, 0.35, r) * 0.55 + 0.45;
  outc = vec3(1.0) - exp(-outc * 1.35);
  outc += (hash(gl_FragCoord.xy + fract(uT)) - 0.5) / 255.0;
  gl_FragColor = vec4(outc, 1.0);
}
`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
