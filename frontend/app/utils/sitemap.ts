/**
 * Construcción del sitemap (issue #139): solo URLs públicas, canónicas e indexables,
 * cada una con la misma ruta que su `<link rel="canonical">` (sin barra final).
 */

import type { ActiveProject } from "~/services/publicService";
import type { LegalPage } from "~/services/legalPageService";
import type { Notice } from "~/services/noticeService";
import type { Subsidy } from "~/services/subsidyService";
import type { Activity } from "~/types/activity";
import { madridInstant } from "~/utils/madridTime";
import { activityPath, projectPath, subsidyPath } from "~/utils/publicPaths";
import { isIndexableActivity } from "~/utils/seo";

export interface SitemapSources {
    legalPages: Pick<LegalPage, "id" | "updatedAt">[];
    notices: Pick<Notice, "id" | "slug" | "updatedAt" | "publishedAt">[];
    projects: Pick<ActiveProject, "id" | "slug">[];
    activities: Pick<Activity, "id" | "slug" | "date" | "endDate" | "status">[];
    subsidies: Pick<Subsidy, "id" | "slug">[];
}

interface SitemapUrl {
    path: string;
    changefreq: string;
    priority: string;
    /** Solo cuando hay una fecha fiable de cambio de contenido. */
    lastmod?: string | null;
}

/** Páginas estáticas públicas e indexables. `""` es la portada (sin barra, igual que su canonical). */
const STATIC_PAGES: SitemapUrl[] = [
    { path: "", changefreq: "weekly", priority: "1.0" },
    { path: "/proyectos", changefreq: "weekly", priority: "0.9" },
    { path: "/actividades", changefreq: "weekly", priority: "0.8" },
    { path: "/equipo", changefreq: "monthly", priority: "0.7" },
    { path: "/subvenciones", changefreq: "monthly", priority: "0.5" },
    { path: "/anuncios", changefreq: "weekly", priority: "0.5" },
    { path: "/contacto", changefreq: "monthly", priority: "0.5" },
];

/** Fecha W3C para `lastmod`; las fechas del backend son hora de Madrid sin zona. */
function lastmod(value: string | null | undefined): string | null {
    if (!value) return null;
    const instant = madridInstant(value);
    return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
}

function escapeXml(s: string): string {
    return s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

export function sitemapUrls(sources: SitemapSources, now = new Date()): SitemapUrl[] {
    const urls: SitemapUrl[] = [
        ...STATIC_PAGES,
        ...sources.projects.map((p) => ({ path: projectPath(p), changefreq: "monthly", priority: "0.8" })),
        // Misma política que la ficha (robots): por venir, en curso o archivo reciente
        ...sources.activities
            .filter((a) => isIndexableActivity(a, now))
            .map((a) => ({ path: activityPath(a), changefreq: "weekly", priority: "0.7" })),
        ...sources.subsidies.map((s) => ({ path: subsidyPath(s), changefreq: "yearly", priority: "0.4" })),
        ...sources.notices.map((n) => ({
            path: `/anuncios/${n.slug ?? n.id}`,
            changefreq: "monthly",
            priority: "0.3",
            lastmod: lastmod(n.updatedAt ?? n.publishedAt),
        })),
        ...sources.legalPages.map((p) => ({
            path: `/legal/${p.id}`,
            changefreq: "yearly",
            priority: "0.2",
            lastmod: lastmod(p.updatedAt),
        })),
    ];
    // Una URL solo una vez (p. ej. un slug repetido entre fuentes)
    const seen = new Set<string>();
    return urls.filter((u) => (seen.has(u.path) ? false : (seen.add(u.path), true)));
}

export function buildSitemapXml(siteUrl: string, sources: SitemapSources, now = new Date()): string {
    const entries = sitemapUrls(sources, now).map((u) =>
        [
            "  <url>",
            `    <loc>${escapeXml(siteUrl + u.path)}</loc>`,
            ...(u.lastmod ? [`    <lastmod>${u.lastmod}</lastmod>`] : []),
            `    <changefreq>${u.changefreq}</changefreq>`,
            `    <priority>${u.priority}</priority>`,
            "  </url>",
        ].join("\n"),
    );
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...entries,
        "</urlset>",
    ].join("\n");
}
