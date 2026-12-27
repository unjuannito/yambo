import { describe, expect, it } from "vitest";
import { collectionPhase, sortProductsByCollection } from "./collectionPhase";

const col = (id: string, status: string, start: string, end: string) => ({ id, status, startTms: start, endTms: end });

describe("collectionPhase", () => {
    it("clasifica por estado, no por fecha", () => {
        expect(collectionPhase("DRAFT")).toBe("draft");
        expect(collectionPhase("DELIVERED")).toBe("past");
        expect(collectionPhase("CANCELED")).toBe("past");
        expect(collectionPhase("OPEN")).toBe("current");
        expect(collectionPhase("ORDER_CLOSED")).toBe("current");
        expect(collectionPhase("PENDING_FABRICATION")).toBe("current");
        expect(collectionPhase("TO_BE_DELIVERED")).toBe("current");
        expect(collectionPhase(undefined)).toBe("current");
    });
});

describe("sortProductsByCollection", () => {
    const cols = [
        col("old", "DELIVERED", "2025-01-01T00:00:00", "2025-03-01T00:00:00"),
        col("older", "CANCELED", "2024-01-01T00:00:00", "2024-03-01T00:00:00"),
        col("soon", "OPEN", "2026-01-01T00:00:00", "2026-02-01T00:00:00"),
        col("later", "TO_BE_DELIVERED", "2026-01-01T00:00:00", "2026-05-01T00:00:00"),
        col("draft", "DRAFT", "2027-01-01T00:00:00", "2027-02-01T00:00:00"),
    ];
    const p = (name: string, familyProductId: string | null) => ({ name, familyProductId });

    it("pone borradores, vigentes (fin asc), sin colección y anteriores (fin desc) por este orden", () => {
        const sorted = sortProductsByCollection(
            [p("A", "older"), p("B", "later"), p("C", null), p("D", "old"), p("E", "draft"), p("F", "soon")],
            cols,
        );
        expect(sorted.map((x) => x.name)).toEqual(["E", "F", "B", "C", "D", "A"]);
    });

    it("mantiene juntos los artículos de una colección y por nombre", () => {
        const sorted = sortProductsByCollection([p("Z", "soon"), p("M", "later"), p("A", "soon")], cols);
        expect(sorted.map((x) => x.name)).toEqual(["A", "Z", "M"]);
    });

    it("no muta la entrada", () => {
        const input = [p("B", "later"), p("A", "soon")];
        sortProductsByCollection(input, cols);
        expect(input.map((x) => x.name)).toEqual(["B", "A"]);
    });
});
