/**
 * The shape of the user data we store after login/register.
 * This matches what the backend's AuthResponse returns.
 */
export interface AuthUser {
    token: string;
    role: "GodChild" | "Priest";
    mustChangePassword: boolean;
    formalName: string;
    spiritualName: string;
    phoneNumber: string;
    email?: string;
    profilePictureUrl?: string | null; 
  }
  
  // ── Storage Keys ────────────────────────────────
  const USER_KEY = "theway_user";
  
  // ── Save ────────────────────────────────────────
  export function saveAuth(user: AuthUser): void {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
  
  // ── Read ────────────────────────────────────────
  export function getStoredUser(): AuthUser | null {
    if (typeof window === "undefined") return null;
  
    const data = localStorage.getItem(USER_KEY);
    if (!data) return null;
  
    try {
      return JSON.parse(data) as AuthUser;
    } catch {
      return null;
    }
  }
  
  export function getToken(): string | null {
    const user = getStoredUser();
    return user?.token ?? null;
  }
  
  // ── Server-Side Token Validation ────────────────
  const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5111";
  
  export async function validateTokenWithServer(token: string): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/validate`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.ok;
    } catch {
      // Network error — can't reach server; allow offline access
      return true;
    }
  }
  
  // ── Read the token's payload ─────────────────────
  // JWTs use base64URL ("-" and "_" instead of "+" and "/", no "=" padding), and
  // our tokens contain UTF-8 (Amharic names). Plain atob() throws on "-"/"_" and
  // garbles UTF-8, which made valid tokens look expired. Decode properly instead.
  export function decodeTokenPayload(token: string): Record<string, unknown> | null {
    try {
      const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
      const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return null;
    }
  }

  // The server writes ClaimTypes.NameIdentifier, which the .NET token handler
  // shortens to "nameid".
  export function getUserIdFromToken(token: string): string | null {
    const payload = decodeTokenPayload(token);
    const id =
      payload?.nameid ??
      payload?.["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"];
    return typeof id === "string" ? id : null;
  }

  // ── Token Expiry Check ───────────────────────────
  export function isTokenExpired(token: string): boolean {
    const exp = decodeTokenPayload(token)?.exp;
    return typeof exp !== "number" || exp * 1000 < Date.now();
  }

  // ── Clear (Logout) ──────────────────────────────
  export function clearAuth(): void {
    localStorage.removeItem(USER_KEY);
  }
  
