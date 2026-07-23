const ACCESS_CERT_CACHE_SECONDS = 60 * 60;
const MAX_ACCESS_TOKEN_LENGTH = 16 * 1024;

interface AccessJwtHeader {
  alg?: unknown;
  kid?: unknown;
}

export interface AccessJwtClaims {
  aud?: string | string[];
  email?: string;
  exp?: number;
  iss?: string;
  nbf?: number;
}

export type AccessSigningKeyResolver = (
  teamDomain: string,
  keyId: string,
) => Promise<JsonWebKey | undefined>;

interface AccessJwk extends JsonWebKey {
  alg: "RS256";
  kid: string;
  kty: "RSA";
}

interface AccessJwks {
  keys: AccessJwk[];
}

interface CachedJwks {
  expiresAt: number;
  keys: AccessJwk[];
  teamDomain: string;
}

let cachedJwks: CachedJwks | undefined;
const importedKeys = new Map<string, CryptoKey>();

export class AccessVerificationUnavailableError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "AccessVerificationUnavailableError";
  }
}

function normalizeTeamDomain(value: string) {
  const url = new URL(value);

  if (url.protocol !== "https:" || url.pathname !== "/") {
    throw new Error("The Access team domain must be an HTTPS origin.");
  }

  return url.origin;
}

function decodeBase64Url(value: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) {
    throw new Error("Invalid base64url value.");
  }

  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function decodeJsonPart<T>(value: string) {
  const decoded = new TextDecoder().decode(decodeBase64Url(value));
  return JSON.parse(decoded) as T;
}

function isAccessJwks(value: unknown): value is AccessJwks {
  return (
    typeof value === "object" &&
    value !== null &&
    "keys" in value &&
    Array.isArray(value.keys) &&
    value.keys.every(
      (key) =>
        typeof key === "object" &&
        key !== null &&
        key.kty === "RSA" &&
        key.alg === "RS256" &&
        typeof key.kid === "string",
    )
  );
}

async function fetchJwks(teamDomain: string, forceRefresh = false) {
  if (
    !forceRefresh &&
    cachedJwks?.teamDomain === teamDomain &&
    cachedJwks.expiresAt > Date.now()
  ) {
    return cachedJwks.keys;
  }

  let response: Response;

  try {
    response = await fetch(`${teamDomain}/cdn-cgi/access/certs`);
  } catch (error) {
    throw new AccessVerificationUnavailableError(
      "Could not reach the Cloudflare Access signing keys.",
      { cause: error },
    );
  }

  if (!response.ok) {
    throw new AccessVerificationUnavailableError(
      `Cloudflare Access signing keys returned ${response.status}.`,
    );
  }

  let body: unknown;

  try {
    body = await response.json();
  } catch (error) {
    throw new AccessVerificationUnavailableError(
      "Cloudflare Access returned invalid signing keys.",
      { cause: error },
    );
  }

  if (!isAccessJwks(body)) {
    throw new AccessVerificationUnavailableError(
      "Cloudflare Access returned unsupported signing keys.",
    );
  }

  cachedJwks = {
    teamDomain,
    keys: body.keys,
    expiresAt: Date.now() + ACCESS_CERT_CACHE_SECONDS * 1_000,
  };

  return body.keys;
}

async function findSigningKey(teamDomain: string, keyId: string) {
  let keys = await fetchJwks(teamDomain);
  let key = keys.find((candidate) => candidate.kid === keyId);

  if (!key) {
    keys = await fetchJwks(teamDomain, true);
    key = keys.find((candidate) => candidate.kid === keyId);
  }

  return key;
}

async function importSigningKey(
  teamDomain: string,
  keyId: string,
  jwk: JsonWebKey,
) {
  const cacheKey = `${teamDomain}:${keyId}`;
  const cachedKey = importedKeys.get(cacheKey);

  if (cachedKey) return cachedKey;

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256",
    },
    false,
    ["verify"],
  );

  importedKeys.set(cacheKey, key);
  return key;
}

function hasExpectedAudience(
  audience: AccessJwtClaims["aud"],
  expectedAudience: string,
) {
  return typeof audience === "string"
    ? audience === expectedAudience
    : Array.isArray(audience) && audience.includes(expectedAudience);
}

export async function verifyAccessJwt(
  token: string,
  teamDomainInput: string,
  expectedAudience: string,
  resolveSigningKey: AccessSigningKeyResolver = findSigningKey,
) {
  if (!token || token.length > MAX_ACCESS_TOKEN_LENGTH) return;

  let teamDomain: string;
  let encodedHeader: string;
  let encodedPayload: string;
  let encodedSignature: string;
  let header: AccessJwtHeader;
  let claims: AccessJwtClaims;

  try {
    teamDomain = normalizeTeamDomain(teamDomainInput);
    const parts = token.split(".");

    if (parts.length !== 3 || parts.some((part) => !part)) return;

    [encodedHeader, encodedPayload, encodedSignature] = parts as [
      string,
      string,
      string,
    ];
    header = decodeJsonPart<AccessJwtHeader>(encodedHeader);
    claims = decodeJsonPart<AccessJwtClaims>(encodedPayload);
  } catch {
    return;
  }

  if (
    typeof header !== "object" ||
    header === null ||
    typeof claims !== "object" ||
    claims === null ||
    header.alg !== "RS256" ||
    typeof header.kid !== "string" ||
    typeof claims.iss !== "string" ||
    claims.iss.replace(/\/$/, "") !== teamDomain ||
    typeof claims.exp !== "number" ||
    typeof claims.email !== "string" ||
    !hasExpectedAudience(claims.aud, expectedAudience)
  ) {
    return;
  }

  const now = Math.floor(Date.now() / 1_000);

  if (
    claims.exp <= now ||
    (typeof claims.nbf === "number" && claims.nbf > now)
  ) {
    return;
  }

  const jwk = await resolveSigningKey(teamDomain, header.kid);

  if (!jwk) return;

  try {
    const key = await importSigningKey(teamDomain, header.kid, jwk);
    const verified = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      decodeBase64Url(encodedSignature),
      new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`),
    );

    return verified ? claims : undefined;
  } catch {
    return;
  }
}
