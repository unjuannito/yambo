import { describe, expect, it } from "vitest";
import { buildSitemapXml, sitemapUrls, type SitemapSources } from "./sitemap";

const open = { value: "OPEN_REGISTRATION", label: "Abierta", color: "" };
const cancelled = { value: "CANCELLED", label: "Cancelada", color: "" };
const now = new Date("2026-06-10T10:00:00Z");

const sources: SitemapSources = {
    legalPages: [{ id: "privacidad", updatedAt: "2026-05-02T09:30:00" }],
    notices: [{ id: "NOT1", slug: "nuevo-horario", publishedAt: "2026-05-01T10:00:00", updatedAt: "2026-05-03T12:00:00" }],
    projects: [{ id: "PRJ1", slug: "jamboloko" }],
    activities: [
        { id: "ACT1", slug: "acampada-2026", date: "2026-06-20T10:00:00", endDate: null, status: open },
        { id: "ACT2", slug: "excursion-vieja", date: "2024-01-01T10:00:00", endDate: null, status: open },
        { id: "ACT3", slug: "cancelada", date: "2026-06-20T10:00:00", endDate: null, status: cancelled },
    ],
    subsidies: [{ id: "SUB1", slug: "club-infantil-y-juvenil-2026" }],
};

describe("sitemap", () => {
    it("lists public, canonical and indexable URLs only", () => {
        const paths = sitemapUrls(sources, now).map((u) => u.path);

        expect(paths).toContain("");
        expect(paths).toContain("/subvenciones");
        expect(paths).toContain("/proyectos/jamboloko");
        expect(paths).toContain("/actividades/acampada-2026");
        expect(paths).toContain("/subvenciones/club-infantil-y-juvenil-2026");
        expect(paths).toContain("/anuncios/nuevo-horario");
        expect(paths).toContain("/legal/privacidad");
        // Fuera de la política de indexación
        expect(paths).not.toContain("/actividades/excursion-vieja");
        expect(paths).not.toContain("/actividades/cancelada");
        // Sin barra final (igual que las canonical) y sin repetir
        expect(paths.filter((p) => p.endsWith("/"))).toEqual([]);
        expect(new Set(paths).size).toBe(paths.length);
    });

    it("adds lastmod only where there is a reliable change date", () => {
        const xml = buildSitemapXml("https://yambo.test", sources, now);

        expect(xml).toContain("<loc>https://yambo.test/legal/privacidad</loc>\n    <lastmod>2026-05-02T07:30:00.000Z</lastmod>");
        expect(xml).toContain("<loc>https://yambo.test/anuncios/nuevo-horario</loc>\n    <lastmod>2026-05-03T10:00:00.000Z</lastmod>");
        expect(xml).not.toMatch(/proyectos\/jamboloko<\/loc>\n {4}<lastmod>/);
    });

    it("escapes URLs for XML", () => {
        const xml = buildSitemapXml("https://yambo.test", { ...sources, projects: [{ id: "a&b", slug: null }] }, now);
        expect(xml).toContain("/proyectos/a&amp;b");
    });
});
