import { ApiService } from "./apiService";
import { fileService } from "./fileService";
import type { ActiveProject } from "./publicService";
import { projectPath } from "~/utils/publicPaths";

/** Estado de una subvención en el backend (DRAFT, PUBLISHED o WITHDRAWN). */
export type SubsidyStatus = "DRAFT" | "PUBLISHED" | "WITHDRAWN";

/**
 * Ubicación concreta donde puede mostrarse una subvención.
 * Llaves válidas: "archive", "home" y "project:PROYECTO_ID".
 * Una ubicación ausente se trata como visible; el archivo es siempre visible.
 */
export interface SubsidyPlacement {
    visible: boolean;
    /** Identificadores de logos en orden de aparición (máx. 12). */
    logoIds: string[];
}

/** Logo reutilizable de la biblioteca (imagen subida + texto alternativo). */
export interface SubsidyLogo {
    id: string;
    alt: string;
    /** URL de la imagen subida ("/uploads/..."); se sirve redimensionada en WebP. */
    imageUrl: string | null;
}

/** Parte del importe total de la subvención asignada a una actividad concreta. */
export interface SubsidyActivityAmount {
    activityId: string;
    amount: number;
    /** Solo presentes al leer una subvención (no se envían al crear/actualizar). */
    activityName?: string | null;
    activitySlug?: string | null;
    activityPublic?: boolean | null;
}

/** Subvención tal y como la devuelve el backend. */
export interface Subsidy {
    id: string;
    /** Nombre legible para la URL pública (`/subvenciones/nominativa-juventud-2026`). */
    slug?: string | null;
    title: string;
    year: number;
    funder: string;
    amount: number;
    description: string;
    status: SubsidyStatus;
    /** IDs de proyecto (char(8)); vacío = subvención general, sin proyecto. */
    projectIds: string[];
    placements: Record<string, SubsidyPlacement>;
    /** Logos referenciados por las ubicaciones de esta subvención. */
    logos: SubsidyLogo[];
    /** Reparto del importe entre actividades concretas de sus proyectos. */
    activities: SubsidyActivityAmount[];
}

/** Payload para crear (POST /admin/subsidies) o actualizar (PUT /admin/subsidies/:id). */
export interface SubsidyInput {
    title: string;
    year: number;
    funder: string;
    amount: number;
    description: string;
    status: SubsidyStatus;
    projectIds: string[];
    placements?: Record<string, SubsidyPlacement>;
    activities?: SubsidyActivityAmount[];
}

export const ARCHIVE_PLACEMENT = "archive";
export const HOME_PLACEMENT = "home";

export function projectPlacementKey(projectId: string): string {
    return `project:${projectId}`;
}

export class SubsidyService extends ApiService {
    public async listAdmin(): Promise<Subsidy[]> {
        return await this.get<Subsidy[]>("/admin/subsidies");
    }

    public async getAdmin(id: string): Promise<Subsidy> {
        return await this.get<Subsidy>(`/admin/subsidies/${id}`);
    }

    public async create(input: SubsidyInput): Promise<Subsidy> {
        return await this.post<Subsidy, SubsidyInput>("/admin/subsidies", input);
    }

    public async update(id: string, input: SubsidyInput): Promise<Subsidy> {
        return await this.put<Subsidy, SubsidyInput>(`/admin/subsidies/${id}`, input);
    }

    public async listLogos(): Promise<SubsidyLogo[]> {
        return await this.get<SubsidyLogo[]>("/admin/subsidy-logos");
    }

    /** Sube la imagen como el resto de archivos y la añade a la biblioteca de logos. */
    public async uploadLogo(file: File, alt: string): Promise<SubsidyLogo> {
        const uploaded = await fileService.upload(file);
        return await this.post<SubsidyLogo, { alt: string; imageUrl: string }>(
            "/admin/subsidy-logos",
            { alt, imageUrl: uploaded.url }
        );
    }
}

export const subsidyService = new SubsidyService();

/* ── Lógica pública: visibilidad y logos por ubicación ──────────────── */

/**
 * Una subvención se muestra en una ubicación si su `visible` lo dice; sin
 * clave, visible por defecto. El archivo (`archive`) es siempre visible:
 * el backend fuerza `visible: true` al guardar.
 */
export function isPlacementVisible(
    subsidy: Pick<Subsidy, "placements">,
    placementKey: string,
): boolean {
    if (placementKey === ARCHIVE_PLACEMENT) return true;
    const placement = subsidy.placements?.[placementKey];
    if (!placement) return true;
    return placement.visible;
}

/** Logos elegidos para una ubicación, resueltos contra el catálogo `logos` (mantiene el orden de la ubicación). */
export function placementLogos(
    subsidy: Pick<Subsidy, "placements" | "logos">,
    placementKey: string,
): SubsidyLogo[] {
    const placement = subsidy.placements?.[placementKey];
    if (!placement || placement.logoIds.length === 0) return [];
    const byId = new Map((subsidy.logos ?? []).map((logo) => [logo.id, logo]));
    return placement.logoIds
        .map((id) => byId.get(id))
        .filter((logo): logo is SubsidyLogo => logo !== undefined);
}

/** Subvenciones publicadas que se muestran en una ubicación concreta. */
export function subsidiesVisibleOn(subsidies: Subsidy[], placementKey: string): Subsidy[] {
    return subsidies.filter((subsidy) => isPlacementVisible(subsidy, placementKey));
}

/** Subvenciones publicadas vinculadas a un proyecto y visibles en su ficha. */
export function subsidiesForProject(subsidies: Subsidy[], projectId: string): Subsidy[] {
    const key = projectPlacementKey(projectId);
    return subsidies.filter(
        (subsidy) =>
            subsidy.projectIds?.includes(projectId) && isPlacementVisible(subsidy, key),
    );
}

/** Reparto por actividad de una subvención, solo las actividades públicas, ordenado de mayor a menor importe. */
export function publicSubsidyActivities(subsidy: Pick<Subsidy, "activities">): SubsidyActivityAmount[] {
    return (subsidy.activities ?? [])
        .filter((a) => a.activityPublic)
        .sort((a, b) => b.amount - a.amount);
}

/**
 * El importe solo se muestra en la ficha de detalle; en los resúmenes
 * (histórico, portada, fichas de proyecto) no se repite.
 */
export function formatAmount(amount: number | null | undefined): string {
    if (amount == null || Number.isNaN(amount)) return "";
    return new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(amount);
}

/* ── Enlaces a fichas públicas de proyecto ─────────────────────────── */

export interface SubsidyProjectLink {
    id: string;
    /** URL pública legible si el proyecto está activo; id (con redirect) si no. */
    href: string;
    /** Nombre para el texto del enlace; null si no se pudo resolver. */
    name: string | null;
}

/**
 * Resuelve los enlaces de una subvención a fichas públicas de proyecto:
 * los proyectos activos usan `projectPath` (slug legible); el resto, su id,
 * que el loader de `/proyectos/:id` redirige a la URL con nombre. `extraNames`
 * aporta el nombre de proyectos no activos (la ficha de detalle los trae).
 */
export function subsidyProjectLinks(
    subsidy: Pick<Subsidy, "projectIds">,
    activeProjects: Pick<ActiveProject, "id" | "slug" | "name">[],
    extraNames: Record<string, string> = {},
): SubsidyProjectLink[] {
    const byId = new Map(activeProjects.map((project) => [project.id, project]));
    return (subsidy.projectIds ?? []).map((id) => {
        const project = byId.get(id);
        return {
            id,
            href: project ? projectPath(project) : `/proyectos/${id}`,
            name: project?.name ?? extraNames[id] ?? null,
        };
    });
}

/* ── Sección de subvenciones en la portada ─────────────────────────── */

/** Forma de una entrada de `home.sections.config` (id/visible/title). */
export interface HomeSection {
    id: string;
    visible: boolean;
    title: string;
}

/**
 * La sección de subvenciones de la portada va justo después de «Proyectos»,
 * también con layouts guardados antes de que existiera; si el layout no
 * tiene sección de proyectos, va al final. Sin subvenciones visibles, la
 * lista se devuelve sin tocar.
 */
export function insertSubsidiesSection(
    sections: HomeSection[],
    show: boolean,
    title = "Subvenciones",
): HomeSection[] {
    if (!show) return sections;
    const entry: HomeSection = { id: "subsidies", visible: true, title };
    const projectsIndex = sections.findIndex((section) => section.id === "projects");
    if (projectsIndex === -1) return [...sections, entry];
    return [
        ...sections.slice(0, projectsIndex + 1),
        entry,
        ...sections.slice(projectsIndex + 1),
    ];
}
