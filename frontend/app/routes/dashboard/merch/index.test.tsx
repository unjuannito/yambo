import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import Merch from "./index";

vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const state = vi.hoisted(() => ({ admin: true }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, opts?: Record<string, unknown>) =>
            opts?.count !== undefined ? `${key}:${opts.count}` : key,
    }),
}));
vi.mock("~/i18n/config", () => ({ default: { t: (k: string) => k, language: "es" } }));
vi.mock("react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("~/hooks/useAuth", () => ({
    useAuth: () => ({ hasPermission: () => state.admin }),
}));
vi.mock("~/components/common/ImageCarousel", () => ({ default: () => <div /> }));

const product = (id: string, name: string, familyProductId: string) => ({
    id, name, basePrice: 10, description: "", images: [], options: [], familyProductId, active: true,
});
const drop = (id: string, name: string, status: string, end: string) => ({
    id, name, status, startTms: "2026-01-01T00:00:00", endTms: end,
});

vi.mock("~/services/productService", () => ({
    productService: {
        getAllProducts: vi.fn(async () => ({
            content: [
                product("1", "Camiseta vieja", "old"),
                product("2", "Sudadera nueva", "new"),
                product("3", "Gorra borrador", "draft"),
            ],
        })),
    },
}));
vi.mock("~/services/familyProductService", () => ({
    familyProductService: {
        listFamilyProducts: vi.fn(async () => ({
            content: [
                drop("old", "Coleccion vieja", "DELIVERED", "2026-03-01T00:00:00"),
                drop("new", "Coleccion nueva", "OPEN", "2027-03-01T00:00:00"),
                drop("draft", "Coleccion borrador", "DRAFT", "2027-06-01T00:00:00"),
            ],
        })),
    },
}));

describe("Merch index (admin)", () => {
    beforeEach(() => { state.admin = true; });

    it("agrupa en borradores y vigentes, y oculta las anteriores hasta pedirlas", async () => {
        render(<Merch />);
        await screen.findByText("Sudadera nueva");

        const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
        expect(headings[0]).toContain("merch.sectionDraft");
        expect(headings[1]).toContain("merch.sectionCurrent");
        expect(headings.join()).not.toContain("merch.sectionPast");
        expect(screen.queryByText("Camiseta vieja")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "merch.showPast:1" }));
        await waitFor(() => expect(screen.getByText("Camiseta vieja")).toBeTruthy());
        const after = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
        expect(after[2]).toContain("merch.sectionPast");
        expect(screen.getByRole("button", { name: "merch.hidePast" })).toBeTruthy();
    });

    it("muestra el estado de la colección en cada tarjeta", async () => {
        render(<Merch />);
        await screen.findByText("Sudadera nueva");
        expect(screen.getByText("Abierto")).toBeTruthy();
        expect(screen.getByText("Borrador")).toBeTruthy();
    });
});

describe("Merch index (no admin)", () => {
    it("no agrupa ni muestra etiquetas de estado", async () => {
        state.admin = false;
        render(<Merch />);
        await screen.findByText("Sudadera nueva");
        expect(screen.queryAllByRole("heading", { level: 2 })).toHaveLength(0);
        expect(screen.queryByText("Abierto")).toBeNull();
    });
});
