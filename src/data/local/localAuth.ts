import { db, type LocalUserRecord } from "@/data/db";
import { ensureDefaultData } from "@/data/local/localRepository";

const SESSION_KEY = "one-family.session.localUserId";
const PBKDF2_ITERATIONS = 150_000;

export interface AuthResult {
  ok: boolean;
  error?: string;
  user?: LocalUserRecord;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

async function derivePasswordHash(password: string, salt: Uint8Array): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function validateUsername(username: string): string | null {
  const trimmed = username.trim();
  if (trimmed.length < 3 || trimmed.length > 24) return "Username must be 3-24 characters.";
  if (!/^[a-zA-Z0-9._-]+$/.test(trimmed))
    return "Username can only contain letters, numbers, dots, dashes, and underscores.";
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 128) return "Password must be at most 128 characters.";
  return null;
}

export interface SignUpInput {
  username: string;
  password: string;
  email?: string;
  displayName?: string;
}

export async function signUpLocal(input: SignUpInput): Promise<AuthResult> {
  const username = input.username.trim();
  const usernameError = validateUsername(username);
  if (usernameError) return { ok: false, error: usernameError };
  const passwordError = validatePassword(input.password);
  if (passwordError) return { ok: false, error: passwordError };

  const existing = await db.users.where("username").equalsIgnoreCase(username).first();
  if (existing) return { ok: false, error: "That username is already taken." };

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const passwordHash = await derivePasswordHash(input.password, salt);
  const user: LocalUserRecord = {
    id: `local_${crypto.randomUUID()}`,
    username,
    email: (input.email ?? "").trim(),
    displayName: input.displayName?.trim() || username,
    passwordHash,
    passwordSalt: bytesToBase64(salt),
    createdAtMillis: Date.now(),
  };
  await db.users.add(user);
  await ensureDefaultData(user.id, user.displayName);
  setActiveLocalUserId(user.id);
  return { ok: true, user };
}

export async function signInLocal(username: string, password: string): Promise<AuthResult> {
  const user = await db.users.where("username").equalsIgnoreCase(username.trim()).first();
  if (!user) return { ok: false, error: "No account found with that username." };
  const hash = await derivePasswordHash(password, base64ToBytes(user.passwordSalt));
  if (!constantTimeEqual(hash, user.passwordHash)) {
    return { ok: false, error: "Incorrect password." };
  }
  setActiveLocalUserId(user.id);
  return { ok: true, user };
}

export function setActiveLocalUserId(userId: string): void {
  localStorage.setItem(SESSION_KEY, userId);
}

export function signOutLocal(): void {
  localStorage.removeItem(SESSION_KEY);
}

export async function getActiveLocalUser(): Promise<LocalUserRecord | null> {
  const userId = localStorage.getItem(SESSION_KEY);
  if (!userId) return null;
  const user = await db.users.get(userId);
  if (!user) {
    signOutLocal();
    return null;
  }
  return user;
}
