import { beforeEach, describe, expect, it } from "vitest";
import {
  clearFirebaseConfig,
  parseFirebaseConfigJson,
  resolveFirebaseConfig,
  saveFirebaseConfig,
} from "@/data/firebase/config";

const CONFIG = {
  apiKey: "AIza-test",
  authDomain: "one-family.firebaseapp.com",
  projectId: "one-family",
  storageBucket: "one-family.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef",
};

beforeEach(() => {
  localStorage.clear();
});

describe("parseFirebaseConfigJson", () => {
  it("accepts a raw firebaseConfig object", () => {
    const result = parseFirebaseConfigJson(JSON.stringify(CONFIG));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.config.projectId).toBe("one-family");
  });

  it("accepts the snippet with a nested firebaseConfig", () => {
    const result = parseFirebaseConfigJson(
      JSON.stringify({ firebaseConfig: CONFIG, other: "ignored" }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.config.apiKey).toBe("AIza-test");
  });

  it("rejects invalid JSON", () => {
    const result = parseFirebaseConfigJson("{not json");
    expect(result.ok).toBe(false);
  });

  it("rejects incomplete configs", () => {
    const result = parseFirebaseConfigJson(JSON.stringify({ apiKey: "x" }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/missing/i);
  });

  it("warns about empty optional fields", () => {
    const result = parseFirebaseConfigJson(
      JSON.stringify({ ...CONFIG, storageBucket: "", messagingSenderId: "" }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.warnings).toHaveLength(2);
  });
});

describe("stored config", () => {
  it("round-trips through localStorage and takes precedence over env", () => {
    saveFirebaseConfig({ ...CONFIG, databaseId: "onefamily-prod" });
    const resolved = resolveFirebaseConfig();
    expect(resolved?.projectId).toBe("one-family");
    expect(resolved?.databaseId).toBe("onefamily-prod");

    clearFirebaseConfig();
    // Falls back to the build-time env config when one exists, otherwise null.
    expect(resolveFirebaseConfig()?.databaseId).not.toBe("onefamily-prod");
  });

  it("ignores corrupted stored config", () => {
    localStorage.setItem("one-family.firebase.config", "not-json");
    expect(resolveFirebaseConfig()?.projectId).not.toBe("one-family");
  });
});
