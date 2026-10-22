import type * as React from "react";
// @nexus-ziko/face — postprocessing sceny: głębia ostrości na oczach (tło w bokeh), bloom tylko dla naprawdę jasnych
// miejsc (sieć, tęczówki, iskry — próg 0,85, skóra nie „rozlewa się”), wygładzanie krawędzi (MSAA + SMAA), winieta i
// delikatne ziarno kinowe. Siła bloomu rośnie ze stanem rozmowy. Wyłączalne (urządzenia słabe / ograniczony ruch).
import { Bloom, DepthOfField, EffectComposer, Noise, SMAA, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import type { StanAsystenta } from "@nexus-ziko/contracts";
import { stanySwiatla } from "@nexus-ziko/ui";
import type * as THREE from "three";
import { PUNKT_SKUPIENIA } from "./paleta";

export function Efekty({
  stan,
  wlaczone = true,
  punkt = PUNKT_SKUPIENIA,
  zakresOstrosci = 1.8,
}: {
  stan: StanAsystenta;
  wlaczone?: boolean;
  /** punkt ostrości (oczy) w świecie sceny */
  punkt?: THREE.Vector3;
  /** głębokość strefy ostrej w jednostkach świata (twarz ostra, tło w bokeh) */
  zakresOstrosci?: number;
}): React.JSX.Element | null {
  if (!wlaczone) return null;
  const s = stanySwiatla[stan];
  return (
    <EffectComposer multisampling={4}>
      <DepthOfField target={punkt} worldFocusRange={zakresOstrosci} bokehScale={1.6} height={720} />
      <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.12} intensity={0.55 + 0.55 * s.intensywnosc} radius={0.62} />
      <Vignette eskil={false} offset={0.22} darkness={0.85} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.1} />
      <SMAA />
    </EffectComposer>
  );
}
