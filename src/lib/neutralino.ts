export function isNeutralinoApp(): boolean {
  return typeof window !== "undefined" && "NL_PORT" in window;
}