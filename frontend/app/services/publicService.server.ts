/**
 * Server-side public service for SSR loaders.
 *
 * Uses plain fetch() with an absolute backend URL (process.env.BACKEND_INTERNAL_URL)
 * so that server loaders can call the API without browser APIs like window or localStorage.
 *
 * The `.server.ts` suffix ensures this module is never bundled into the client.
 */

import type {
    HomeSettings,
    FeaturedProject,
    StaffMember,
    ActiveProject,
    ProjectDetail,
    ContactSettings,
} from "./publicService";
import type { Subsidy } from "./subsidyService";
import type { Activity } from "~/types/activity";
import type { LegalPage } from "./legalPageService";
import type { Notice } from "./noticeService";
import type { ProjectRoleInvitationInfo } from "./projectRoleInvitationService";

const BACKEND_URL =
    process.env.BACKEND_INTERNAL_URL || "http://localhost:8080/api";

/** Un fallo temporal del backend: los buscadores reintentan más tarde en vez de retirar la URL. */
export function backendUnavailable(): Response {
    return new Response(null, {
        status: 503,
        statusText: "Service Unavailable",
        headers: { "Retry-After": "120" },
    });
}

/**
 * `asPublicPage`: la petición alimenta una página pública de detalle. Un 404 del backend
 * se convierte en un 404 de la página y cualquier otro fallo (incluido un backend
 * inalcanzable) en un 503, en vez de un error genérico o una página de error con 200.
 */
async function fetchJson<T>(endpoint: string, asPublicPage = false): Promise<T> {
    const url = `${BACKEND_URL}${endpoint}`;
    let res: globalThis.Response;
    try {
        res = await fetch(url, {
            headers: { "Content-Type": "application/json" },
        });
    } catch (error) {
        if (asPublicPage) throw backendUnavailable();
        throw error;
    }

    if (!res.ok) {
        if (asPublicPage) {
            if (res.status === 404) {
                throw new Response(null, { status: 404, statusText: "Not Found" });
            }
            throw backendUnavailable();
        }
        throw new Error(
            `Server fetch failed: ${res.status} ${res.statusText} for ${url}`,
        );
    }

    return res.json() as Promise<T>;
}

export async function getHomeSettings(): Promise<HomeSettings> {
    return fetchJson("/public/settings/home");
}

export async function getContactSettings(): Promise<ContactSettings> {
    return fetchJson("/public/settings/contact");
}

export async function getAppearanceSettings(): Promise<Record<string, string>> {
    return fetchJson("/public/settings/appearance");
}

export async function getFeaturedProjects(): Promise<FeaturedProject[]> {
    return fetchJson("/public/projects/featured");
}

export async function getStaff(): Promise<StaffMember[]> {
    return fetchJson("/public/staff");
}

export async function getActiveProjects(): Promise<ActiveProject[]> {
    return fetchJson("/public/projects/active");
}

export async function getProjectDetail(id: string): Promise<ProjectDetail> {
    return fetchJson(`/public/projects/${encodeURIComponent(id)}`, true);
}

export async function getPublicActivities(): Promise<Activity[]> {
    return fetchJson("/public/activities");
}

export async function getPublicActivity(id: string): Promise<Activity> {
    return fetchJson(`/public/activities/${encodeURIComponent(id)}`, true);
}

export async function getProjectRoleInvitationInfo(token: string): Promise<ProjectRoleInvitationInfo> {
    return fetchJson(`/project-role-invitations/${encodeURIComponent(token)}`);
}

export async function getPublishedLegalPages(): Promise<LegalPage[]> {
    return fetchJson("/public/legal");
}

export async function getPublishedLegalPage(id: string): Promise<LegalPage> {
    return fetchJson(`/public/legal/${encodeURIComponent(id)}`, true);
}

export async function getPublicNotices(): Promise<Notice[]> {
    return fetchJson("/public/notices");
}

export async function getPublicNotice(idOrSlug: string): Promise<Notice> {
    return fetchJson(`/public/notices/${encodeURIComponent(idOrSlug)}`, true);
}

/** Subvenciones publicadas (todas, o las de un año concreto con `year`). */
export async function getPublicSubsidies(year?: number): Promise<Subsidy[]> {
    const query = year != null ? `?year=${year}` : "";
    return fetchJson(`/public/subsidies${query}`);
}

/** Subvención publicada por id; el backend responde 404 si no está publicada. */
export async function getPublicSubsidy(id: string): Promise<Subsidy> {
    return fetchJson(`/public/subsidies/${encodeURIComponent(id)}`, true);
}

/** Clave de IndexNow para /indexnow-key.txt; el backend responde 404 si IndexNow no está activo. */
export async function getIndexNowKey(): Promise<{ key: string }> {
    return fetchJson("/public/indexnow/key", true);
}
