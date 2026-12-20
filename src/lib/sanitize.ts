const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#x27;",
  "/": "&#x2F;",
  "`": "&#x60;",
  "=": "&#x3D;",
};

function escapeChar(ch: string): string {
  return HTML_ENTITIES[ch] ?? ch;
}

export function sanitizeHtml(input: string): string {
  if (typeof input !== "string") return "";
  return input.replace(/[&<>"'\/`=]/g, escapeChar);
}

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

export function validateEmail(email: string): boolean {
  if (typeof email !== "string") return false;
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254) return false;
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return false;
  const localPart = trimmed.slice(0, atIndex);
  if (localPart.length > 64) return false;
  if (localPart.startsWith(".") || localPart.endsWith(".")) return false;
  if (localPart.includes("..")) return false;
  const domainPart = trimmed.slice(atIndex + 1);
  if (domainPart.startsWith(".") || domainPart.endsWith(".")) return false;
  if (domainPart.includes("..")) return false;
  return EMAIL_REGEX.test(trimmed);
}

export function validatePassword(password: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (typeof password !== "string") {
    return { valid: false, errors: ["Password must be a string"] };
  }
  if (password.length < 8) errors.push("Password must be at least 8 characters");
  if (password.length > 200) errors.push("Password must not exceed 200 characters");
  if (!/[a-z]/.test(password)) errors.push("Password must contain at least one lowercase letter");
  if (!/[A-Z]/.test(password)) errors.push("Password must contain at least one uppercase letter");
  if (!/[0-9]/.test(password)) errors.push("Password must contain at least one digit");
  if (!/[^a-zA-Z0-9]/.test(password)) errors.push("Password must contain at least one special character");
  return { valid: errors.length === 0, errors };
}
