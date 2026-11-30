import {
    getActiveProjects,
    getPublicActivities,
    getPublicNotices,
    getPublicSubsidies,
    getPublishedLegalPages,
} from "~/services/publicService.server";
import { getSiteUrl } from "~/utils/env.server";
import { buildSitemapXml, type SitemapSources } from "~/utils/sitemap";

/**
 * Último sitemap completo que se ha servido. Si después falla una fuente, se sigue
 * sirviendo este en vez de uno al que le falten URLs: un sitemap incompleto haría
 * creer a los buscadores que esas páginas ya no existen.
 */
let lastComplete: string | null = null;

/** Solo para los tests: el estado vive en el proceso de SSR. */
export function resetSitemapCache(): void {
    lastComplete = null;
}

function xmlResponse(xml: string, extraHeaders: Record<string, string> = {}): Response {
    return new Response(xml, {
        status: 200,
        headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600, s-maxage=3600",
            "X-Robots-Tag": "noindex",
            ...extraHeaders,
        },
    });
}

/**
 * Resource route – returns a dynamic XML sitemap (sin export default → resource route).
 */
export async function loader() {
    const results = await Promise.allSettled([
        getPublishedLegalPages(),
        getPublicNotices(),
        getActiveProjects(),
        getPublicActivities(),
        getPublicSubsidies(),
    ]);

    if (results.some((r) => r.status === "rejected")) {
        if (lastComplete) {
            // El último completo, con caché corta para volver a intentarlo pronto
            return xmlResponse(lastComplete, { "Cache-Control": "public, max-age=300, s-maxage=300" });
        }
        return new Response("Sitemap temporalmente no disponible", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "300" },
        });
    }

    const [legalPages, notices, projects, activities, subsidies] = results.map(
        (r) => (r as PromiseFulfilledResult<unknown>).value,
    ) as [
        SitemapSources["legalPages"],
        SitemapSources["notices"],
        SitemapSources["projects"],
        SitemapSources["activities"],
        SitemapSources["subsidies"],
    ];

    const xml = buildSitemapXml(getSiteUrl(), { legalPages, notices, projects, activities, subsidies });
    lastComplete = xml;
    return xmlResponse(xml);
}
