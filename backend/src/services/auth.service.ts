import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const SALT_ROUNDS = 12; // cost factor — higher = slower to brute-force, also slower to hash

export interface JwtPayload {
  userId: string;
}

/**
 * Why hash instead of encrypt? Encryption is reversible (you can decrypt
 * back to the plaintext password) — we never want that to be possible,
 * even for us. Hashing is one-way: we store the hash, and on login we
 * hash the attempt and compare hashes. bcrypt also bakes in a random
 * salt per password, so two users with the same password get different
 * hashes, defeating precomputed rainbow-table attacks.
 */
export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
  expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
});
}

/**
 * Throws if the token is invalid, expired, or malformed — callers
 * (the auth middleware) are expected to catch and turn that into a 401.
 */
export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
}
