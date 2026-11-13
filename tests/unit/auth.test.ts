import { describe, expect, it } from "vitest";
import {
  hasRole,
  isAtLeast,
  signSessionToken,
  verifySessionToken,
  type SessionUser,
} from "@/lib/auth/jwt";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

const user: SessionUser = {
  id: "usr_123",
  email: "admin@aurea.studio",
  name: "Valentina Ríos",
  role: "ADMIN",
};

describe("JWT de sesión", () => {
  it("firma y verifica un token conservando el payload", async () => {
    const token = await signSessionToken(user, 7);
    expect(token.split(".")).toHaveLength(3);

    const verified = await verifySessionToken(token);
    expect(verified).toEqual(user);
  });

  it("devuelve null sin token", async () => {
    await expect(verifySessionToken(undefined)).resolves.toBeNull();
    await expect(verifySessionToken("")).resolves.toBeNull();
  });

  it("rechaza tokens manipulados", async () => {
    const token = await signSessionToken(user, 7);
    const [header, payload, signature] = token.split(".");
    const tampered = `${header}.${payload}.${signature?.slice(0, -2)}xx`;
    await expect(verifySessionToken(tampered)).resolves.toBeNull();
  });

  it("rechaza tokens firmados con otro secreto", async () => {
    const original = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = "otro-secreto-completamente-distinto-0123456789";
    const foreign = await signSessionToken(user, 7);
    process.env.AUTH_SECRET = original;
    await expect(verifySessionToken(foreign)).resolves.toBeNull();
  });
});

describe("jerarquía de roles", () => {
  it("hasRole compara por pertenencia", () => {
    expect(hasRole(user, "ADMIN")).toBe(true);
    expect(hasRole(user, "STAFF", "ADMIN")).toBe(true);
    expect(hasRole(user, "CLIENT")).toBe(false);
    expect(hasRole(null, "ADMIN")).toBe(false);
  });

  it("isAtLeast respeta el ranking CLIENT < STAFF < ADMIN", () => {
    expect(isAtLeast(user, "STAFF")).toBe(true);
    expect(isAtLeast(user, "CLIENT")).toBe(true);
    expect(isAtLeast({ ...user, role: "STAFF" }, "ADMIN")).toBe(false);
    expect(isAtLeast({ ...user, role: "CLIENT" }, "STAFF")).toBe(false);
    expect(isAtLeast(null, "CLIENT")).toBe(false);
  });
});

describe("hash de contraseñas", () => {
  it("genera un hash verificable y distinto del original", async () => {
    const hash = await hashPassword("Cliente123!");
    expect(hash).not.toBe("Cliente123!");
    expect(hash.startsWith("$2")).toBe(true);
    await expect(verifyPassword("Cliente123!", hash)).resolves.toBe(true);
    await expect(verifyPassword("Cliente123", hash)).resolves.toBe(false);
  });
});
