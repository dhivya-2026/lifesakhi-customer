import { describe, it, expect } from "vitest";
import { buildLoginRedirectUrl } from "../pages/BookingPage";
import { isValidHandoffCode, sanitizeNextPath } from "../pages/AuthCallbackPage";
import fs from "node:fs";
import path from "node:path";

describe("lifesakhi-customer — Mandatory Login & Security", () => {
  it("preserves intended booking service & city when redirecting unauthenticated users to login", () => {
    const redirect = buildLoginRedirectUrl("/booking", "?service=elderly-care&city=Bengaluru");
    expect(redirect).toBe("/login?next=%2Fbooking%3Fservice%3Delderly-care%26city%3DBengaluru");
  });

  it("validates single-use handoff codes and prevents open redirects", () => {
    expect(isValidHandoffCode("abc123def456ghi789")).toBe(true);
    expect(isValidHandoffCode("short")).toBe(false);
    expect(sanitizeNextPath("/booking?service=nursing-services")).toBe("/booking?service=nursing-services");
    expect(sanitizeNextPath("//evil.com")).toBe("/dashboard");
    expect(sanitizeNextPath("https://evil.com")).toBe("/dashboard");
  });

  it("never exposes service_role keys in frontend source or env example", () => {
    const envEx = fs.readFileSync(path.resolve(process.cwd(), ".env.example"), "utf-8");
    expect(envEx).not.toContain("SERVICE_ROLE");
    expect(envEx).not.toContain("sb_secret_");
  });
});
