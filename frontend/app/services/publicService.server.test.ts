import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicNotice, getPublicNotices } from "./publicService.server";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => fetchMock.mockReset());

const status = (s: number) => new Response(null, { status: s });

describe("public detail requests", () => {
    it("turn a backend 404 into a 404 page", async () => {
        fetchMock.mockResolvedValue(status(404));

        const thrown = await getPublicNotice("retirado").catch((e) => e);

        expect(thrown).toBeInstanceOf(Response);
        expect(thrown.status).toBe(404);
    });

    it("turn a backend error into a temporary 503, never a 404", async () => {
        fetchMock.mockResolvedValue(status(500));

        const thrown = await getPublicNotice("aviso").catch((e) => e);

        expect(thrown.status).toBe(503);
        expect(thrown.headers.get("Retry-After")).toBeTruthy();
    });

    it("turn an unreachable backend into a 503", async () => {
        fetchMock.mockRejectedValue(new TypeError("fetch failed"));

        const thrown = await getPublicNotice("aviso").catch((e) => e);

        expect(thrown.status).toBe(503);
    });
});

describe("public list requests", () => {
    it("keep throwing a plain error so each page decides its fallback", async () => {
        fetchMock.mockResolvedValue(status(500));

        await expect(getPublicNotices()).rejects.toBeInstanceOf(Error);
    });
});
