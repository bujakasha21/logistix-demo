import { msg } from "./i18n/core";

// Better Auth error codes → messages for users
const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: msg("Pogrešan email ili lozinka."),
  EMAIL_NOT_VERIFIED: msg("Email još nije potvrđen. Otvori link koji smo ti poslali."),
  USER_ALREADY_EXISTS: msg("Nalog sa ovim emailom već postoji. Prijavi se."),
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: msg("Nalog sa ovim emailom već postoji. Prijavi se."),
  PASSWORD_TOO_SHORT: msg("Lozinka mora imati najmanje 8 znakova."),
  PASSWORD_TOO_LONG: msg("Lozinka je preduga."),
  INVALID_EMAIL: msg("Email adresa nije ispravna."),
  INVALID_TOKEN: msg("Link nije važeći ili je već iskorišten."),
  TOKEN_EXPIRED: msg("Link je istekao. Zatraži novi."),
  // OAuth errors come back as ?error=... in the URL
  email_not_found: msg("Facebook nije poslao email adresu. Registruj se emailom ili dozvoli pristup emailu."),
  access_denied: msg("Prijava je otkazana."),
  account_not_linked: msg("Nalog sa ovim emailom već postoji. Prijavi se lozinkom."),
};

/** Show it through t() */
export function authErrorMessage(code?: string | null, status?: number) {
  // 429: too many attempts from this address (rateLimit in auth.ts)
  if (status === 429) return msg("Previše pokušaja. Sačekaj par minuta pa pokušaj ponovo.");
  if (!code) return msg("Nešto nije u redu. Pokušaj ponovo.");
  return MESSAGES[code] ?? msg("Nešto nije u redu. Pokušaj ponovo.");
}
