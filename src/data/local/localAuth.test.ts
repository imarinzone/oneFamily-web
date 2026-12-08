import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/data/db";
import {
  getActiveLocalUser,
  signInLocal,
  signOutLocal,
  signUpLocal,
  validatePassword,
  validateUsername,
} from "@/data/local/localAuth";
import { resetLocalDb } from "@/test/resetLocalDb";

beforeEach(async () => {
  await resetLocalDb();
  localStorage.clear();
});

describe("local auth", () => {
  it("creates an account, seeds defaults, and starts a session", async () => {
    const result = await signUpLocal({
      username: "ritesh",
      password: "password123",
      displayName: "Ritesh Sharma",
    });
    expect(result.ok).toBe(true);

    const user = await getActiveLocalUser();
    expect(user?.username).toBe("ritesh");
    expect(user?.displayName).toBe("Ritesh Sharma");
    expect(user?.passwordHash).not.toContain("password123");

    expect(await db.accounts.where("localUserId").equals(user!.id).count()).toBe(1);
    expect(await db.households.where("localUserId").equals(user!.id).count()).toBe(1);
    const settings = await db.settings.get(user!.id);
    expect(settings?.settings.currencySymbol).toBe("₹");
  });

  it("rejects duplicate usernames case-insensitively", async () => {
    await signUpLocal({ username: "ritesh", password: "password123" });
    const duplicate = await signUpLocal({ username: "RITESH", password: "password456" });
    expect(duplicate.ok).toBe(false);
    expect(duplicate.error).toMatch(/already taken/i);
  });

  it("validates usernames and passwords", async () => {
    expect(validateUsername("ab")).not.toBeNull();
    expect(validateUsername("bad name!")).not.toBeNull();
    expect(validateUsername("good.name-1")).toBeNull();
    expect(validatePassword("short")).not.toBeNull();
    expect(validatePassword("longenough")).toBeNull();

    const result = await signUpLocal({ username: "okname", password: "short" });
    expect(result.ok).toBe(false);
  });

  it("signs in only with the correct password", async () => {
    await signUpLocal({ username: "ritesh", password: "password123" });
    signOutLocal();

    const wrong = await signInLocal("ritesh", "wrong-password");
    expect(wrong.ok).toBe(false);
    expect(wrong.error).toMatch(/incorrect/i);

    const right = await signInLocal("ritesh", "password123");
    expect(right.ok).toBe(true);
    expect((await getActiveLocalUser())?.username).toBe("ritesh");
  });

  it("reports unknown users and clears the session on sign out", async () => {
    const unknown = await signInLocal("nobody", "password123");
    expect(unknown.ok).toBe(false);

    await signUpLocal({ username: "someone", password: "password123" });
    expect(await getActiveLocalUser()).not.toBeNull();
    signOutLocal();
    expect(await getActiveLocalUser()).toBeNull();
  });
});
