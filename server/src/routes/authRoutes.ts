import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { query } from "../db/pool.js";
import { asyncHandler, HttpError } from "../http/errors.js";

export const authRoutes = Router();

type SafeUser = {
  id: string;
  name: string;
  email: string;
  created_at: string;
};

type UserWithPassword = SafeUser & {
  password_hash: string;
};

const AuthSchema = z.object({
  name: z.string().optional(),
  email: z.string().email(),
  password: z.string().min(1),
});

authRoutes.post(
  "/signup",
  asyncHandler(async (req, res) => {
    const input = AuthSchema.parse(req.body);
    const passwordHash = hashPassword(input.password);
    const result = await query<SafeUser>(
      `
      INSERT INTO users (name, email, password_hash)
      VALUES ($1,$2,$3)
      ON CONFLICT (email) DO NOTHING
      RETURNING id, name, email, created_at
      `,
      [input.name || "Local User", input.email, passwordHash]
    );
    const user = result.rows[0];
    if (!user) throw new HttpError(409, "An account already exists for that email.");
    res.json({ user, token: createToken(user) });
  })
);

authRoutes.post(
  "/login",
  asyncHandler(async (req, res) => {
    const input = AuthSchema.parse({ name: "Local User", ...req.body });
    const existing = await query<UserWithPassword>("SELECT id, name, email, password_hash, created_at FROM users WHERE email = $1", [input.email]);
    const user = existing.rows[0];
    if (!user || !verifyPassword(input.password, user.password_hash)) throw new HttpError(401, "Invalid email or password.");
    const { password_hash: _passwordHash, ...safeUser } = user;
    res.json({ user: safeUser, token: createToken(safeUser) });
  })
);

function legacyHash(password: string) {
  return crypto.createHash("sha256").update(password).digest("hex");
}

function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 310000, 32, "sha256").toString("hex");
  return `pbkdf2$310000$${salt}$${hash}`;
}

function verifyPassword(password: string, storedHash: string) {
  if (storedHash.startsWith("pbkdf2$")) {
    const [, iterations, salt, expected] = storedHash.split("$");
    const actual = crypto.pbkdf2Sync(password, salt, Number(iterations), 32, "sha256").toString("hex");
    return safeEqual(actual, expected);
  }
  return safeEqual(legacyHash(password), storedHash);
}

function safeEqual(actual: string, expected: string) {
  const actualBuffer = Buffer.from(actual);
  const expectedBuffer = Buffer.from(expected);
  return actualBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(actualBuffer, expectedBuffer);
}

function createToken(user: { id: string; email: string }) {
  const payload = Buffer.from(JSON.stringify({ sub: String(user.id), email: user.email, iat: Math.floor(Date.now() / 1000) })).toString("base64url");
  const signature = crypto.createHmac("sha256", env.AUTH_SECRET).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}
