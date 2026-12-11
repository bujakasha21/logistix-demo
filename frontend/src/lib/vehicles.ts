import { Car, Container, Snowflake, Truck, Van, type LucideIcon } from "lucide-react";

export const VEHICLES: Record<string, string> = {
  van: "Kombi",
  truck: "Kamion",
  tarp_truck: "Kamion s ceradom",
  semi: "Šleper",
  car_trailer: "Auto-prikolica",
  refrigerated: "Hladnjača",
};

export const VEHICLE_ICONS: Record<string, LucideIcon> = {
  van: Van,
  truck: Truck,
  tarp_truck: Truck,
  semi: Container,
  car_trailer: Car,
  refrigerated: Snowflake,
};
