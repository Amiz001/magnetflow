/// <reference types="vite/client" />
import type { MagnetFlowAPI } from '@shared/types';

declare global {
  interface Window {
    magnetflow: MagnetFlowAPI;
  }
}

export {};
