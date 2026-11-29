import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { RequirePermission } from "~/components/common/RequirePermission";
import { PageHeader } from "~/components/common/PageHeader";
import { PageContainer } from "~/components/common/PageContainer";
import { LoadingSpinner } from "~/components/common/LoadingSpinner";
import { ErrorMessage } from "~/components/common/ErrorMessage";
import ButtonComponent from "~/components/common/forms/ButtonComponent";
import InputComponent from "~/components/common/forms/InputComponent";
import SelectComponent from "~/components/common/forms/SelectComponent";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faCoins,
    faLock,
    faPlus,
    faDiagramProject,
    faLocationDot,
    faImages,
    faXmark,
    faCalendarCheck,
} from "@fortawesome/free-solid-svg-icons";
import toast from "react-hot-toast";
import { getErrorMessage } from "~/types/error";
import {
    subsidyService,
    ARCHIVE_PLACEMENT,
    HOME_PLACEMENT,
    projectPlacementKey,
    type Subsidy,
    type SubsidyStatus,
    type SubsidyLogo,
    type SubsidyPlacement,
    type SubsidyInput,
    type SubsidyActivityAmount,
} from "~/services/subsidyService";
import { projectService, type Project } from "~/services/projectService";
import { activityService } from "~/services/activityService";
import type { Activity } from "~/types/activity";
import { LogoPicker } from "~/components/admin/subsidies/LogoPicker";
import { ResponsiveImage } from "~/components/common/ResponsiveImage";

export function meta() {
    return [
        { title: "Yambo - Subvenciones" },
        { name: "description", content: "Gestiona subvenciones, su estado histórico y los logos por ubicación" },
    ];
}

interface SubsidyFormState {
    title: string;
    year: string;
    funder: string;
    amount: string;
    description: string;
    status: SubsidyStatus;
    projectIds: string[];
    placements: Record<string, SubsidyPlacement>;
    /** Importe asignado a cada actividad (string de input); vacío = no financiada. */
    activityAmounts: Record<string, string>;
}

type FormMode =
    | { kind: "list" }
    | { kind: "new" }
    | { kind: "edit"; id: string };

const STATUS_LABELS: Record<SubsidyStatus, string> = {
    DRAFT: "Borrador",
    PUBLISHED: "Publicada",
    WITHDRAWN: "Retirada",
};

const STATUS_BADGE_CLASSES: Record<SubsidyStatus, string> = {
    DRAFT: "bg-gray-100 text-gray-600",
    PUBLISHED: "bg-green-100 text-green-700",
    WITHDRAWN: "bg-red-100 text-red-700",
};

const defaultPlacement = (): SubsidyPlacement => ({ visible: true, logoIds: [] });

const emptyForm = (): SubsidyFormState => ({
    title: "",
    year: String(new Date().getFullYear()),
    funder: "",
    amount: "",
    description: "",
    status: "DRAFT",
    projectIds: [],
    placements: {},
    activityAmounts: {},
});

const formFromSubsidy = (subsidy: Subsidy): SubsidyFormState => {
    const placements: Record<string, SubsidyPlacement> = {
        [HOME_PLACEMENT]: subsidy.placements[HOME_PLACEMENT] ?? defaultPlacement(),
        [ARCHIVE_PLACEMENT]: {
            visible: true,
            logoIds: subsidy.placements[ARCHIVE_PLACEMENT]?.logoIds ?? [],
        },
    };
    subsidy.projectIds.forEach(pid => {
        placements[projectPlacementKey(pid)] =
            subsidy.placements[projectPlacementKey(pid)] ?? defaultPlacement();
    });
    const activityAmounts: Record<string, string> = {};
    (subsidy.activities ?? []).forEach(a => {
        activityAmounts[a.activityId] = String(a.amount);
    });
    return {
        title: subsidy.title,
        year: String(subsidy.year),
        funder: subsidy.funder,
        amount: String(subsidy.amount),
        description: subsidy.description,
        status: subsidy.status,
        projectIds: [...subsidy.projectIds],
        placements,
        activityAmounts,
    };
};

const formatAmount = (amount: number) =>
    new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(amount);

export default function Subvenciones() {
    return (
        <RequirePermission permission={{ obj: "settings", action: "read" }} redirectTo="/mi-espacio">
            <SubsidiesAdmin />
        </RequirePermission>
    );
}

async function listAllProjects() {
    const size = 100;
    const firstPage = await projectService.listProjects(0, size);
    const projects = [...firstPage.content];
    for (let page = 1; page < firstPage.page.totalPages; page++) {
        projects.push(...(await projectService.listProjects(page, size)).content);
    }
    return projects;
}

function SubsidiesAdmin() {
    const [subsidies, setSubsidies] = useState<Subsidy[]>([]);
    const [logos, setLogos] = useState<SubsidyLogo[]>([]);
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [yearFilter, setYearFilter] = useState<string>("all");
    const [mode, setMode] = useState<FormMode>({ kind: "list" });
    const [form, setForm] = useState<SubsidyFormState>(emptyForm());
    const [saving, setSaving] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);

    // Biblioteca de logos
    const [logoAlt, setLogoAlt] = useState("");
    const [pendingFile, setPendingFile] = useState<File | null>(null);
    const [uploadingLogo, setUploadingLogo] = useState(false);
    const logoFileInput = useRef<HTMLInputElement>(null);

    // Actividades de los proyectos seleccionados (para repartir el importe)
    const [projectActivities, setProjectActivities] = useState<Activity[]>([]);
    const [loadingActivities, setLoadingActivities] = useState(false);

    const loadAll = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const [subsidiesData, logosData, projectsData] = await Promise.all([
                subsidyService.listAdmin(),
                subsidyService.listLogos(),
                listAllProjects(),
            ]);
            setSubsidies(subsidiesData);
            setLogos(logosData);
            setProjects(projectsData);
        } catch (err) {
            setError(getErrorMessage(err, "No se pudieron cargar las subvenciones"));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const years = useMemo(
        () => Array.from(new Set(subsidies.map(s => s.year))).sort((a, b) => b - a),
        [subsidies]
    );

    const filtered = useMemo(
        () => subsidies.filter(s => yearFilter === "all" || s.year === Number(yearFilter)),
        [subsidies, yearFilter]
    );

    const projectName = useCallback(
        (id: string) => projects.find(p => p.id === id)?.name ?? id,
        [projects]
    );

    // Carga las actividades de los proyectos seleccionados cada vez que cambian,
    // y descarta los importes de actividades que ya no pertenecen a ninguno.
    useEffect(() => {
        if (mode.kind === "list" || form.projectIds.length === 0) {
            setProjectActivities([]);
            return;
        }
        let cancelled = false;
        setLoadingActivities(true);
        Promise.all(
            form.projectIds.map(pid => activityService.getActivities(0, 200, undefined, undefined, undefined, pid))
        )
            .then(pages => {
                if (cancelled) return;
                const activities = pages.flatMap(p => p.content);
                setProjectActivities(activities);
                const validIds = new Set(activities.map(a => a.id));
                setForm(prev => {
                    const activityAmounts = Object.fromEntries(
                        Object.entries(prev.activityAmounts).filter(([id]) => validIds.has(id))
                    );
                    return { ...prev, activityAmounts };
                });
            })
            .catch(() => {
                if (!cancelled) setProjectActivities([]);
            })
            .finally(() => {
                if (!cancelled) setLoadingActivities(false);
            });
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode.kind, form.projectIds.join(",")]);

    const setActivityAmount = (activityId: string, value: string) => {
        setForm(prev => ({
            ...prev,
            activityAmounts: { ...prev.activityAmounts, [activityId]: value },
        }));
    };

    // ── Formulario ──

    const startNew = () => {
        setForm(emptyForm());
        setMode({ kind: "new" });
    };

    const startEdit = (subsidy: Subsidy) => {
        setForm(formFromSubsidy(subsidy));
        setMode({ kind: "edit", id: subsidy.id });
    };

    const closeForm = () => {
        setMode({ kind: "list" });
        setForm(emptyForm());
    };

    const setPlacement = (key: string, patch: Partial<SubsidyPlacement>) => {
        setForm(prev => ({
            ...prev,
            placements: {
                ...prev.placements,
                [key]: { ...(prev.placements[key] ?? defaultPlacement()), ...patch },
            },
        }));
    };

    const toggleProject = (pid: string) => {
        setForm(prev => {
            const selected = prev.projectIds.includes(pid)
                ? prev.projectIds.filter(id => id !== pid)
                : [...prev.projectIds, pid];
            const placements = { ...prev.placements };
            const key = projectPlacementKey(pid);
            if (selected.includes(pid)) {
                placements[key] = placements[key] ?? defaultPlacement();
            } else {
                // Un proyecto eliminado no debe conservar su ubicación.
                delete placements[key];
            }
            return { ...prev, projectIds: selected, placements };
        });
    };

    const clearProjects = () => {
        setForm(prev => {
            const placements = Object.fromEntries(
                Object.entries(prev.placements).filter(([key]) => !key.startsWith("project:"))
            );
            return { ...prev, projectIds: [], placements };
        });
    };

    const handleSave = async () => {
        if (!form.title.trim() || !form.funder.trim() || !form.description.trim()) {
            toast.error("Completa el título, el concedente y la descripción");
            return;
        }
        const year = Number(form.year);
        if (!Number.isInteger(year) || year < 1900 || year > 9999) {
            toast.error("El año debe ser un número entero entre 1900 y 9999");
            return;
        }
        const amount = Number(form.amount);
        if (!Number.isFinite(amount) || amount <= 0) {
            toast.error("El importe debe ser un número mayor que 0");
            return;
        }

        const placements: Record<string, SubsidyPlacement> = {
            [HOME_PLACEMENT]: form.placements[HOME_PLACEMENT] ?? defaultPlacement(),
            // El archivo siempre muestra la subvención; solo se guarda el orden de logos.
            [ARCHIVE_PLACEMENT]: {
                visible: true,
                logoIds: form.placements[ARCHIVE_PLACEMENT]?.logoIds ?? [],
            },
        };
        form.projectIds.forEach(pid => {
            const key = projectPlacementKey(pid);
            placements[key] = form.placements[key] ?? defaultPlacement();
        });

        const activities: SubsidyActivityAmount[] = [];
        for (const [activityId, value] of Object.entries(form.activityAmounts)) {
            if (!value.trim()) continue;
            const activityAmount = Number(value);
            if (!Number.isFinite(activityAmount) || activityAmount <= 0) {
                toast.error("El importe de cada actividad debe ser un número mayor que 0");
                return;
            }
            activities.push({ activityId, amount: activityAmount });
        }

        const input: SubsidyInput = {
            title: form.title.trim(),
            year,
            funder: form.funder.trim(),
            amount,
            description: form.description.trim(),
            status: form.status,
            projectIds: [...form.projectIds],
            placements,
            activities,
        };

        setSaving(true);
        try {
            if (mode.kind === "edit") {
                await subsidyService.update(mode.id, input);
                toast.success("Subvención actualizada correctamente");
            } else {
                await subsidyService.create(input);
                toast.success("Subvención creada correctamente");
            }
            closeForm();
            await loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "No se pudo guardar la subvención"));
        } finally {
            setSaving(false);
        }
    };

    // ── Cambios rápidos de estado desde la lista ──

    const changeStatus = async (subsidy: Subsidy, status: SubsidyStatus) => {
        setBusyId(subsidy.id);
        try {
            await subsidyService.update(subsidy.id, {
                title: subsidy.title,
                year: subsidy.year,
                funder: subsidy.funder,
                amount: subsidy.amount,
                description: subsidy.description,
                status,
                projectIds: subsidy.projectIds,
                placements: subsidy.placements,
                activities: subsidy.activities,
            });
            toast.success(
                status === "PUBLISHED" ? "Subvención publicada" : "Subvención retirada"
            );
            await loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "No se pudo cambiar el estado de la subvención"));
        } finally {
            setBusyId(null);
        }
    };

    // ── Subida de logos ──

    const handleUploadLogo = async () => {
        if (!pendingFile) {
            toast.error("Elige una imagen para el logo (PNG, JPEG o WebP)");
            return;
        }
        if (!logoAlt.trim()) {
            toast.error("Indica un texto alternativo para el logo");
            return;
        }
        if (!/^image\/(png|jpeg|webp)$/i.test(pendingFile.type)) {
            toast.error("El logo debe ser una imagen PNG, JPEG o WebP");
            return;
        }
        if (pendingFile.size > 2_000_000) {
            toast.error("El logo no puede superar 2 MB");
            return;
        }
        setUploadingLogo(true);
        try {
            const logo = await subsidyService.uploadLogo(pendingFile, logoAlt.trim());
            setLogos(prev => [logo, ...prev]);
            setLogoAlt("");
            setPendingFile(null);
            if (logoFileInput.current) logoFileInput.current.value = "";
            toast.success("Logo subido correctamente");
        } catch (err) {
            toast.error(getErrorMessage(err, "No se pudo subir el logo"));
        } finally {
            setUploadingLogo(false);
        }
    };

    // Hooks antes de cualquier retorno condicional (regla de hooks de React).
    const placementDefs = useMemo(() => {
        const defs: { key: string; label: string; locked: boolean }[] = [
            { key: HOME_PLACEMENT, label: "Portada", locked: false },
            { key: ARCHIVE_PLACEMENT, label: "Archivo", locked: true },
        ];
        form.projectIds.forEach(pid => {
            defs.push({ key: projectPlacementKey(pid), label: projectName(pid), locked: false });
        });
        return defs;
    }, [form.projectIds, projectName]);

    const isGeneral = form.projectIds.length === 0;

    if (loading) {
        return (
            <RequirePermission permission={{ obj: "settings", action: "read" }} redirectTo="/mi-espacio">
                <PageContainer>
                    <LoadingSpinner message="Cargando subvenciones..." size="lg" />
                </PageContainer>
            </RequirePermission>
        );
    }

    if (error) {
        return (
            <RequirePermission permission={{ obj: "settings", action: "read" }} redirectTo="/mi-espacio">
                <PageContainer>
                    <h1 className="text-3xl font-extrabold font-display text-yambo-black mb-6 flex items-center gap-2">
                        <FontAwesomeIcon icon={faCoins} className="text-yambo-green-500" />
                        Subvenciones
                    </h1>
                    <ErrorMessage message={error} onRetry={loadAll} />
                </PageContainer>
            </RequirePermission>
        );
    }

    const renderForm = () => (
        <div className="space-y-6">
            <section className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
                <h2 className="text-xl font-bold font-display text-yambo-black flex items-center gap-2">
                    <FontAwesomeIcon icon={faCoins} className="w-4 h-4 text-yambo-green-500" />
                    {mode.kind === "edit" ? "Editar subvención" : "Nueva subvención"}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <InputComponent
                        label="Título"
                        type="text"
                        value={form.title}
                        onChange={e => setForm({ ...form, title: e.target.value })}
                        placeholder="Ayuda al programa de actividades"
                        required
                    />
                    <InputComponent
                        label="Año"
                        type="number"
                        min={1900}
                        max={9999}
                        value={form.year}
                        onChange={e => setForm({ ...form, year: e.target.value })}
                        placeholder="2026"
                        required
                    />
                    <InputComponent
                        label="Concedente"
                        type="text"
                        value={form.funder}
                        onChange={e => setForm({ ...form, funder: e.target.value })}
                        placeholder="Ayuntamiento, IMV, imaginA..."
                        required
                    />
                    <InputComponent
                        label="Importe (€)"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={form.amount}
                        onChange={e => setForm({ ...form, amount: e.target.value })}
                        placeholder="6500.00"
                        required
                    />
                </div>
                <p className="text-sm text-gray-400">
                    El año puede ser cualquier año histórico: la subvención se mostrará en su año de concesión.
                </p>
                <InputComponent
                    label="Descripción"
                    type="textarea"
                    value={form.description}
                    onChange={e => setForm({ ...form, description: e.target.value })}
                    placeholder="A qué fin se destina la subvención"
                    required
                />
                <SelectComponent
                    label="Estado"
                    value={form.status}
                    onChange={e => setForm({ ...form, status: e.target.value as SubsidyStatus })}
                    options={[
                        { value: "DRAFT", label: "Borrador" },
                        { value: "PUBLISHED", label: "Publicada" },
                        { value: "WITHDRAWN", label: "Retirada" },
                    ]}
                />
                <p className="text-sm text-gray-400">
                    Las subvenciones en borrador no son visibles públicamente. Publicar o retirar una
                    subvención existente requiere el permiso de actualización de configuración.
                </p>
            </section>

            <section className="bg-white rounded-2xl border border-gray-100 p-6 space-y-3">
                <h2 className="text-xl font-bold font-display text-yambo-black flex items-center gap-2">
                    <FontAwesomeIcon icon={faDiagramProject} className="w-4 h-4 text-yambo-purple-500" />
                    Proyectos
                </h2>
                <p className="text-sm text-gray-400">
                    Selecciona los proyectos asociados. Sin proyectos, la subvención es general y no se
                    vincula a ninguno.
                </p>
                {isGeneral ? (
                    <p className="text-sm font-medium text-yambo-purple-600 bg-yambo-purple-50 rounded-xl px-3 py-2 inline-flex items-center gap-2">
                        General (sin proyecto)
                    </p>
                ) : (
                    <button
                        type="button"
                        onClick={clearProjects}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-red-600 transition-colors"
                    >
                        <FontAwesomeIcon icon={faXmark} className="w-3 h-3" />
                        Quitar selección (volver a general)
                    </button>
                )}
                {projects.length === 0 ? (
                    <p className="text-sm text-gray-400">No hay proyectos disponibles.</p>
                ) : (
                    <div className="flex flex-wrap gap-2">
                        {projects.map(project => {
                            const selected = form.projectIds.includes(project.id);
                            return (
                                <button
                                    key={project.id}
                                    type="button"
                                    onClick={() => toggleProject(project.id)}
                                    aria-pressed={selected}
                                    className={`px-3.5 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                                        selected
                                            ? "bg-yambo-green-600 border-yambo-green-600 text-white"
                                            : "bg-white border-gray-200 text-gray-700 hover:border-yambo-green-400 hover:bg-yambo-green-50"
                                    }`}
                                >
                                    {project.name}
                                </button>
                            );
                        })}
                    </div>
                )}
            </section>

            {!isGeneral && (
                <section className="bg-white rounded-2xl border border-gray-100 p-6 space-y-3">
                    <h2 className="text-xl font-bold font-display text-yambo-black flex items-center gap-2">
                        <FontAwesomeIcon icon={faCalendarCheck} className="w-4 h-4 text-yambo-purple-500" />
                        Actividades
                    </h2>
                    <p className="text-sm text-gray-400">
                        Reparte (opcionalmente) el importe entre actividades concretas de los proyectos
                        seleccionados. Deja el campo vacío si la actividad no recibe una parte específica.
                    </p>
                    {loadingActivities ? (
                        <p className="text-sm text-gray-400">Cargando actividades...</p>
                    ) : projectActivities.length === 0 ? (
                        <p className="text-sm text-gray-400">
                            Los proyectos seleccionados no tienen actividades todavía.
                        </p>
                    ) : (
                        <div className="divide-y divide-gray-100">
                            {projectActivities.map(activity => (
                                <div key={activity.id} className="flex items-center justify-between gap-4 py-2.5">
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-yambo-black truncate">{activity.name}</p>
                                        {activity.project && (
                                            <p className="text-xs text-gray-400">{activity.project.name}</p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <input
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            value={form.activityAmounts[activity.id] ?? ""}
                                            onChange={e => setActivityAmount(activity.id, e.target.value)}
                                            placeholder="0.00"
                                            aria-label={`Importe para ${activity.name}`}
                                            className="w-28 px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-right focus:ring-2 focus:ring-yambo-green-300 focus:border-yambo-green-400 outline-none"
                                        />
                                        <span className="text-sm text-gray-400">€</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            )}

            <section className="space-y-4">
                <h2 className="text-xl font-bold font-display text-yambo-black flex items-center gap-2">
                    <FontAwesomeIcon icon={faLocationDot} className="w-4 h-4 text-yambo-purple-500" />
                    Ubicaciones y logos
                </h2>
                <p className="text-sm text-gray-400">
                    Decide dónde se muestra la subvención y qué logos reutilizables aparecen en cada
                    ubicación, y en qué orden. Sin cambios, la subvención es visible en todas partes.
                </p>
                {placementDefs.map(def => {
                    const placement = form.placements[def.key] ?? defaultPlacement();
                    return (
                        <section
                            key={def.key}
                            aria-label={`Ubicación ${def.label}`}
                            className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="font-semibold text-yambo-black">{def.label}</h3>
                                {def.locked ? (
                                    <span className="inline-flex items-center gap-1.5 text-xs text-gray-400">
                                        <FontAwesomeIcon icon={faLock} className="w-3 h-3" />
                                        Siempre visible
                                    </span>
                                ) : (
                                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                                        <input
                                            type="checkbox"
                                            aria-label={`Visible en ${def.label.toLowerCase()}`}
                                            checked={placement.visible}
                                            onChange={e => setPlacement(def.key, { visible: e.target.checked })}
                                            className="rounded border-gray-300 text-yambo-green-600 focus:ring-yambo-green-500"
                                        />
                                        Visible en {def.label.toLowerCase()}
                                    </label>
                                )}
                            </div>
                            <LogoPicker
                                logos={logos}
                                selectedIds={placement.logoIds}
                                onChange={ids => setPlacement(def.key, { logoIds: ids })}
                            />
                        </section>
                    );
                })}
            </section>

            <div className="flex flex-wrap justify-end gap-2">
                <ButtonComponent onClick={closeForm} variant="neutral" disabled={saving}>
                    Cancelar
                </ButtonComponent>
                {mode.kind === "new" ? (
                    <RequirePermission permission={{ obj: "settings", action: "create" }} redirect={false}>
                        <ButtonComponent onClick={handleSave} variant="primary" disabled={saving}>
                            {saving ? "Guardando..." : "Guardar"}
                        </ButtonComponent>
                    </RequirePermission>
                ) : (
                    <RequirePermission permission={{ obj: "settings", action: "update" }} redirect={false}>
                        <ButtonComponent onClick={handleSave} variant="primary" disabled={saving}>
                            {saving ? "Guardando..." : "Guardar"}
                        </ButtonComponent>
                    </RequirePermission>
                )}
            </div>
        </div>
    );

    const renderList = () => (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-end gap-3">
                <SelectComponent
                    label="Filtrar por año"
                    value={yearFilter}
                    onChange={e => setYearFilter(e.target.value)}
                    className="w-40"
                    options={[
                        { value: "all", label: "Todos los años" },
                        ...years.map(year => ({ value: String(year), label: String(year) })),
                    ]}
                />
            </div>

            <section className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
                {filtered.length === 0 ? (
                    <p className="p-8 text-center text-gray-400">
                        No hay subvenciones para mostrar.
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50 text-left text-xs font-semibold text-gray-500 uppercase">
                                    <th className="px-4 py-3">Año</th>
                                    <th className="px-4 py-3">Título</th>
                                    <th className="px-4 py-3">Concedente</th>
                                    <th className="px-4 py-3">Importe</th>
                                    <th className="px-4 py-3">Proyectos</th>
                                    <th className="px-4 py-3">Estado</th>
                                    <th className="px-4 py-3 text-right">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map(subsidy => (
                                    <tr key={subsidy.id} className="border-t border-gray-100 align-middle">
                                        <td className="px-4 py-3 font-medium text-gray-700">{subsidy.year}</td>
                                        <td className="px-4 py-3 font-semibold text-yambo-black">{subsidy.title}</td>
                                        <td className="px-4 py-3 text-gray-600">{subsidy.funder}</td>
                                        <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                                            {formatAmount(subsidy.amount)}
                                        </td>
                                        <td className="px-4 py-3 text-gray-600">
                                            {subsidy.projectIds.length === 0
                                                ? "General (sin proyecto)"
                                                : subsidy.projectIds.map(projectName).join(", ")}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${STATUS_BADGE_CLASSES[subsidy.status]}`}
                                            >
                                                {STATUS_LABELS[subsidy.status]}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap justify-end gap-1.5">
                                                <RequirePermission permission={{ obj: "settings", action: "update" }} redirect={false}>
                                                    <ButtonComponent size="sm" variant="neutral" onClick={() => startEdit(subsidy)}>
                                                        Editar
                                                    </ButtonComponent>
                                                    {subsidy.status === "DRAFT" && (
                                                        <ButtonComponent
                                                            size="sm"
                                                            variant="success"
                                                            disabled={busyId === subsidy.id}
                                                            onClick={() => changeStatus(subsidy, "PUBLISHED")}
                                                        >
                                                            Publicar
                                                        </ButtonComponent>
                                                    )}
                                                    {subsidy.status === "PUBLISHED" && (
                                                        <ButtonComponent
                                                            size="sm"
                                                            variant="danger-text"
                                                            disabled={busyId === subsidy.id}
                                                            onClick={() => changeStatus(subsidy, "WITHDRAWN")}
                                                        >
                                                            Retirar
                                                        </ButtonComponent>
                                                    )}
                                                </RequirePermission>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {renderLogoLibrary()}
        </div>
    );

    const renderLogoLibrary = () => (
        <section className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
            <h2 className="text-xl font-bold font-display text-yambo-black flex items-center gap-2">
                <FontAwesomeIcon icon={faImages} className="w-4 h-4 text-yambo-purple-500" />
                Biblioteca de logos
            </h2>
            <p className="text-sm text-gray-400">
                Logos reutilizables que puedes mostrar junto a las subvenciones. PNG, JPEG o WebP, máximo
                2 MB; se suben como el resto de imágenes y se sirven redimensionados en WebP.
            </p>
            <RequirePermission permission={{ obj: "settings", action: "update" }} redirect={false}>
                <div className="flex flex-wrap items-end gap-3">
                    <InputComponent
                        label="Texto alternativo"
                        type="text"
                        value={logoAlt}
                        disabled={uploadingLogo}
                        onChange={e => setLogoAlt(e.target.value)}
                        placeholder="Ayuntamiento de ..."
                    />
                    <label className="flex flex-col font-medium text-yambo-black gap-1.5">
                        <span className="text-md py-1 px-2 font-semibold truncate">Imagen</span>
                        <input
                            type="file"
                            ref={logoFileInput}
                            disabled={uploadingLogo}
                            accept="image/png,image/jpeg,image/webp"
                            aria-label="Imagen del logo"
                            onChange={e => setPendingFile(e.target.files?.[0] ?? null)}
                            className="text-sm text-gray-600 file:mr-2 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-yambo-green-100 file:text-yambo-green-700 file:font-medium"
                        />
                    </label>
                    <ButtonComponent onClick={handleUploadLogo} variant="primary-outline" disabled={uploadingLogo}>
                        {uploadingLogo ? "Subiendo..." : "Subir logo"}
                    </ButtonComponent>
                </div>
            </RequirePermission>
            {logos.length === 0 ? (
                <p className="text-sm text-gray-400">Todavía no hay logos en la biblioteca.</p>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {logos.map(logo => (
                        <div
                            key={logo.id}
                            className="flex items-center gap-2.5 border border-gray-100 rounded-xl p-2.5"
                        >
                            <ResponsiveImage
                                src={logo.imageUrl ?? ""}
                                alt={logo.alt}
                                sizes="40px"
                                maxWidth={160}
                                className="w-10 h-10 object-contain bg-gray-50 rounded-lg"
                            />
                            <span className="text-sm text-gray-700 truncate">{logo.alt}</span>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );

    return (
        <RequirePermission permission={{ obj: "settings", action: "read" }} redirectTo="/mi-espacio">
            <PageContainer>
                <PageHeader
                    title={
                        <span className="flex items-center gap-2">
                            <FontAwesomeIcon icon={faCoins} className="text-yambo-green-500" />
                            Subvenciones
                        </span>
                    }
                    description="Gestiona las subvenciones concedidas: estado, año histórico, proyectos y logos por ubicación."
                    actions={
                        mode.kind === "list" ? (
                            <RequirePermission permission={{ obj: "settings", action: "create" }} redirect={false}>
                                <ButtonComponent onClick={startNew} variant="primary">
                                    <span className="inline-flex items-center gap-2">
                                        <FontAwesomeIcon icon={faPlus} className="w-3 h-3" />
                                        Nueva subvención
                                    </span>
                                </ButtonComponent>
                            </RequirePermission>
                        ) : undefined
                    }
                />
                {mode.kind === "list" ? renderList() : renderForm()}
            </PageContainer>
        </RequirePermission>
    );
}
