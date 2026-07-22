import { emitKeypressEvents } from "node:readline";

const MINIMUM_PASSWORD_LENGTH = 12;
const ITERATIONS = 600_000;
const HASH_LENGTH_BYTES = 32;

function encodeBase64(bytes) {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replace(/=+$/, "");
}

async function derivePasswordHash(password, salt) {
  const passwordKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );

  return new Uint8Array(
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
}

async function readPassword() {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) {
    throw new Error("Run this command in an interactive terminal.");
  }

  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();

  return new Promise((resolve, reject) => {
    let password = "";

    const cleanup = () => {
      process.stdin.off("keypress", onKeypress);
      process.stdin.setRawMode(false);
      process.stdin.pause();
    };

    const onKeypress = (text, key) => {
      if (key.ctrl && key.name === "c") {
        cleanup();
        process.stdout.write("\n");
        reject(new Error("Cancelled."));
        return;
      }

      if (key.name === "return") {
        cleanup();
        process.stdout.write("\n");
        resolve(password);
        return;
      }

      if (key.name === "backspace") {
        password = password.slice(0, -1);
        return;
      }

      if (!key.ctrl && !key.meta && text) {
        password += text;
      }
    };

    process.stdin.on("keypress", onKeypress);
    process.stdout.write("Password: ");
  });
}

const password = process.env.ADMIN_PASSWORD ?? (await readPassword());

if (password.length < MINIMUM_PASSWORD_LENGTH) {
  throw new Error(
    `Password must contain at least ${MINIMUM_PASSWORD_LENGTH} characters.`,
  );
}

const salt = crypto.getRandomValues(new Uint8Array(16));
const derivedHash = await derivePasswordHash(password, salt);

const encodedHash = [
  "",
  "pbkdf2-sha256",
  `i=${ITERATIONS}`,
  encodeBase64(salt),
  encodeBase64(derivedHash),
].join("$");

process.stdout.write(`${encodedHash}\n`);
