/**
 * Meta tags comunes de las páginas públicas: título, descripción, canonical,
 * Open Graph y Twitter. Cada ruta añade después su JSON-LD.
 */

import type { MetaDescriptor } from "react-router";
import type { Activity } from "~/types/activity";
import { stripMarkdown } from "~/utils/activity-helpers";
import { endOfMadridDay, madridInstant } from "~/utils/madridTime";

const SITE_NAME = "Yambo";
const DESCRIPTION_MAX = 160;
/** 1200×630, generada desde el logo con scripts/generate-brand-assets.sh. */
const DEFAULT_IMAGE = "/og-default.png";
/** Las tarjetas de `/og/...` (ver shareCards.ts) también miden 1200×630, pero en JPEG. */
const SHARE_CARD = /^\/og(\/|$)/;

/** Los buscadores y las redes necesitan URLs completas; las subidas se guardan como `/uploads/...`. */
export function absoluteUrl(siteUrl: string, path: string): string {
    if (/^https?:\/\//i.test(path)) return path;
    return `${siteUrl}${path.startsWith("/") ? "" : "/"}${path}`;
}

/** Texto plano de una sola línea, cortado por palabra, apto para `meta description`. */
export function metaDescription(text: string, max = DESCRIPTION_MAX): string {
    const plain = stripMarkdown(text).replace(/\s+/g, " ").trim();
    if (plain.length <= max) return plain;
    const cut = plain.slice(0, max - 1);
    const lastSpace = cut.lastIndexOf(" ");
    return `${(lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:]+$/, "")}…`;
}

type ActivityDates = Pick<Activity, "date" | "endDate" | "status">;

/**
 * Días que una actividad terminada sigue en el índice como archivo.
 *
 * Las actividades no tienen crónica propia: su ficha (descripción, fotos, proyecto,
 * subvención que la financia) es el registro público de lo que hizo la asociación,
 * así que se conserva un año tras terminar. Pasado ese tiempo pasa a `noindex`
 * (la URL sigue funcionando para quien tenga el enlace).
 */
export const ACTIVITY_ARCHIVE_DAYS = 365;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Cuándo termina una actividad, en hora de Madrid: su fecha de fin o, si no tiene,
 * el final del día en que empieza. `null` si no tiene fecha.
 */
export function activityEndsAt(activity: Pick<Activity, "date" | "endDate">): Date | null {
    if (activity.endDate) {
        const end = madridInstant(activity.endDate);
        if (!Number.isNaN(end.getTime())) return end;
    }
    if (!activity.date) return null;
    const start = madridInstant(activity.date);
    return Number.isNaN(start.getTime()) ? null : endOfMadridDay(start);
}

/** Por venir o en curso: no cancelada y sin terminar (no deja de serlo al empezar). */
export function isUpcomingActivity(activity: ActivityDates, now = new Date()): boolean {
    if (activity.status?.value === "CANCELLED") return false;
    const end = activityEndsAt(activity);
    return end !== null && end >= now;
}

/**
 * Política de indexación de actividades, compartida por la ficha (robots), el sitemap
 * y los listados: se indexan las que están por venir o en curso y, como archivo, las
 * terminadas hace menos de {@link ACTIVITY_ARCHIVE_DAYS} días. Las canceladas y las
 * que no tienen fecha, nunca.
 */
export function isIndexableActivity(activity: ActivityDates, now = new Date()): boolean {
    if (activity.status?.value === "CANCELLED") return false;
    const end = activityEndsAt(activity);
    if (end === null) return false;
    return now.getTime() - end.getTime() <= ACTIVITY_ARCHIVE_DAYS * DAY_MS;
}

export interface PageMeta {
    siteUrl: string;
    /** Ruta canónica de la página, sin barra final (`""` para la portada). */
    path: string;
    title: string;
    description: string;
    /** Imagen para compartir; por defecto la de la marca. Admite rutas relativas. */
    image?: string | null;
    /** Qué muestra la imagen, para lectores de pantalla y para quien no la carga. */
    imageAlt?: string;
    type?: "website" | "article" | "profile";
    index?: boolean;
}

export function buildMeta({ siteUrl, path, title, description, image, imageAlt, type = "website", index = true }: PageMeta): MetaDescriptor[] {
    const url = absoluteUrl(siteUrl, path).replace(/\/$/, "") || siteUrl;
    const imagePath = image || DEFAULT_IMAGE;
    const imageUrl = absoluteUrl(siteUrl, imagePath);
    // Con el tamaño declarado, WhatsApp y Facebook enseñan la vista previa grande desde
    // el primer envío, sin esperar a descargar la imagen para medirla
    const isCard = SHARE_CARD.test(imagePath);
    const knownSize = imagePath === DEFAULT_IMAGE || isCard;

    return [
        { title },
        { name: "description", content: description },
        { tagName: "link", rel: "canonical", href: url },
        { name: "robots", content: index ? "index, follow" : "noindex, follow" },
        { property: "og:site_name", content: SITE_NAME },
        { property: "og:locale", content: "es_ES" },
        { property: "og:type", content: type },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:image", content: imageUrl },
        ...(knownSize ? [
            { property: "og:image:type", content: isCard ? "image/jpeg" : "image/png" },
            { property: "og:image:width", content: "1200" },
            { property: "og:image:height", content: "630" },
        ] : []),
        ...(imageAlt ? [{ property: "og:image:alt", content: imageAlt }] : []),
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: imageUrl },
        ...(imageAlt ? [{ name: "twitter:image:alt", content: imageAlt }] : []),
    ];
}
