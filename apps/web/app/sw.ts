/// <reference lib="webworker" />
// Service worker PWA Nexus Pulse (Serwist). Automatyczna aktualizacja: nowa wersja przejmuje od razu (skipWaiting +
// clientsClaim), a reloadOnOnline (konfiguracja) odświeża po powrocie sieci. Precache generuje Serwist z budowy.
import { defaultCache } from "@serwist/next/worker";
import { Serwist, type PrecacheEntry, type SerwistGlobalConfig } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST ?? [],
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: defaultCache,
});

serwist.addEventListeners();
