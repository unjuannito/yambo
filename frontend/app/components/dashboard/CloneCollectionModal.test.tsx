import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    CloneCollectionModal,
    buildCloneForm,
    hasPastDates,
    validateCloneForm,
    type CloneForm,
} from "./CloneCollectionModal";
import type { FamilyProduct } from "~/services/familyProductService";

const { listCollectionProducts, cloneFamilyProduct, toastSuccess, toastError } = vi.hoisted(() => ({
    listCollectionProducts: vi.fn(),
    cloneFamilyProduct: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
}));

vi.mock("~/services/familyProductService", () => ({
    familyProductService: { listCollectionProducts, cloneFamilyProduct },
}));
vi.mock("react-hot-toast", () => ({ default: { success: toastSuccess, error: toastError } }));

const NOW = new Date("2026-06-01T12:00:00");

const pastDrop: FamilyProduct = {
    id: "FAM001",
    name: "Verano 2025",
    startTms: "2025-06-01T10:00:00",
    endTms: "2025-07-01T10:00:00",
    status: "DELIVERED",
    projectIds: ["PRJ001"],
    roleAccess: [{ projectId: "PRJ001", role: "PARENT" }],
};

const products = [
    { id: "P1", name: "Camiseta", basePrice: 12.5, active: true, imageCount: 2 },
    { id: "P2", name: "Gorra", basePrice: 8, active: false, imageCount: 0 },
];

describe("buildCloneForm / hasPastDates", () => {
    it("pide fechas nuevas si la colección original ya ha terminado", () => {
        expect(hasPastDates(pastDrop, NOW)).toBe(true);
        const form = buildCloneForm(pastDrop, "Copia de", NOW);
        expect(form.name).toBe("Copia de Verano 2025");
        expect(form.startTms).toBe("");
        expect(form.endTms).toBe("");
        expect(form.projectIds).toEqual(["PRJ001"]);
        expect(form.roleAccess).toEqual([{ projectId: "PRJ001", role: "PARENT" }]);
        expect(form.copyWatchers).toBe(false);
    });

    it("conserva las fechas si la colección original aún no ha terminado", () => {
        const future = { ...pastDrop, startTms: "2026-05-01T10:00:00", endTms: "2026-09-01T10:00:00" };
        expect(hasPastDates(future, NOW)).toBe(false);
        const form = buildCloneForm(future, "Copia de", NOW);
        expect(form.startTms).toBe("2026-05-01T10:00");
        expect(form.endTms).toBe("2026-09-01T10:00");
    });
});

describe("validateCloneForm", () => {
    const valid: CloneForm = {
        name: "Verano 2026",
        startTms: "2026-07-01T10:00",
        endTms: "2026-08-01T10:00",
        projectIds: [],
        roleAccess: [],
        copyWatchers: false,
    };

    it("acepta un formulario válido", () => {
        expect(validateCloneForm(valid, NOW)).toBeNull();
    });
    it("exige nombre y fechas", () => {
        expect(validateCloneForm({ ...valid, name: "  " }, NOW)).toBe("merch.collectionNameRequired");
        expect(validateCloneForm({ ...valid, startTms: "" }, NOW)).toBe("merch.collectionStartRequired");
        expect(validateCloneForm({ ...valid, endTms: "" }, NOW)).toBe("merch.collectionEndRequired");
    });
    it("rechaza inicio posterior al fin y fin en el pasado", () => {
        expect(validateCloneForm({ ...valid, startTms: "2026-09-01T10:00" }, NOW)).toBe("merch.cloneStartAfterEnd");
        expect(
            validateCloneForm({ ...valid, startTms: "2026-01-01T10:00", endTms: "2026-02-01T10:00" }, NOW)
        ).toBe("merch.cloneEndInPast");
    });
});

describe("<CloneCollectionModal />", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal(
            "ResizeObserver",
            class {
                observe() {}
                unobserve() {}
                disconnect() {}
            }
        );
        listCollectionProducts.mockResolvedValue(products);
        cloneFamilyProduct.mockResolvedValue({ id: "FAM002", name: "Copia de Verano 2025", status: "DRAFT" });
    });

    const renderModal = (onClose = vi.fn(), onCloned = vi.fn()) => {
        render(
            <CloneCollectionModal
                source={pastDrop}
                projects={[{ id: "PRJ001", name: "Casal" } as never]}
                onClose={onClose}
                onCloned={onCloned}
            />
        );
        return { onClose, onCloned };
    };

    it("no pinta nada sin colección origen", () => {
        render(<CloneCollectionModal source={null} projects={[]} onClose={vi.fn()} onCloned={vi.fn()} />);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(listCollectionProducts).not.toHaveBeenCalled();
    });

    it("carga los artículos con todos marcados y avisa de las fechas pasadas", async () => {
        renderModal();
        expect(await screen.findByLabelText(/Camiseta/)).toBeChecked();
        expect(screen.getByLabelText(/Gorra/)).toBeChecked();
        expect(listCollectionProducts).toHaveBeenCalledWith("FAM001");
        expect(screen.getByRole("alert")).toHaveTextContent("ya han pasado");
        expect(screen.getByDisplayValue("Copia de Verano 2025")).toBeInTheDocument();
    });

    it("no clona sin fechas nuevas cuando las originales han pasado", async () => {
        renderModal();
        await screen.findByLabelText(/Camiseta/);
        fireEvent.click(screen.getByRole("button", { name: "Clonar" }));
        expect(cloneFamilyProduct).not.toHaveBeenCalled();
        expect(toastError).toHaveBeenCalled();
    });

    it("clona solo los artículos seleccionados con las fechas elegidas", async () => {
        const { onCloned } = renderModal();
        fireEvent.click(await screen.findByLabelText(/Gorra/));
        fireEvent.change(screen.getByLabelText(/inicio/i), { target: { value: "2099-01-01T10:00" } });
        fireEvent.change(screen.getByLabelText(/fin/i), { target: { value: "2099-02-01T10:00" } });
        fireEvent.click(screen.getByLabelText(/watchers/i));
        fireEvent.click(screen.getByRole("button", { name: "Clonar" }));

        await waitFor(() => expect(cloneFamilyProduct).toHaveBeenCalledTimes(1));
        expect(cloneFamilyProduct).toHaveBeenCalledWith("FAM001", {
            name: "Copia de Verano 2025",
            startTms: "2099-01-01T10:00",
            endTms: "2099-02-01T10:00",
            projectIds: ["PRJ001"],
            roleAccess: [{ projectId: "PRJ001", role: "PARENT" }],
            productIds: ["P1"],
            copyWatchers: true,
        });
        await waitFor(() => expect(onCloned).toHaveBeenCalled());
        expect(toastSuccess).toHaveBeenCalled();
    });

    it("muestra el error del servidor y no cierra", async () => {
        cloneFamilyProduct.mockRejectedValue(new Error("boom"));
        const { onCloned } = renderModal();
        await screen.findByLabelText(/Camiseta/);
        fireEvent.change(screen.getByLabelText(/inicio/i), { target: { value: "2099-01-01T10:00" } });
        fireEvent.change(screen.getByLabelText(/fin/i), { target: { value: "2099-02-01T10:00" } });
        fireEvent.click(screen.getByRole("button", { name: "Clonar" }));
        await waitFor(() => expect(toastError).toHaveBeenCalled());
        expect(onCloned).not.toHaveBeenCalled();
    });

    it("permite desmarcar y volver a marcar todos", async () => {
        renderModal();
        const all = await screen.findByLabelText("Seleccionar todos");
        fireEvent.click(all);
        expect(screen.getByLabelText(/Camiseta/)).not.toBeChecked();
        fireEvent.click(all);
        expect(screen.getByLabelText(/Camiseta/)).toBeChecked();
    });
});
