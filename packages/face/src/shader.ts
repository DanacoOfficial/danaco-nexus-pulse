// @nexus-ziko/face — shader „szklanej" skóry AI z siatką neuronową i rimem świetlnym sterowanym stanem rozmowy.
// Ciemna baza, świecący rim (fresnel), wędrujące impulsy po siatce; kolor i siła świecenia z uniformów.

export const vertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vPos;
  void main() {
    vec4 pozWid = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-pozWid.xyz);
    vPos = position;
    gl_Position = projectionMatrix * pozWid;
  }
`;

export const fragmentShader = /* glsl */ `
  precision highp float;
  uniform float uCzas;
  uniform vec3 uKolor;
  uniform float uIntensywnosc;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vPos;

  // prosta siatka obwodów: linie na podstawie pozycji
  float siatka(vec3 p) {
    vec3 g = abs(fract(p * 6.0) - 0.5);
    float linia = smoothstep(0.46, 0.5, max(max(g.x, g.y), g.z));
    return linia;
  }

  void main() {
    float fresnel = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 3.0);
    // wędrujące impulsy po siatce neuronowej
    float impuls = 0.5 + 0.5 * sin(uCzas * 2.0 + vPos.y * 10.0 + vPos.x * 6.0);
    float linie = siatka(vPos) * impuls;

    vec3 baza = uKolor * 0.06;
    vec3 swiecenie = uKolor * (fresnel * 1.6 + linie * 0.9) * uIntensywnosc;
    vec3 kolor = baza + swiecenie;
    float alfa = clamp(fresnel * 1.2 + linie * 0.5 + 0.08, 0.0, 1.0);
    gl_FragColor = vec4(kolor, alfa);
  }
`;

export function uniformyGlowy(kolor: [number, number, number], intensywnosc: number): Record<string, { value: unknown }> {
  return {
    uCzas: { value: 0 },
    uKolor: { value: kolor },
    uIntensywnosc: { value: intensywnosc },
  };
}
