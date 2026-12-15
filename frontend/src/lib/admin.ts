import type { Role } from "./profile";

export type AdminUser = {
  user_id: string;
  name: string | null;
  email: string | null;
  role: Role;
  is_admin: boolean;
  created_at: string;
  blocked_at: string | null;
  blocked_reason: string | null;
  requests: number;
  offers: number;
  carrier: {
    type: "individual" | "company";
    display_name: string | null;
    company_id_number: string | null;
    company_verified: boolean;
    base_city: string | null;
    setup_step: number;
  } | null;
};
