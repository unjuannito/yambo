import { FamilyProductStatus } from "~/constants/orderStatus";

/** Fase de una colección de merch para ordenar y agrupar la vista de administración. */
export type CollectionPhase = "draft" | "current" | "past";

export const PHASE_ORDER: Record<CollectionPhase, number> = { draft: 0, current: 1, past: 2 };

/** Entregada o cancelada = anterior; borrador aparte; el resto, vigente (también sin colección). */
export function collectionPhase(status?: string | null): CollectionPhase {
    if (status === FamilyProductStatus.DRAFT) return "draft";
    if (status === FamilyProductStatus.DELIVERED || status === FamilyProductStatus.CANCELED) return "past";
    return "current";
}

interface Sortable {
    name: string;
    familyProductId?: string | null;
}

interface CollectionLike {
    id: string;
    status?: string;
    startTms?: string;
    endTms?: string;
}

const time = (value: string | undefined, fallback: number) => {
    const parsed = value ? Date.parse(value) : NaN;
    return Number.isNaN(parsed) ? fallback : parsed;
};

/**
 * Orden: borradores (inicio desc), vigentes (fin asc, la que antes cierra primero, sin colección al final)
 * y anteriores (fin desc). Los artículos de una misma colección quedan juntos y por nombre.
 */
export function sortProductsByCollection<T extends Sortable>(products: T[], collections: CollectionLike[]): T[] {
    const byId = new Map(collections.map((c) => [c.id, c]));
    const key = (p: T) => {
        const c = p.familyProductId ? byId.get(p.familyProductId) : undefined;
        const phase = collectionPhase(c?.status);
        let rank: number;
        if (!c) rank = Number.MAX_SAFE_INTEGER;
        else if (phase === "draft") rank = -time(c.startTms, 0);
        else if (phase === "current") rank = time(c.endTms, Number.MAX_SAFE_INTEGER - 1);
        else rank = -time(c.endTms, 0);
        return { phase: PHASE_ORDER[phase], rank, group: c?.id ?? "" };
    };
    return [...products].sort((a, b) => {
        const ka = key(a);
        const kb = key(b);
        return ka.phase - kb.phase
            || ka.rank - kb.rank
            || ka.group.localeCompare(kb.group)
            || a.name.localeCompare(b.name, "es");
    });
}

export type OrderBlockReason = "notStarted" | "closed" | "delivered" | "canceled";

/**
 * ¿Se puede pedir un artículo de esta colección? Exige estado OPEN y fecha dentro de rango.
 * Sin colección, siempre se puede.
 */
export function orderAvailability(
    collection: { status?: string; startTms?: string; endTms?: string } | null | undefined,
    now: Date = new Date(),
): { orderable: true } | { orderable: false; reason: OrderBlockReason } {
    if (!collection) return { orderable: true };
    switch (collection.status) {
        case FamilyProductStatus.CANCELED: return { orderable: false, reason: "canceled" };
        case FamilyProductStatus.DELIVERED: return { orderable: false, reason: "delivered" };
        case FamilyProductStatus.ORDER_CLOSED:
        case FamilyProductStatus.PENDING_FABRICATION:
        case FamilyProductStatus.TO_BE_DELIVERED:
            return { orderable: false, reason: "closed" };
        case FamilyProductStatus.DRAFT: return { orderable: false, reason: "notStarted" };
    }
    const start = collection.startTms ? Date.parse(collection.startTms) : NaN;
    const end = collection.endTms ? Date.parse(collection.endTms) : NaN;
    if (!Number.isNaN(start) && now.getTime() < start) return { orderable: false, reason: "notStarted" };
    if (!Number.isNaN(end) && now.getTime() > end) return { orderable: false, reason: "closed" };
    return { orderable: true };
}
