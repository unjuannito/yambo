import { afterEach, describe, expect, it, vi } from "vitest";
import { loader } from "./indexnow-key[.]txt";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => fetchMock.mockReset());

describe("/indexnow-key.txt", () => {
    it("serves the key as plain text", async () => {
        fetchMock.mockResolvedValue(Response.json({ key: "abcdef12345678" }));

        const res = await loader();

        expect(res.status).toBe(200);
        expect(res.headers.get("Content-Type")).toContain("text/plain");
        expect(await res.text()).toBe("abcdef12345678");
    });

    it("is not found while IndexNow is inactive", async () => {
        fetchMock.mockResolvedValue(new Response(null, { status: 404 }));

        const thrown = await loader().catch((e) => e);

        expect(thrown.status).toBe(404);
    });
});
