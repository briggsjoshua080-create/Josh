/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" switches Fakundiae Pro on for this build (see lib/plan.ts). */
  readonly VITE_PRO_ENABLED?: string;
}

declare module "@fontsource-variable/instrument-sans";
declare module "@fontsource-variable/newsreader";
declare module "@fontsource-variable/newsreader/wght-italic.css";
