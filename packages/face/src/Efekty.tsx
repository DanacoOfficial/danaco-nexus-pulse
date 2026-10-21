import type * as React from "react";
// @nexus-ziko/face — postprocessing sceny: głębia ostrości (ostre oczy, tło w bokeh), bloom (iskry sieci, oczy,
// węzły), winieta i ziarno kinowe. Siła bloomu rośnie ze stanem rozmowy. Wyłączalne właściwością (urządzenia słabe /
// preferencja ograniczonego ruchu).
import { Bloom, DepthOfField, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import type { StanAsystenta } from "@nexus-ziko/contracts";
import { stanySwiatla } from "@nexus-ziko/ui";
import { PUNKT_SKUPIENIA } from "./paleta";

export function Efekty({ stan, wlaczone = true }: { stan: StanAsystenta; wlaczone?: boolean }): React.JSX.Element | null {
  if (!wlaczone) return null;
  const s = stanySwiatla[stan];
  return (
    <EffectComposer multisampling={0}>
      <DepthOfField target={PUNKT_SKUPIENIA} focalLength={0.012} bokehScale={1.8} height={720} />
      <Bloom
        mipmapBlur
        luminanceThreshold={0.5}
        luminanceSmoothing={0.2}
        intensity={0.8 + 0.7 * s.intensywnosc}
        radius={0.7}
      />
      <Vignette eskil={false} offset={0.2} darkness={0.9} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.3} />
    </EffectComposer>
  );
}
