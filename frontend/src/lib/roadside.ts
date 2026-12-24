import { msg } from "./i18n/core";
import type { ProblemKind } from "./offers";

/** From bihamk.ba and ams-rs.com, checked 24.12.2026. `abroad`: from a foreign number or outside BiH */
export const ROAD_SERVICES = [
  { name: "BIHAMK", number: "1282", abroad: "+387 33 282 100" },
  { name: "AMS RS", number: "1285", abroad: "+387 51 341 285" },
];

export const EMERGENCY = [
  { name: msg("Hitna pomoć"), number: "124" },
  { name: msg("Policija"), number: "122" },
  { name: msg("Vatrogasci"), number: "123" },
];

export const PROBLEMS: Record<ProblemKind, string> = {
  breakdown: msg("Kvar na vozilu"),
  tyre: msg("Probušena guma"),
  accident: msg("Saobraćajna nezgoda"),
  other: msg("Zastoj na putu"),
};

export const telHref = (number: string) => `tel:${number.replace(/\s/g, "")}`;
