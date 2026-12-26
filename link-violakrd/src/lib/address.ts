/**
 * Short addresses, like zofia.violakrd.com. Hostinger sends each one to the
 * relay folder (relay/index.php), which shows the page Bio keeps under that name.
 */
export const addressDomain = "violakrd.com";
/** `ready` is true once the address has really answered: only then links and QR codes use it. */
export type PageAddress = { name: string; ready: boolean };

/** Names that belong to the agency's own services, also when they are offline. */
const taken = new Set(["www", "mail", "ftp", "smtp", "imap", "pop", "webmail", "autodiscover", "autoconfig", "cpanel", "admin", "api", "app", "ai", "at", "bio", "workspace", "workspace-php", "workspace-bio", "workspace-logo", "website", "system", "guard", "review", "brief", "logo", "branding", "clientscalendar", "clientreport", "meta-mcp-api", "files", "assets", "pass", "ns1", "ns2", "viola-push-staging", "web3", "viola3", "work2", "newv", "versaqr"]);

export const addressHost = (name: string) => `${name}.${addressDomain}`;
export const cleanAddress = (value: unknown) => String(value ?? "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/g, "");

/** An error message, or "" when the name can be used. */
export function addressProblem(name: string): string {
  if (name.length < 2) return "The address must be at least 2 characters.";
  if (cleanAddress(name) !== name) return "Use only letters, numbers and dashes.";
  return taken.has(name) ? `${addressHost(name)} is used by another Viola service. Choose another name.` : "";
}

export function normalizeAddress(value: unknown): PageAddress | undefined {
  const raw = value as Partial<PageAddress> | null | undefined;
  return raw && typeof raw === "object" && typeof raw.name === "string" && !addressProblem(raw.name) ? { name: raw.name, ready: raw.ready === true } : undefined;
}

/** The full address of a page whose short address works, else "". */
export const ownAddress = (address?: PageAddress) => address?.ready ? `https://${addressHost(address.name)}` : "";
