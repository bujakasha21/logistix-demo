// Better Auth error codes → messages for users
const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Pogrešan email ili lozinka.",
  EMAIL_NOT_VERIFIED: "Email još nije potvrđen. Otvori link koji smo ti poslali.",
  USER_ALREADY_EXISTS: "Nalog sa ovim emailom već postoji. Prijavi se.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Nalog sa ovim emailom već postoji. Prijavi se.",
  PASSWORD_TOO_SHORT: "Lozinka mora imati najmanje 8 znakova.",
  PASSWORD_TOO_LONG: "Lozinka je preduga.",
  INVALID_EMAIL: "Email adresa nije ispravna.",
  INVALID_TOKEN: "Link nije važeći ili je već iskorišten.",
  TOKEN_EXPIRED: "Link je istekao. Zatraži novi.",
  // OAuth errors come back as ?error=... in the URL
  email_not_found: "Facebook nije poslao email adresu. Registruj se emailom ili dozvoli pristup emailu.",
  access_denied: "Prijava je otkazana.",
  account_not_linked: "Nalog sa ovim emailom već postoji. Prijavi se lozinkom.",
};

export function authErrorMessage(code?: string | null, status?: number) {
  // 429: too many attempts from this address (rateLimit in auth.ts)
  if (status === 429) return "Previše pokušaja. Sačekaj par minuta pa pokušaj ponovo.";
  if (!code) return "Nešto nije u redu. Pokušaj ponovo.";
  return MESSAGES[code] ?? "Nešto nije u redu. Pokušaj ponovo.";
}
