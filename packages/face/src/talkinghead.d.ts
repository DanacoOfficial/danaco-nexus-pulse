// Deklaracja typów biblioteki @met4citizen/talkinghead (MIT, bez własnych typów) — tylko część używana przez
// AwatarArkit (tryb avatarOnly we własnej scenie three/R3F).
declare module "@met4citizen/talkinghead" {
  import type { Camera, Object3D } from "three";

  export interface StanKluczaKsztaltu {
    value: number;
    realtime: number | null;
    fixed: number | null;
    system: number | null;
    needsUpdate: boolean;
  }

  export interface OpcjeTalkingHead {
    avatarOnly?: boolean;
    avatarOnlyScene?: Object3D | null;
    avatarOnlyCamera?: Camera | null;
    lipsyncModules?: string[];
    lipsyncLang?: string;
    modelFPS?: number;
    modelMovementFactor?: number;
    avatarMood?: string;
    avatarIdleEyeContact?: number;
    avatarIdleHeadMove?: number;
    avatarSpeakingEyeContact?: number;
    avatarSpeakingHeadMove?: number;
    avatarIgnoreCamera?: boolean;
    update?: ((dt: number) => void) | null;
  }

  export interface AwatarTalkingHead {
    url: string;
    body?: "M" | "F";
    avatarMood?: string;
    lipsyncLang?: string;
    baseline?: Record<string, number>;
    avatarIdleEyeContact?: number;
    avatarIdleHeadMove?: number;
    avatarSpeakingEyeContact?: number;
    avatarSpeakingHeadMove?: number;
  }

  export interface ProcesorLipsync {
    preProcessText(s: string): string;
    wordsToVisemes(w: string): { words: string; visemes: string[]; times: number[]; durations: number[] };
  }

  export class TalkingHead {
    constructor(node: HTMLElement | null, opt?: OpcjeTalkingHead);
    armature: Object3D | null;
    mtAvatar: Record<string, StanKluczaKsztaltu>;
    animMoods: Record<string, { baseline: Record<string, number>; speech: Record<string, number>; anims: unknown[] }>;
    animTemplateBlink: { name: string; alt: { p?: number; delay: number[]; dt: unknown[]; vs: unknown }[] };
    animTemplateEyes: object;
    animQueue: { template: { name: string } }[];
    animFactory(szablon: object, loop?: boolean | number): { template: { name: string } };
    poseTemplates: Record<string, object>;
    setPoseFromTemplate(szablon: object | undefined, ms?: number): void;
    lipsync: Record<string, ProcesorLipsync>;
    isSpeaking: boolean;
    stateName: string;
    isRunning: boolean;
    objectHead: Object3D;
    objectNeck: Object3D;
    objectLeftEye: Object3D;
    objectRightEye: Object3D;
    showAvatar(avatar: AwatarTalkingHead, onprogress?: ((e: ProgressEvent) => void) | null): Promise<void>;
    animate(dt: number): void;
    start(): void;
    stop(): void;
    dispose(): void;
    setMood(mood: string): void;
    getMood(): string;
    makeEyeContact(ms: number): void;
    lookAhead(ms: number): void;
    lookAt(x: number | null, y: number | null, ms: number): void;
    lookAtCamera(ms: number): void;
    setValue(mt: string, val: number, ms?: number | null): void;
    setFixedValue(mt: string, val: number | null, ms?: number | null): void;
    playGesture(name: string, dur?: number, mirror?: boolean, ms?: number): void;
    stopSpeaking(): void;
  }
}
