/// <reference types="vite/client" />

declare global {
  interface Window {
    __screenToFloor?: (clientX: number, clientY: number) => { x: number; y: number } | null;
    __startXRSession?: (mode?: 'immersive-vr' | 'immersive-ar') => Promise<void>;
    __exportRoomGLB?: () => Promise<string>;
    __exportRoomUSDZ?: () => Promise<string>;
    __onFurniturePointerDown?: (e: unknown) => void;
    __onOpeningPointerDown?: (e: unknown) => void;
  }
}

export {};
