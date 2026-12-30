import { ApiError } from "./api";

// The server answers in English. These are the answers a person can actually
// run into, each with its text in the app's language.
const KNOWN: Record<string, string> = {
  "Invalid email or password.": "auth.wrong_login",
  "This account has been deactivated.": "auth.deactivated",
  "A user with this email already exists.": "auth.email_taken",
  "Invalid phone number format.": "auth.phone_invalid_example",
  "Current password is incorrect.": "auth.wrong_current_password",
};

/**
 * What to show when a request failed, always in the app's language.
 * Anything we have no text for gets the screen's own `fallback` text, never
 * the server's English.
 */
export function errorText(err: unknown, t: (key: string) => string, fallback: string): string {
  if (err instanceof ApiError) {
    const key = KNOWN[err.message];
    return t(key ?? fallback);
  }
  // fetch() throws a TypeError when the server can't be reached at all
  if (err instanceof TypeError) return t("common.no_connection");
  return t(fallback);
}
