import { Router } from "express";
import rateLimit from "express-rate-limit";
import { registerSchema, loginSchema } from "./auth.schemas.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { hashPassword, verifyPassword, signToken } from "../services/auth.service.js";
import { createUser, findUserByEmail, findUserById } from "../services/user.service.js";

const router = Router();

/**
 * Auth endpoints are brute-force targets, so they get a tighter rate limit
 * than the rest of the API (the global limiter arrives in Phase 14 —
 * this one is scoped locally because login/register need it *now*).
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts, please try again later" },
});

router.post(
  "/register",
  authLimiter,
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as { email: string; password: string };

    const existing = await findUserByEmail(email);
    if (existing) {
      // Same message as "wrong password" would be overkill here — for
      // registration, confirming an email is taken is normal UX and a
      // low-value fact to an attacker anyway (unlike login, see below).
      throw new AppError(409, "An account with this email already exists");
    }

    const passwordHash = await hashPassword(password);
    const user = await createUser(email, passwordHash);
    const token = signToken({ userId: user.id });

    res.status(201).json({ user, token });
  }),
);

router.post(
  "/login",
  authLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as { email: string; password: string };

    const user = await findUserByEmail(email);

    // Deliberately identical error for "no such user" and "wrong password" —
    // distinguishing them would let an attacker enumerate valid emails.
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new AppError(401, "Invalid email or password");
    }

    const token = signToken({ userId: user.id });
    res.json({ user: { id: user.id, email: user.email, createdAt: user.createdAt }, token });
  }),
);

/**
 * Stateless JWT logout: there's no server-side session to destroy, so this
 * endpoint exists mainly for a consistent API surface / future extension
 * point (e.g. a token blacklist). The real logout is the client deleting
 * its stored token — see frontend/src/features/auth.
 */
router.post("/logout", (_req, res) => {
  res.status(200).json({ message: "Logged out" });
});

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await findUserById(req.userId!);
    if (!user) {
      throw new AppError(404, "User not found");
    }
    res.json({ user });
  }),
);

export default router;
