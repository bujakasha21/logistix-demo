import { Car, Container, Snowflake, Truck, Van, type LucideIcon } from "lucide-react";

export const VEHICLES: Record<string, string> = {
  van: "Kombi",
  truck: "Kamion",
  tarp_truck: "Kamion s ceradom",
  semi: "Šleper",
  car_trailer: "Auto-prikolica",
  refrigerated: "Hladnjača",
};

/** Weight classes a carrier picks from; a vehicle keeps the top of its class in kg */
export const PAYLOAD_CLASSES = [
  { kg: 3500, label: "Do 3,5 t" },
  { kg: 7500, label: "3,5 – 7,5 t" },
  { kg: 12000, label: "7,5 – 12 t" },
  { kg: 40000, label: "Preko 12 t" },
] as const;

/** Older vehicles were saved with an exact number; they show as their class */
export function payloadClass(kg: number) {
  return (PAYLOAD_CLASSES.find((c) => kg <= c.kg) ?? PAYLOAD_CLASSES[PAYLOAD_CLASSES.length - 1]).label;
}

export const VEHICLE_ICONS: Record<string, LucideIcon> = {
  van: Van,
  truck: Truck,
  tarp_truck: Truck,
  semi: Container,
  car_trailer: Car,
  refrigerated: Snowflake,
};
