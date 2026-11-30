import { describe, it, expect } from "vitest";
import { ACTIVITY_ARCHIVE_DAYS, absoluteUrl, activityEndsAt, buildMeta, isIndexableActivity, isUpcomingActivity, metaDescription } from "./seo";

const SITE_URL = "https://yambo.cabrasky.net";

function content(meta: ReturnType<typeof buildMeta>, key: string) {
    const entry = meta.find((m) => ("property" in m && m.property === key) || ("name" in m && m.name === key));
    return entry && "content" in entry ? entry.content : undefined;
}


describe("absoluteUrl", () => {
    it("prefixes uploaded files with the site URL", () => {
        expect(absoluteUrl(SITE_URL, "/uploads/foto.jpg")).toBe("https://yambo.cabrasky.net/uploads/foto.jpg");
        expect(absoluteUrl(SITE_URL, "logo.png")).toBe("https://yambo.cabrasky.net/logo.png");
    });

    it("keeps URLs that are already absolute", () => {
        expect(absoluteUrl(SITE_URL, "https://cdn.example.com/a.jpg")).toBe("https://cdn.example.com/a.jpg");
    });
});

describe("metaDescription", () => {
    it("removes Markdown and line breaks", () => {
        expect(metaDescription("## Taller\n\n**Ven** a _pintar_")).toBe("Taller Ven a pintar");
    });

    it("cuts long text at a word boundary", () => {
        const result = metaDescription("palabra ".repeat(60), 50);

        expect(result.length).toBeLessThanOrEqual(50);
        expect(result.endsWith("palabra…")).toBe(true);
    });
});

describe("activity indexing policy", () => {
    const open = { value: "OPEN_REGISTRATION", label: "Abierta", color: "" };
    const cancelled = { value: "CANCELLED", label: "Cancelada", color: "" };
    // 10:00 UTC = 12:00 en Madrid (verano)
    const now = new Date("2026-06-10T10:00:00Z");

    it("keeps an activity upcoming while it runs, until its end date", () => {
        const running = { date: "2026-06-10T09:00:00", endDate: "2026-06-12T18:00:00", status: open };
        expect(isUpcomingActivity(running, now)).toBe(true);
        expect(isIndexableActivity(running, now)).toBe(true);
    });

    it("reads dates as Madrid time, not server (UTC) time", () => {
        // Termina a las 11:30 de Madrid = 09:30 UTC: ya ha terminado a las 12:00 de Madrid
        const ended = { date: "2026-06-10T10:00:00", endDate: "2026-06-10T11:30:00", status: open };
        expect(isUpcomingActivity(ended, now)).toBe(false);
        // Termina a las 13:00 de Madrid: sigue en curso aunque en UTC «ya fueran las 13»
        const running = { date: "2026-06-10T10:00:00", endDate: "2026-06-10T13:00:00", status: open };
        expect(isUpcomingActivity(running, now)).toBe(true);
    });

    it("without an end date, lasts until the end of its day in Madrid", () => {
        const today = { date: "2026-06-10T09:00:00", endDate: null, status: open };
        expect(isUpcomingActivity(today, now)).toBe(true);
        expect(activityEndsAt(today)?.toISOString()).toBe("2026-06-10T21:59:59.000Z");
    });

    it("keeps past activities in the index as an archive for a year", () => {
        const lastMonth = { date: "2026-05-10T10:00:00", endDate: null, status: open };
        expect(isUpcomingActivity(lastMonth, now)).toBe(false);
        expect(isIndexableActivity(lastMonth, now)).toBe(true);

        const longAgo = { date: "2025-05-01T10:00:00", endDate: null, status: open };
        expect(ACTIVITY_ARCHIVE_DAYS).toBe(365);
        expect(isIndexableActivity(longAgo, now)).toBe(false);
    });

    it("never indexes cancelled activities or activities without a date", () => {
        expect(isIndexableActivity({ date: "2026-06-20T10:00:00", endDate: null, status: cancelled }, now)).toBe(false);
        expect(isUpcomingActivity({ date: "2026-06-20T10:00:00", endDate: null, status: cancelled }, now)).toBe(false);
        expect(isIndexableActivity({ date: null, endDate: null, status: open }, now)).toBe(false);
    });
});

describe("buildMeta", () => {
    it("uses absolute URLs for canonical and share image", () => {
        const meta = buildMeta({
            siteUrl: SITE_URL,
            path: "/actividades/ACT001",
            title: "Taller | Yambo",
            description: "Un taller",
            image: "/uploads/taller.jpg",
        });

        expect(meta).toContainEqual({ tagName: "link", rel: "canonical", href: "https://yambo.cabrasky.net/actividades/ACT001" });
        expect(content(meta, "og:url")).toBe("https://yambo.cabrasky.net/actividades/ACT001");
        expect(content(meta, "og:image")).toBe("https://yambo.cabrasky.net/uploads/taller.jpg");
        expect(content(meta, "twitter:image")).toBe("https://yambo.cabrasky.net/uploads/taller.jpg");
        expect(content(meta, "twitter:card")).toBe("summary_large_image");
        expect(content(meta, "robots")).toBe("index, follow");
    });

    it("falls back to the brand share image", () => {
        const meta = buildMeta({ siteUrl: SITE_URL, path: "", title: "Yambo", description: "Asociación" });

        expect(meta).toContainEqual({ tagName: "link", rel: "canonical", href: SITE_URL });
        expect(content(meta, "og:image")).toBe("https://yambo.cabrasky.net/og-default.png");
        expect(content(meta, "og:image:width")).toBe("1200");
        expect(content(meta, "og:image:height")).toBe("630");
        expect(content(meta, "twitter:card")).toBe("summary_large_image");
    });

    it("declares the size of share cards, but not of arbitrary uploads", () => {
        const card = buildMeta({ siteUrl: SITE_URL, path: "/a", title: "A", description: "", image: "/og/actividades/A1?v=x", imageAlt: "Taller" });
        const upload = buildMeta({ siteUrl: SITE_URL, path: "/a", title: "A", description: "", image: "/uploads/taller.jpg" });

        expect(content(card, "og:image:type")).toBe("image/jpeg");
        expect(content(card, "og:image:width")).toBe("1200");
        expect(content(card, "og:image:alt")).toBe("Taller");
        expect(content(upload, "og:image:width")).toBeUndefined();
        expect(content(upload, "og:image:alt")).toBeUndefined();
    });

    it("marks pages that must stay out of search engines", () => {
        const meta = buildMeta({ siteUrl: SITE_URL, path: "/proyectos/P1", title: "Viejo", description: "", index: false });

        expect(content(meta, "robots")).toBe("noindex, follow");
    });
});
