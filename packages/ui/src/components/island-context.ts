import { createContext } from "react";

/** Structural contract so hosts can supply their own mounting runtime. */
export const IslandContext = createContext<{
  surface: HTMLElement;
  portal: HTMLElement;
} | null>(null);
