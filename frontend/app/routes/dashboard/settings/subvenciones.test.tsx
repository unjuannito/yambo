import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import Subvenciones, { meta } from "./subvenciones";

const canRead = vi.hoisted(() => ({ value: true }));

const { subsidyServiceMock, projectServiceMock, toastSuccessMock, toastErrorMock } =
    vi.hoisted(() => ({
        subsidyServiceMock: {
            listAdmin: vi.fn(),
            getAdmin: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            listLogos: vi.fn(),
            uploadLogo: vi.fn(),
        },
        projectServiceMock: {
            listProjects: vi.fn(),
        },
        toastSuccessMock: vi.fn(),
        toastErrorMock: vi.fn(),
    }));

const activityServiceMock = vi.hoisted(() => ({ getActivities: vi.fn() }));

vi.mock("~/services/activityService", () => ({
    activityService: activityServiceMock,
}));

vi.mock("~/services/subsidyService", () => ({
    subsidyService: subsidyServiceMock,
    ARCHIVE_PLACEMENT: "archive",
    HOME_PLACEMENT: "home",
    projectPlacementKey: (projectId: string) => `project:${projectId}`,
}));

vi.mock("~/services/projectService", () => ({
    projectService: projectServiceMock,
}));

vi.mock("~/components/common/RequirePermission", () => ({
    RequirePermission: ({ children, permission }: { children: React.ReactNode; permission: { action: string } }) =>
        permission.action === "read" && !canRead.value ? null : <>{children}</>,
}));

vi.mock("~/components/common/LoadingSpinner", () => ({
    LoadingSpinner: ({ message }: { message: string }) => <div>{message}</div>,
}));

vi.mock("~/components/common/ErrorMessage", () => ({
    ErrorMessage: ({ message }: { message: string }) => <div>{message}</div>,
}));

vi.mock("~/components/common/forms/InputComponent", () => ({
    default: ({
        label,
        value,
        onChange,
        type = "text",
        ...rest
    }: {
        label: string;
        value: string;
        onChange: (e: any) => void;
        type?: string;
    } & Record<string, any>) => (
        <label>
            <span>{label}</span>
            <input aria-label={label} value={value} type={type} onChange={onChange} {...rest} />
        </label>
    ),
}));

vi.mock("~/components/common/forms/ButtonComponent", () => ({
    default: ({
        children,
        onClick,
        disabled,
        type = "button",
    }: {
        children: React.ReactNode;
        onClick?: () => void;
        disabled?: boolean;
        type?: React.ComponentProps<"button">["type"];
    }) => (
        <button type={type} onClick={onClick} disabled={disabled}>
            {children}
        </button>
    ),
}));

vi.mock("~/components/common/forms/SelectComponent", () => ({
    default: ({
        label,
        value,
        onChange,
        options = [],
    }: {
        label: string;
        value: string;
        onChange: (e: any) => void;
        options: { value: string; label: string }[];
    }) => (
        <label>
            <span>{label}</span>
            <select aria-label={label} value={value} onChange={onChange}>
                {options.map(option => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </label>
    ),
}));

vi.mock("~/services/settingsService", () => ({}));

vi.mock("react-hot-toast", () => ({
    default: {
        success: (...args: any[]) => toastSuccessMock(...args),
        error: (...args: any[]) => toastErrorMock(...args),
    },
}));

vi.mock("@fortawesome/react-fontawesome", () => ({
    FontAwesomeIcon: () => null,
}));

const PROJECTS = [
    { id: "BARRIO01", name: "Barrio Norte", active: true, featured: false },
    { id: "JAMBO001", name: "Jambo 2026", active: true, featured: false },
];

const LOGOS = [
    { id: "logo-1", alt: "Ayuntamiento", imageUrl: "/uploads/ayuntamiento_1.png" },
    { id: "logo-2", alt: "Imagina", imageUrl: "/uploads/imagina_2.png" },
];

const BARRIO_ACTIVITIES = [
    { id: "ACT00001", name: "Juegos de verano", project: { id: "BARRIO01", name: "Barrio Norte" } },
    { id: "ACT00002", name: "Acampada", project: { id: "BARRIO01", name: "Barrio Norte" } },
];

const SUBSIDY_2025 = {
    id: "sub-1",
    title: "Ayuda 2025",
    year: 2025,
    funder: "Ayuntamiento",
    amount: 6500,
    description: "Programa de actividades 2025",
    status: "PUBLISHED" as const,
    projectIds: ["BARRIO01"],
    placements: { home: { visible: true, logoIds: ["logo-1"] } },
    logos: [LOGOS[0]],
    activities: [{ activityId: "ACT00001", amount: 500 }],
};

const SUBSIDY_2026 = {
    id: "sub-2",
    title: "Ayuda 2026",
    year: 2026,
    funder: "Imagina",
    amount: 1200,
    description: "Beca 2026",
    status: "DRAFT" as const,
    projectIds: [],
    placements: {},
    logos: [],
};

describe("Subvenciones Route", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        canRead.value = true;
        subsidyServiceMock.listAdmin.mockResolvedValue([SUBSIDY_2026, SUBSIDY_2025]);
        subsidyServiceMock.listLogos.mockResolvedValue(LOGOS);
        subsidyServiceMock.create.mockImplementation(async (input: any) => ({ ...input, id: "new-1" }));
        subsidyServiceMock.update.mockImplementation(async (_id: string, input: any) => ({ ...input, id: _id }));
        subsidyServiceMock.uploadLogo.mockResolvedValue({
            id: "logo-9",
            alt: "Nuevo logo",
            imageUrl: "/uploads/nuevo-logo_9.png",
        });
        activityServiceMock.getActivities.mockImplementation(async (...args: unknown[]) => ({
            content: args[5] === "BARRIO01" ? BARRIO_ACTIVITIES : [],
            totalElements: 0,
            totalPages: 1,
        }));
        projectServiceMock.listProjects.mockResolvedValue({
            content: PROJECTS,
            page: { totalElements: 2, totalPages: 1, number: 0, size: 100 },
        });
    });

    it("returns expected meta", () => {
        expect(meta()).toEqual([
            { title: "Yambo - Subvenciones" },
            { name: "description", content: "Gestiona subvenciones, su estado histórico y los logos por ubicación" },
        ]);
    });

    it("lists subsidies with status badges and filters by historical year", async () => {
        render(<Subvenciones />);

        expect(await screen.findByText("Ayuda 2025")).toBeInTheDocument();
        expect(screen.getByText("Ayuda 2026")).toBeInTheDocument();
        expect(screen.getByText("Publicada")).toBeInTheDocument();
        expect(screen.getByText("Borrador")).toBeInTheDocument();
        // El separador de moneda depende de la ICU del runtime (puede incluir espacios no
        // rompedios) y este testing-library normaliza el texto del nodo pero no el esperado:
        // se aplica la misma normalización al valor esperado.
        const expectedAmount = new Intl.NumberFormat("es-ES", {
            style: "currency",
            currency: "EUR",
        })
            .format(6500)
            .replace(/\s+/g, " ")
            .trim();
        expect(screen.getByText(expectedAmount)).toBeInTheDocument();
        // Sin proyectos = subvención general.
        expect(screen.getByText("General (sin proyecto)")).toBeInTheDocument();
        expect(screen.getByText("Barrio Norte")).toBeInTheDocument();

        fireEvent.change(screen.getByRole("combobox", { name: "Filtrar por año" }), {
            target: { value: "2025" },
        });
        expect(screen.getByText("Ayuda 2025")).toBeInTheDocument();
        expect(screen.queryByText("Ayuda 2026")).not.toBeInTheDocument();
    });

    it("does not load admin data without settings read permission", () => {
        canRead.value = false;
        render(<Subvenciones />);
        expect(subsidyServiceMock.listAdmin).not.toHaveBeenCalled();
        expect(subsidyServiceMock.listLogos).not.toHaveBeenCalled();
        expect(projectServiceMock.listProjects).not.toHaveBeenCalled();
    });

    it("includes projects beyond the first page", async () => {
        projectServiceMock.listProjects
            .mockResolvedValueOnce({ content: [PROJECTS[0]], page: { totalPages: 2 } })
            .mockResolvedValueOnce({ content: [PROJECTS[1]], page: { totalPages: 2 } });
        render(<Subvenciones />);
        fireEvent.click(await screen.findByRole("button", { name: "Nueva subvención" }));
        expect(screen.getByRole("button", { name: "Jambo 2026" })).toBeInTheDocument();
        expect(projectServiceMock.listProjects).toHaveBeenNthCalledWith(2, 1, 100);
    });

    it("creates a subsidy with placements, logo order and project selection", async () => {
        render(<Subvenciones />);
        await screen.findByText("Ayuda 2025");

        fireEvent.click(await screen.findByRole("button", { name: "Nueva subvención" }));

        // General (sin proyecto) por defecto; al elegir un proyecto deja de serlo.
        expect(screen.getByText("General (sin proyecto)")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Barrio Norte" }));
        expect(screen.getByRole("button", { name: "Barrio Norte" })).toHaveAttribute("aria-pressed", "true");
        expect(screen.queryByText("General (sin proyecto)")).not.toBeInTheDocument();

        fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Subvención nueva" } });
        fireEvent.change(screen.getByLabelText("Año"), { target: { value: "2027" } });
        fireEvent.change(screen.getByLabelText("Concedente"), { target: { value: "Ayuntamiento" } });
        fireEvent.change(screen.getByLabelText("Importe (€)"), { target: { value: "1500" } });
        fireEvent.change(screen.getByLabelText("Descripción"), { target: { value: "Para actividades" } });

        // Ordena logos en la portada: Imagina primero, Ayuntamiento después.
        const homeCard = within(screen.getByRole("region", { name: "Ubicación Portada" }));
        fireEvent.click(homeCard.getByRole("button", { name: "Añadir Imagina" }));
        fireEvent.click(homeCard.getByRole("button", { name: "Añadir Ayuntamiento" }));
        fireEvent.click(homeCard.getByRole("button", { name: "Subir Ayuntamiento" }));

        // El archivo es siempre visible (no hay checkbox de visibilidad).
        const archiveCard = within(screen.getByRole("region", { name: "Ubicación Archivo" }));
        expect(archiveCard.getByText("Siempre visible")).toBeInTheDocument();
        expect(archiveCard.queryByRole("checkbox")).not.toBeInTheDocument();

        // Oculta la subvención en la portada.
        fireEvent.click(homeCard.getByRole("checkbox", { name: "Visible en portada" }));

        fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

        await waitFor(() => {
            expect(subsidyServiceMock.create).toHaveBeenCalledWith({
                title: "Subvención nueva",
                year: 2027,
                funder: "Ayuntamiento",
                amount: 1500,
                description: "Para actividades",
                status: "DRAFT",
                projectIds: ["BARRIO01"],
                placements: {
                    home: { visible: false, logoIds: ["logo-1", "logo-2"] },
                    archive: { visible: true, logoIds: [] },
                    "project:BARRIO01": { visible: true, logoIds: [] },
                },
                activities: [],
            });
        });
        expect(toastSuccessMock).toHaveBeenCalledWith("Subvención creada correctamente");
    });

    it("does not create when required fields are empty", async () => {
        render(<Subvenciones />);
        await screen.findByText("Ayuda 2025");

        fireEvent.click(await screen.findByRole("button", { name: "Nueva subvención" }));
        fireEvent.click(await screen.findByRole("button", { name: "Guardar" }));

        expect(subsidyServiceMock.create).not.toHaveBeenCalled();
        expect(toastErrorMock).toHaveBeenCalledWith("Completa el título, el concedente y la descripción");
    });

    it("rejects an out-of-range historical year", async () => {
        render(<Subvenciones />);
        await screen.findByText("Ayuda 2025");

        fireEvent.click(await screen.findByRole("button", { name: "Nueva subvención" }));
        fireEvent.change(screen.getByLabelText("Título"), { target: { value: "T" } });
        fireEvent.change(screen.getByLabelText("Concedente"), { target: { value: "C" } });
        fireEvent.change(screen.getByLabelText("Descripción"), { target: { value: "D" } });
        fireEvent.change(screen.getByLabelText("Importe (€)"), { target: { value: "10" } });
        fireEvent.change(screen.getByLabelText("Año"), { target: { value: "1800" } });
        fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

        expect(subsidyServiceMock.create).not.toHaveBeenCalled();
        expect(toastErrorMock).toHaveBeenCalledWith("El año debe ser un número entero entre 1900 y 9999");
    });

    it("publishes a draft and withdraws a published subsidy from the list", async () => {
        render(<Subvenciones />);
        await screen.findByText("Ayuda 2026");

        fireEvent.click(screen.getByRole("button", { name: "Publicar" }));
        await waitFor(() => {
            expect(subsidyServiceMock.update).toHaveBeenCalledWith(
                "sub-2",
                expect.objectContaining({
                    title: "Ayuda 2026",
                    year: 2026,
                    funder: "Imagina",
                    amount: 1200,
                    description: "Beca 2026",
                    status: "PUBLISHED",
                    projectIds: [],
                    placements: {},
                })
            );
        });
        expect(toastSuccessMock).toHaveBeenCalledWith("Subvención publicada");

        vi.clearAllMocks();
        // El mock de listAdmin devuelve de nuevo el mismo estado inicial tras recargar.
        fireEvent.click(await screen.findByRole("button", { name: "Retirar" }));
        await waitFor(() => {
            expect(subsidyServiceMock.update).toHaveBeenCalledWith(
                "sub-1",
                expect.objectContaining({ status: "WITHDRAWN", year: 2025 })
            );
        });
        expect(toastSuccessMock).toHaveBeenCalledWith("Subvención retirada");
    });

    it("prefills the edit form and saves changes via update", async () => {
        render(<Subvenciones />);
        await screen.findByText("Ayuda 2025");

        const row = screen.getByText("Ayuda 2025").closest("tr");
        expect(row).not.toBeNull();
        fireEvent.click(within(row as HTMLElement).getByRole("button", { name: "Editar" }));

        expect((await screen.findByLabelText("Título")).getAttribute("value")).toBe("Ayuda 2025");
        expect((screen.getByLabelText("Año") as HTMLInputElement).value).toBe("2025");
        expect(screen.getByRole("button", { name: "Barrio Norte" })).toHaveAttribute("aria-pressed", "true");

        // El reparto guardado aparece en su actividad; se añade otra.
        expect(await screen.findByLabelText("Importe para Juegos de verano")).toHaveValue(500);
        fireEvent.change(screen.getByLabelText("Importe para Acampada"), { target: { value: "250.5" } });

        // La portada conserva el logo guardado.
        const homeCard = within(screen.getByRole("region", { name: "Ubicación Portada" }));
        expect(homeCard.getByRole("button", { name: "Quitar Ayuntamiento" })).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Ayuda 2025 actualizada" } });
        fireEvent.change(screen.getByRole("combobox", { name: "Estado" }), { target: { value: "WITHDRAWN" } });

        fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

        await waitFor(() => {
            expect(subsidyServiceMock.update).toHaveBeenCalledWith(
                "sub-1",
                expect.objectContaining({
                    title: "Ayuda 2025 actualizada",
                    status: "WITHDRAWN",
                    projectIds: ["BARRIO01"],
                    placements: expect.objectContaining({
                        home: { visible: true, logoIds: ["logo-1"] },
                        archive: { visible: true, logoIds: [] },
                        "project:BARRIO01": { visible: true, logoIds: [] },
                    }),
                    activities: [
                        { activityId: "ACT00001", amount: 500 },
                        { activityId: "ACT00002", amount: 250.5 },
                    ],
                })
            );
        });
        expect(toastSuccessMock).toHaveBeenCalledWith("Subvención actualizada correctamente");
    });

    it("uploads a logo to the reusable library", async () => {
        render(<Subvenciones />);
        await screen.findByText("Ayuda 2025");

        // Miniaturas de la biblioteca ya cargada.
        expect(screen.getByAltText("Ayuntamiento").getAttribute("src")).toBe("/uploads/ayuntamiento_1.png");

        const file = new File(["png-bytes"], "logo.png", { type: "image/png" });
        fireEvent.change(screen.getByLabelText("Imagen del logo"), { target: { files: [file] } });
        fireEvent.change(screen.getByLabelText("Texto alternativo"), { target: { value: "Nuevo logo" } });
        fireEvent.click(screen.getByRole("button", { name: "Subir logo" }));

        await waitFor(() => {
            expect(subsidyServiceMock.uploadLogo).toHaveBeenCalledWith(file, "Nuevo logo");
        });
        expect(await screen.findByAltText("Nuevo logo")).toHaveAttribute("src", "/uploads/nuevo-logo_9.png");
        expect(toastSuccessMock).toHaveBeenCalledWith("Logo subido correctamente");
    });

    it("rejects an invalid logo type or size before calling the API", async () => {
        render(<Subvenciones />);
        await screen.findByText("Ayuda 2025");

        fireEvent.change(screen.getByLabelText("Texto alternativo"), { target: { value: "Logo GIF" } });
        const gif = new File(["gif-bytes"], "logo.gif", { type: "image/gif" });
        fireEvent.change(screen.getByLabelText("Imagen del logo"), { target: { files: [gif] } });
        fireEvent.click(screen.getByRole("button", { name: "Subir logo" }));
        expect(subsidyServiceMock.uploadLogo).not.toHaveBeenCalled();
        expect(toastErrorMock).toHaveBeenCalledWith("El logo debe ser una imagen PNG, JPEG o WebP");
    });
});
