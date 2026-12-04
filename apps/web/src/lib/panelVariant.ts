/**
 * Prototipo del rediseño del panel de callcentrever2 en `/panel-v2`, para
 * compararlo con el diseño actual (igual a Flex) en `/`.
 */
export type PanelVariant = "current" | "v2";

export const PANEL_V2_PATH = "/panel-v2";

export function panelVariant(pathname: string = window.location.pathname): PanelVariant {
  return pathname.replace(/\/+$/, "") === PANEL_V2_PATH ? "v2" : "current";
}
