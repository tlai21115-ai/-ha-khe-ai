import { SignJWT, decodeJwt, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

const COOKIE = "hakhe_session";
export const OWNER_ID = "hakhe-official-owner";

function secret(): Uint8Array {
  const v = process.env.AUTH_SECRET;
  if (!v || v.length < 32) {
    throw new Error("AUTH_SECRET phải có ít nhất 32 ký tự");
  }
  return new TextEncoder().encode(v);
}

function resetSecret(passwordHash: string): Uint8Array {
  const v = process.env.AUTH_SECRET;
  if (!v || v.length < 32) {
    throw new Error("AUTH_SECRET phải có ít nhất 32 ký tự");
  }
  return createHmac("sha256", v)
    .update("hakhe-pw-reset-v1:" + passwordHash)
    .digest();
}

export function envPasswordFingerprint(): string | null {
  const configured = process.env.ADMIN_PASSWORD;
  if (!configured || configured.length < 12) return null;
  const hex = createHash("sha256").update(configured).digest("hex").slice(0, 16);
  return `superseded:${hex}`;
}

export function matchesConfiguredAdminPassword(candidate: string): boolean {
  const configured = process.env.ADMIN_PASSWORD;
  if (!configured || configured.length < 12) return false;
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(candidate), digest(configured));
}

export async function getRequestIp(): Promise<string | null> {
  try {
    const h = await headers();
    const nfIp = h.get("x-nf-client-connection-ip")?.trim();
    if (nfIp) return nfIp.slice(0, 64);
    const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (fwd) return fwd.slice(0, 64);
    const real = h.get("x-real-ip")?.trim();
    if (real) return real.slice(0, 64);
  } catch {}
  return null;
}

export async function issueSessionCookie(userId: string, role: string) {
  const token = await new SignJWT({ sub: userId, role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 8 * 60 * 60,
  });
}

export async function login(email: string, password: string): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();
  const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const isOwner = Boolean(configuredEmail && normalizedEmail === configuredEmail);
  const ip = await getRequestIp();

  if (ip && ip !== "127.0.0.1" && ip !== "::1") {
    const windowStart = new Date(Date.now() - 15 * 60 * 1000);
    const recentFailures = await prisma.auditLog.count({
      where: {
        action: "LOGIN_FAILED",
        ipAddress: ip,
        createdAt: { gte: windowStart },
      },
    });
    if (recentFailures >= 10) {
      await prisma.auditLog.create({
        data: { action: "LOGIN_RATE_LIMITED", entity: "User", ipAddress: ip },
      });
      return false;
    }
  }

  let user = isOwner
    ? (await prisma.user.findUnique({ where: { id: OWNER_ID } })) ??
      (await prisma.user.findUnique({ where: { email: normalizedEmail } }))
    : await prisma.user.findUnique({ where: { email: normalizedEmail } });

  // Safe owner recovery when User table has not been seeded on production DB
  // and valid configured owner credentials (ADMIN_EMAIL + ADMIN_PASSWORD >= 12) are supplied.
  if (!user && isOwner && matchesConfiguredAdminPassword(password)) {
    const passwordHash = await bcrypt.hash(password, 12);
    user = await prisma.user.create({
      data: {
        id: OWNER_ID,
        email: normalizedEmail,
        passwordHash,
        displayName: process.env.ADMIN_NAME || "Quản trị viên HÀ KHÊ",
        role: "ADMIN",
        active: true,
      },
    });
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "LOGIN_OWNER_RECOVERY",
        entity: "User",
        entityId: user.id,
        ipAddress: ip,
      },
    });
  }

  if (!user?.active) {
    await prisma.auditLog.create({
      data: {
        userId: user?.id ?? null,
        action: "LOGIN_FAILED",
        entity: "User",
        ipAddress: ip,
      },
    });
    return false;
  }

  // Non-owner email cannot impersonate the dedicated owner ID if email differs.
  if (!isOwner && user.id === OWNER_ID && configuredEmail && user.email.toLowerCase() !== normalizedEmail) {
    await prisma.auditLog.create({
      data: { userId: user.id, action: "LOGIN_FAILED", entity: "User", ipAddress: ip },
    });
    return false;
  }

  let authenticated = false;
  if (user.passwordHash && (await bcrypt.compare(password, user.passwordHash))) {
    authenticated = true;
  } else if (isOwner && user.role === "ADMIN" && matchesConfiguredAdminPassword(password)) {
    const fp = envPasswordFingerprint();
    const superseded = fp
      ? await prisma.auditLog.findFirst({
          where: {
            userId: user.id,
            action: { in: ["PASSWORD_CHANGE", "PASSWORD_RESET_COMPLETE"] },
            entityId: fp,
          },
          select: { id: true },
        })
      : null;

    if (!superseded) {
      authenticated = true;
      try {
        const syncedHash = await bcrypt.hash(password, 10);
        await prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: syncedHash },
        });
      } catch {
        // DB role may be read-only on User table (e.g. Supabase RLS/GRANT); allow configured owner login.
      }
    }
  }

  if (!authenticated) {
    await prisma.auditLog.create({
      data: { userId: user.id, action: "LOGIN_FAILED", entity: "User", ipAddress: ip },
    });
    return false;
  }

  await issueSessionCookie(user.id, user.role);
  await prisma.auditLog.create({
    data: { userId: user.id, action: "LOGIN", entity: "User", ipAddress: ip },
  });
  return true;
}

export async function issuePasswordResetToken(
  userId: string,
  email: string,
  passwordHash: string
): Promise<{ token: string; jti: string }> {
  const jti = randomBytes(16).toString("hex");
  const token = await new SignJWT({ sub: userId, email, purpose: "pw-reset", jti })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(resetSecret(passwordHash));
  return { token, jti };
}

export async function verifyPasswordResetToken(token: string) {
  if (!token || token.length > 2048) return null;
  try {
    const unverified = decodeJwt(token);
    if (
      unverified.purpose !== "pw-reset" ||
      typeof unverified.sub !== "string" ||
      !unverified.sub ||
      typeof unverified.jti !== "string"
    ) {
      return null;
    }
    const user = await prisma.user.findUnique({ where: { id: unverified.sub } });
    if (!user?.active) return null;

    const { payload } = await jwtVerify(token, resetSecret(user.passwordHash), {
      algorithms: ["HS256"],
    });
    if (payload.purpose !== "pw-reset" || typeof payload.jti !== "string") return null;

    const alreadyUsed = await prisma.auditLog.findFirst({
      where: {
        action: "PASSWORD_RESET_COMPLETE",
        entityId: `jti:${payload.jti}`,
      },
      select: { id: true },
    });
    if (alreadyUsed) return null;

    const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const displayEmail =
      user.id === OWNER_ID && configuredEmail ? configuredEmail : user.email;

    return {
      user: { id: user.id, email: displayEmail, displayName: user.displayName, role: user.role },
      jti: payload.jti,
    };
  } catch {
    return null;
  }
}

export async function currentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    const u = await prisma.user.findUnique({
      where: { id: String(payload.sub), active: true },
      select: { id: true, email: true, displayName: true, role: true },
    });
    if (!u) return null;
    const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    return {
      ...u,
      email: u.id === OWNER_ID && configuredEmail ? configuredEmail : u.email,
    };
  } catch {
    return null;
  }
}

export async function requireEditor() {
  const u = await currentUser();
  if (!u || !["ADMIN", "EDITOR"].includes(u.role)) {
    throw new Error("Bạn không có quyền thực hiện thao tác này.");
  }
  return u;
}

export async function requireAdmin() {
  const u = await currentUser();
  if (!u || u.role !== "ADMIN") {
    throw new Error("Chỉ quản trị viên được thực hiện thao tác này.");
  }
  return u;
}

export async function logout() {
  (await cookies()).delete(COOKIE);
}
