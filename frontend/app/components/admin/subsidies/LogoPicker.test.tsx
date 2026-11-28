import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { LogoPicker } from "./LogoPicker";
import type { SubsidyLogo } from "~/services/subsidyService";

vi.mock("~/services/subsidyService", () => ({
    subsidyLogoUrl: (id: string) => `/api/public/subsidy-logos/${id}`,
}));

vi.mock("@fortawesome/react-fontawesome", () => ({
    FontAwesomeIcon: () => null,
}));

const LOGOS: SubsidyLogo[] = [
    { id: "logo-a", alt: "Ayuntamiento" },
    { id: "logo-b", alt: "Imagina" },
    { id: "logo-c", alt: "Caja Rural" },
];

describe("LogoPicker", () => {
    it("shows selected logos in order and the rest as available", () => {
        const onChange = vi.fn();
        render(
            <LogoPicker logos={LOGOS} selectedIds={["logo-b", "logo-a"]} onChange={onChange} />
        );

        // Orden de aparición en la lista de seleccionados: Imagina antes que Ayuntamiento.
        const selectedAlts = screen
            .getAllByText("Logos en esta ubicación (orden de aparición)")
            .length > 0
            ? Array.from(
                  screen.getByText("Logos en esta ubicación (orden de aparición)").parentElement!.querySelectorAll("li span")
              ).map(el => el.textContent)
            : [];
        expect(selectedAlts).toEqual(["Imagina", "Ayuntamiento"]);

        // Miniaturas públicas de la biblioteca.
        expect(screen.getByAltText("Imagina").getAttribute("src")).toBe("/api/public/subsidy-logos/logo-b");
        expect(screen.getByAltText("Ayuntamiento").getAttribute("src")).toBe("/api/public/subsidy-logos/logo-a");

        // Solo queda disponible el logo no seleccionado.
        expect(screen.getByRole("button", { name: "Añadir Caja Rural" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Añadir Ayuntamiento" })).not.toBeInTheDocument();
    });

    it("adds an available logo at the end", () => {
        const onChange = vi.fn();
        render(
            <LogoPicker logos={LOGOS} selectedIds={["logo-a"]} onChange={onChange} />
        );

        fireEvent.click(screen.getByRole("button", { name: "Añadir Caja Rural" }));
        expect(onChange).toHaveBeenCalledWith(["logo-a", "logo-c"]);
    });

    it("removes a selected logo", () => {
        const onChange = vi.fn();
        render(
            <LogoPicker logos={LOGOS} selectedIds={["logo-a", "logo-b"]} onChange={onChange} />
        );

        fireEvent.click(screen.getByRole("button", { name: "Quitar Ayuntamiento" }));
        expect(onChange).toHaveBeenCalledWith(["logo-b"]);
    });

    it("moves a selected logo up or down", () => {
        const onChange = vi.fn();
        render(
            <LogoPicker logos={LOGOS} selectedIds={["logo-a", "logo-b", "logo-c"]} onChange={onChange} />
        );

        fireEvent.click(screen.getByRole("button", { name: "Subir Imagina" }));
        expect(onChange).toHaveBeenLastCalledWith(["logo-b", "logo-a", "logo-c"]);

        vi.clearAllMocks();
        fireEvent.click(screen.getByRole("button", { name: "Bajar Ayuntamiento" }));
        // Bajar el primer logo lo mueve a la posición 1.
        expect(onChange).toHaveBeenLastCalledWith(["logo-b", "logo-a", "logo-c"]);

        // El primer logo no puede subir más y el último no puede bajar más.
        expect(screen.getByRole("button", { name: "Subir Ayuntamiento" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Bajar Caja Rural" })).toBeDisabled();
    });

    it("disables adding when the placement reaches the max", () => {
        const onChange = vi.fn();
        render(
            <LogoPicker
                logos={LOGOS}
                selectedIds={["logo-a", "logo-b"]}
                max={2}
                onChange={onChange}
            />
        );

        expect(screen.getByRole("button", { name: "Añadir Caja Rural" })).toBeDisabled();
        expect(screen.getByText("Máximo de 2 logos por ubicación.")).toBeInTheDocument();
    });

    it("renders an empty state when there are no logos at all", () => {
        const onChange = vi.fn();
        render(<LogoPicker logos={[]} selectedIds={[]} onChange={onChange} />);

        expect(
            screen.getByText("No quedan logos por añadir. Sube nuevos logos en la biblioteca de logos.")
        ).toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });
});
