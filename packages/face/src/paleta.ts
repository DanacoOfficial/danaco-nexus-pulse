// @nexus-ziko/face — stałe sceny: ciepły akcent (bursztyn) jako kontra do zimnej palety Grafit-cyjan (wzorce: cyjan
// dominujący + pomarańczowe węzły i kontra), kierunki świateł w przestrzeni kamery (światło dzielone: chłodne z lewej
// góry, ciepłe z prawej zza głowy).
import * as THREE from "three";

/** Ciepły akcent sceny — kontra, węzły, część cząstek. Token zestawu barw ekranu twarzy (księga marki, rozdz. „Scena"). */
export const AKCENT = "#ffa64d";

/** Kierunek światła głównego (chłodne, z lewej góry przed twarzą) i kontry (ciepłe, z prawej, lekko zza głowy). */
export const SWIATLO_KLUCZ = new THREE.Vector3(-0.55, 0.5, 0.65).normalize();
export const SWIATLO_KONTRA = new THREE.Vector3(0.9, 0.15, -0.3).normalize();

/** Punkt skupienia kadru (wysokość oczu w scenie) — kamera i głębia ostrości patrzą tutaj. */
export const PUNKT_SKUPIENIA = new THREE.Vector3(0, 0.25, 0.6);
