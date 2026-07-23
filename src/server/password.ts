const ITERATIONS = 600_000;
const HASH_LENGTH_BYTES = 32;
const HASH_PATTERN =
  /^\$pbkdf2-sha256\$i=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

function decodeBase64(value: string) {
  const paddingLength = (4 - (value.length % 4)) % 4;
  const binary = atob(value + "=".repeat(paddingLength));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function equalBytes(left: Uint8Array, right: Uint8Array) {
  if (left.length !== right.length) {
    return false;
  }

  let difference = 0;

  for (let index = 0; index < left.length; index += 1) {
    const leftByte = left[index];
    const rightByte = right[index];

    if (leftByte === undefined || rightByte === undefined) {
      return false;
    }

    difference |= leftByte ^ rightByte;
  }

  return difference === 0;
}

export async function verifyPassword(encodedHash: string, password: string) {
  const match = HASH_PATTERN.exec(encodedHash);

  if (!match) {
    return false;
  }

  const [, encodedIterations, encodedSalt, encodedExpectedHash] = match;

  if (
    Number(encodedIterations) !== ITERATIONS ||
    !encodedSalt ||
    !encodedExpectedHash
  ) {
    return false;
  }

  try {
    const salt = decodeBase64(encodedSalt);
    const expectedHash = decodeBase64(encodedExpectedHash);

    if (salt.length < 16 || expectedHash.length !== HASH_LENGTH_BYTES) {
      return false;
    }

    const passwordKey = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveBits"],
    );
    const actualHash = new Uint8Array(
      await crypto.subtle.deriveBits(
        {
          name: "PBKDF2",
          hash: "SHA-256",
          salt,
          iterations: ITERATIONS,
        },
        passwordKey,
        HASH_LENGTH_BYTES * 8,
      ),
    );

    return equalBytes(actualHash, expectedHash);
  } catch {
    return false;
  }
}
