import type * as React from "react";
// @nexus-ziko/face — aureola za głową awatara ARKit: miękka poświata w kolorze stanu i bursztynowe „żyły” z węzłami
// rozchodzące się od sylwetki (za ostrością — głębia ostrości robi z nich bokeh). Jedna płaszczyzna, addytywnie.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { UniformySzkla } from "./szklo";

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uCzas;
  uniform vec3 uKolor;
  uniform vec3 uAkcent;
  uniform float uIntensywnosc;
  uniform float uWejscie;
  varying vec2 vUv;
  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  void main() {
    // płaszczyzna 1 × 1 m, środek na wysokości oczu
    vec2 p = vUv - 0.5;
    float r = length(p * vec2(1.0, 0.82));
    float ang = atan(p.y, p.x);
    vec3 col = uKolor * exp(-r * r * 30.0) * (0.12 + 0.08 * uIntensywnosc);
    // żyły: promieniste tory z falowaniem, co drugi tor obecny
    float lanes = 44.0;
    float a = ang / 6.2832 * lanes;
    float id = floor(a);
    float h = hash21(vec2(id, 3.0));
    float wob = 0.5 + 0.3 * sin(r * 24.0 + h * 12.0 + uCzas * 0.2) * smoothstep(0.14, 0.4, r);
    float d = abs(fract(a) - wob) / lanes * 6.2832 * r;
    float span = smoothstep(0.16, 0.24, r) * (1.0 - smoothstep(0.3 + 0.12 * h, 0.5, r));
    float present = step(0.48, h);
    float vein = (1.0 - smoothstep(0.0005, 0.0022, d)) * present * span;
    float pulse = pow(fract(r * 2.4 - uCzas * 0.22 + h * 4.0), 12.0);
    // węzły na żyłach
    float k = floor(r * 10.0 + h * 7.0);
    float nodeT = fract(r * 10.0 + h * 7.0) - 0.5;
    float node = exp(-nodeT * nodeT * 260.0) * (1.0 - smoothstep(0.0, 0.006, d)) * present * span * step(0.45, hash21(vec2(id, k)));
    vec3 warm = mix(uAkcent, vec3(1.0, 0.86, 0.62), pulse);
    col += warm * (vein * (0.12 + 1.0 * pulse) + node * 1.2);
    gl_FragColor = vec4(col * uWejscie, 1.0);
  }
`;

/** Aureola za głową: płaszczyzna ustawiana co klatkę na wysokości oczu modelu (On i Ona mają inny wzrost). */
export function HeadHalo({ uniforms }: { uniforms: UniformySzkla }): React.JSX.Element {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uCzas: uniforms.uCzas,
          uKolor: uniforms.uKolor,
          uAkcent: uniforms.uAkcent,
          uIntensywnosc: uniforms.uIntensywnosc,
          uWejscie: uniforms.uWejscie,
        },
      }),
    [uniforms],
  );
  useEffect(() => () => material.dispose(), [material]);
  useFrame(() => {
    if (mesh.current) mesh.current.position.y = uniforms.uOczyY.value + 0.01;
  });
  return (
    <mesh ref={mesh} position={[0, 1.66, -0.14]} material={material} renderOrder={-1}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  );
}
