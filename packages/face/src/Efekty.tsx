// @nexus-ziko/face — postprocessing sceny: bloom (poświata oczu, węzłów i sieci), winieta i ziarno kinowe.
// Siła bloomu rośnie ze stanem rozmowy. Wyłączalne właściwością (urządzenia słabe / preferencja ograniczonego ruchu).
import { Bloom, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import type { StanAsystenta } from "@nexus-ziko/contracts";
import { stanySwiatla } from "@nexus-ziko/ui";

export function Efekty({ stan, wlaczone = true }: { stan: StanAsystenta; wlaczone?: boolean }): JSX.Element | null {
  if (!wlaczone) return null;
  const s = stanySwiatla[stan];
  return (
    <EffectComposer multisampling={0}>
      <Bloom
        mipmapBlur
        luminanceThreshold={0.42}
        luminanceSmoothing={0.25}
        intensity={0.9 + 0.7 * s.intensywnosc}
        radius={0.75}
      />
      <Vignette eskil={false} offset={0.22} darkness={0.85} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.35} />
    </EffectComposer>
  );
}
