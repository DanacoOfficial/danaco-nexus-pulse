// @nexus-ziko/face — sterowanie i render animowanej twarzy 3D Nexus Ziko: twarz (ARKit/TalkingHead, glTF, proceduralna),
// tło sceny, postprocessing, kadr kamery, lip-sync PL i harmonogram ust.
export { NexusFace } from "./NexusFace";
export type { WlasciwosciTwarzy } from "./NexusFace";
export { Tlo } from "./Tlo";
export { Efekty } from "./Efekty";
export { KadrKamery, obliczKadr } from "./KadrKamery";
export { AKCENT } from "./paleta";
export { GLOWA_ARKIT, OCZY_ARKIT, UKLAD_TLA_ARKIT } from "./AwatarArkit";
export { GLOWA_GLTF } from "./GltfFace";
export { HarmonogramMowy } from "./harmonogram";
export { LipsyncPl, liczbaSlownie } from "./lipsync-pl";
export type { SygnalyTwarzy, GeometriaGlowy } from "./sygnaly";
export { GranicaBledu } from "./GranicaBledu";
