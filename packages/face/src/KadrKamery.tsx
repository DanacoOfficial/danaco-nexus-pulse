// @nexus-ziko/face — kadr filmowy niezależny od proporcji ekranu: głowa ok. 55% wysokości, oczy w górnej trzeciej, cała
// głowa w kadrze (czubek z zapasem), na wąskim ekranie (telefon) głowa mieści się w szerokości. Kamera bez pochylenia
// (pion bez zniekształceń perspektywy), patrzy w poziomie oczu.
import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import type * as THREE from "three";
import type { GeometriaGlowy } from "./sygnaly";

export interface OpcjeKadru {
  /** udział wysokości głowy w wysokości kadru */
  wysokoscGlowy?: number;
  /** największy udział szerokości głowy w szerokości kadru */
  szerokoscGlowy?: number;
}

/** Wysokość kadru (w jednostkach świata, na głębokości oczu) i środek kadru dla danej geometrii głowy i proporcji ekranu. */
export function obliczKadr(g: GeometriaGlowy, aspekt: number, o: OpcjeKadru = {}): { wysokosc: number; srodekY: number } {
  const udzial = o.wysokoscGlowy ?? 0.55;
  const szer = o.szerokoscGlowy ?? 0.82;
  const h = g.gora - g.dol;
  const wysokosc = Math.max(h / udzial, g.szerokosc / szer / Math.max(0.2, aspekt));
  // oczy w 1/3 od góry, ale czubek głowy zawsze z zapasem 4% kadru
  const gora = Math.max(g.oczy[1] + wysokosc / 3, g.gora + 0.04 * wysokosc);
  return { wysokosc, srodekY: gora - wysokosc / 2 };
}

export function KadrKamery({ glowa, opcje }: { glowa: GeometriaGlowy; opcje?: OpcjeKadru }): null {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    const kam = camera as THREE.PerspectiveCamera;
    if (!kam.isPerspectiveCamera) return;
    const { wysokosc, srodekY } = obliczKadr(glowa, size.width / size.height, opcje);
    const odleglosc = wysokosc / 2 / Math.tan((kam.fov * Math.PI) / 360);
    kam.position.set(glowa.oczy[0], srodekY, glowa.oczy[2] + odleglosc);
    kam.lookAt(glowa.oczy[0], srodekY, glowa.oczy[2]);
    // baza kadru: twarz może przesuwać kamerę względem niej (śledzenie głowy), bez obracania
    kam.userData.kadrBaza = kam.position.clone();
    kam.near = Math.max(0.01, odleglosc * 0.05);
    kam.far = odleglosc * 40;
    kam.updateProjectionMatrix();
  }, [camera, size.width, size.height, glowa, opcje]);
  return null;
}
