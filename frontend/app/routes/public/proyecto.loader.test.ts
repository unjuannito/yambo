import { describe, it, expect, vi, beforeEach } from "vitest";
import { loader } from "./proyecto";

const getProjectDetail = vi.hoisted(() => vi.fn());
const getPublicSubsidies = vi.hoisted(() => vi.fn());
vi.mock("~/services/publicService.server", () => ({ getProjectDetail, getPublicSubsidies }));
vi.mock("~/utils/env.server", () => ({ getSiteUrl: () => "https://yambo.test" }));

const project = { id: "PRJ001", slug: "jambo", name: "Jambo", active: true, groups: [], staff: [], seo: null };

function load(projectId: string) {
    return loader({ params: { projectId } } as unknown as Parameters<typeof loader>[0]);
}

describe("proyecto — loader", () => {
    beforeEach(() => {
        getProjectDetail.mockReset();
        getPublicSubsidies.mockReset().mockResolvedValue([]);
    });

    it("only includes visible subsidies linked to this project", async () => {
        getProjectDetail.mockResolvedValue(project);
        const visible = { id: "visible", projectIds: [project.id] };
        getPublicSubsidies.mockResolvedValue([
            visible,
            { id: "unrelated", projectIds: ["PRJ002"] },
            { id: "hidden", projectIds: [project.id], placements: { [`project:${project.id}`]: { visible: false } } },
        ]);

        await expect(load("jambo")).resolves.toMatchObject({ subsidies: [visible] });
    });

    it("still serves the project if the subsidies request fails", async () => {
        getProjectDetail.mockResolvedValue(project);
        getPublicSubsidies.mockRejectedValue(new Error("offline"));

        await expect(load("jambo")).resolves.toMatchObject({ project, subsidies: [] });
    });

    it("serves the project on its readable URL", async () => {
        getProjectDetail.mockResolvedValue(project);

        await expect(load("jambo")).resolves.toMatchObject({ project: { id: "PRJ001" } });
    });

    it("redirects the old id URL permanently to the readable one", async () => {
        getProjectDetail.mockResolvedValue(project);

        const thrown = await load("PRJ001").catch((e) => e);

        expect(thrown).toBeInstanceOf(Response);
        expect(thrown.status).toBe(301);
        expect(thrown.headers.get("Location")).toBe("/proyectos/jambo");
    });

    it("keeps serving by id while the project has no slug yet", async () => {
        getProjectDetail.mockResolvedValue({ ...project, slug: null });

        await expect(load("PRJ001")).resolves.toMatchObject({ project: { id: "PRJ001" } });
    });

    it("answers 404 for an unknown project", async () => {
        getProjectDetail.mockRejectedValue(new Response(null, { status: 404 }));

        const thrown = await load("nope").catch((e) => e);

        expect(thrown.status).toBe(404);
    });

    it("answers 503, not 404, when the backend is down", async () => {
        getProjectDetail.mockRejectedValue(new Response(null, { status: 503 }));

        const thrown = await load("PRJ001").catch((e) => e);

        expect(thrown.status).toBe(503);
    });
});
