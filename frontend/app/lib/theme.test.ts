import { describe, expect, it } from "vitest";
import { DEFAULT_APPEARANCE, normalizeAppearance, themeStyleObject, type Appearance } from "./theme";

describe("themeStyleObject", () => {
    it("does not override the stylesheet with the default appearance", () => {
        expect(themeStyleObject(normalizeAppearance(null))).toEqual({});
        expect(themeStyleObject(normalizeAppearance({}))).toEqual({});
    });

    it("never emits brand colours built from an invalid colour", () => {
        // What Document received when the root loader returned the appearance as a promise.
        const pending = Promise.resolve(DEFAULT_APPEARANCE) as unknown as Appearance;
        expect(themeStyleObject(pending)).toEqual({});

        const broken = { ...DEFAULT_APPEARANCE, primaryColor: undefined } as unknown as Appearance;
        expect(themeStyleObject(broken)).toEqual({});
    });

    it("derives the brand palette from a custom primary colour", () => {
        const vars = themeStyleObject(normalizeAppearance({ primaryColor: "#3b82f6" }));
        expect(vars["--color-yambo-green-500"]).toBe("#3b82f6");
        expect(vars["--color-yambo-green-600"]).toBe("color-mix(in srgb, #3b82f6 85%, black)");
        expect(Object.values(vars).join(";")).not.toContain("undefined");
    });
});
