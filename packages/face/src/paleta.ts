// @nexus-ziko/face — stałe sceny: ciepły akcent (bursztyn) jako kontra do zimnej palety Grafit-cyjan (wzorce: cyjan
// dominujący + pomarańczowe węzły i kontra), kierunki świateł w przestrzeni kamery.
import * as THREE from "three";

/** Ciepły akcent sceny — kontra, węzły, część cząstek. Token zestawu barw ekranu twarzy (księga marki, rozdz. „Scena"). */
export const AKCENT = "#ffb060";

/** Kierunek światła głównego (chłodne, z góry-prawej od kamery) i kontry (ciepłe, zza głowy z lewej). */
export const SWIATLO_KLUCZ = new THREE.Vector3(0.55, 0.7, 0.45).normalize();
export const SWIATLO_KONTRA = new THREE.Vector3(-0.7, 0.25, -0.65).normalize();
