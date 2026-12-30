import { afterEach, describe, expect, it, vi } from "vitest";
import { emailAction, projectKey, resetRequest } from "../../hosting/workout-sharing/reset-request.mjs";
import template from "../../docs/password-reset-template.json";
import firebase from "../../firebase.json";

afterEach(() => vi.unstubAllGlobals());

describe("hosted password reset", () => {
  it("links the branded email to the only page that needs the Auth endpoint", () => {
    const { body, subject } = template.resetPasswordTemplate;
    expect(subject).toContain("Lastrep");
    expect(body).toContain('href="%LINK%"');
    expect(body).toContain("%EMAIL%");
    const policies = firebase.hosting.headers.filter(rule =>
      rule.headers.some(header => header.value.includes("identitytoolkit.googleapis.com")));
    expect(policies.map(rule => rule.source)).toEqual([new URL(template.callbackUri).pathname]);
  });

  it("ignores supplied API keys and return URLs and rejects ambiguous reset codes", () => {
    const query = "?mode=resetPassword&oobCode=fixture";
    expect(emailAction(query + "&apiKey=other&continueUrl=https://example.com")).toEqual({code:"fixture"});
    for (const suffix of ["&oobCode=other", "&mode=verifyEmail", "&tenantId=other"]) {
      expect(emailAction(query + suffix)).toEqual({});
    }
    expect(emailAction("?mode=resetPassword").code).toBeFalsy();
  });

  it("preserves other email actions on the original Firebase handler", () => {
    for (const mode of ["verifyEmail", "recoverEmail", "verifyAndChangeEmail", "revertSecondFactorAddition"]) {
      const query = `?mode=${mode}&oobCode=fixture&lang=en`;
      expect(emailAction(query).redirect).toBe("https://lastrep-ebac5.firebaseapp.com/__/auth/action" + query);
    }
  });

  it("rejects a different Hosting project before sending any reset code", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({projectId:"other", apiKey:"other"})));
    await expect(projectKey()).rejects.toThrow("configuration");
  });

  it("checks the link before submitting the exact password in the POST body", async () => {
    const response = () => Response.json({requestType:"PASSWORD_RESET", email:"test@example.com"});
    const request = vi.fn().mockResolvedValueOnce(response()).mockResolvedValueOnce(response());
    vi.stubGlobal("fetch", request);
    await resetRequest("demo", "fixture");
    await resetRequest("demo", "fixture", " spaces ");
    expect(request.mock.calls.map(([, options]) => JSON.parse(options.body))).toEqual([
      {oobCode:"fixture"}, {oobCode:"fixture", newPassword:" spaces "},
    ]);
    for (const [url, options] of request.mock.calls) {
      expect(url).toBe("https://identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=demo");
      expect(options).toMatchObject({method:"POST", redirect:"error", cache:"no-store", credentials:"omit"});
    }
  });

  it.each([
    ["EXPIRED_OOB_CODE", "invalid"], ["INVALID_OOB_CODE", "invalid"],
    ["WEAK_PASSWORD : policy", "weak"], ["TOO_MANY_ATTEMPTS_TRY_LATER", "limited"],
  ])("handles %s without exposing service details", async (message, error) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({error:{message}}, {status:400})));
    await expect(resetRequest("demo","fixture")).resolves.toEqual({error});
  });
});
