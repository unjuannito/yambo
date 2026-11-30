import { beforeEach, describe, expect, it, vi } from "vitest";

const service = vi.hoisted(() => ({
    getPublishedLegalPages: vi.fn(),
    getPublicNotices: vi.fn(),
    getActiveProjects: vi.fn(),
    getPublicActivities: vi.fn(),
    getPublicSubsidies: vi.fn(),
}));
vi.mock("~/services/publicService.server", () => service);
vi.mock("~/utils/env.server", () => ({ getSiteUrl: () => "https://yambo.test" }));

import { loader, resetSitemapCache } from "./sitemap[.]xml";

function allSourcesOk() {
    service.getPublishedLegalPages.mockResolvedValue([]);
    service.getPublicNotices.mockResolvedValue([]);
    service.getActiveProjects.mockResolvedValue([{ id: "PRJ1", slug: "jamboloko" }]);
    service.getPublicActivities.mockResolvedValue([]);
    service.getPublicSubsidies.mockResolvedValue([]);
}

describe("sitemap.xml loader", () => {
    beforeEach(() => {
        resetSitemapCache();
        Object.values(service).forEach((fn) => fn.mockReset());
    });

    it("serves the complete sitemap", async () => {
        allSourcesOk();

        const res = await loader();

        expect(res.status).toBe(200);
        expect(await res.text()).toContain("<loc>https://yambo.test/proyectos/jamboloko</loc>");
    });

    it("answers 503 if a source fails before any complete sitemap exists", async () => {
        allSourcesOk();
        service.getPublicActivities.mockRejectedValue(new Error("backend caído"));

        const res = await loader();

        expect(res.status).toBe(503);
        expect(res.headers.get("Retry-After")).toBeTruthy();
    });

    it("keeps serving the last complete sitemap if a source fails later", async () => {
        allSourcesOk();
        await loader();
        service.getActiveProjects.mockRejectedValue(new Error("backend caído"));

        const res = await loader();

        expect(res.status).toBe(200);
        expect(await res.text()).toContain("/proyectos/jamboloko");
    });
});
