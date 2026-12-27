import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { Modal } from "~/components/common/Modal";
import InputComponent from "~/components/common/forms/InputComponent";
import MultiSelectComponent from "~/components/common/forms/MultiSelectComponent";
import ButtonComponent from "~/components/common/forms/ButtonComponent";
import { LoadingSpinner } from "~/components/common/LoadingSpinner";
import { RoleAccessFields } from "~/components/dashboard/RoleAccessFields";
import {
    familyProductService,
    type CollectionProductSummary,
    type FamilyProduct,
    type RoleAccess,
} from "~/services/familyProductService";
import type { Project } from "~/services/projectService";
import { getErrorMessage } from "~/types/error";

export type CloneForm = {
    name: string;
    startTms: string;
    endTms: string;
    projectIds: string[];
    roleAccess: RoleAccess[];
    copyWatchers: boolean;
};

/** Una colección con la fecha de fin ya pasada obliga a elegir fechas nuevas al clonarla. */
export function hasPastDates(source: Pick<FamilyProduct, "endTms">, now: Date = new Date()): boolean {
    if (!source.endTms) return true;
    return new Date(source.endTms).getTime() <= now.getTime();
}

export function buildCloneForm(source: FamilyProduct, copyLabel: string, now: Date = new Date()): CloneForm {
    const past = hasPastDates(source, now);
    return {
        name: `${copyLabel} ${source.name}`,
        startTms: past ? "" : (source.startTms?.slice(0, 16) ?? ""),
        endTms: past ? "" : (source.endTms?.slice(0, 16) ?? ""),
        projectIds: source.projectIds ?? [],
        roleAccess: source.roleAccess ?? [],
        copyWatchers: false,
    };
}

/** Devuelve la clave i18n del primer error del formulario, o null si es válido. */
export function validateCloneForm(form: CloneForm, now: Date = new Date()): string | null {
    if (!form.name.trim()) return "merch.collectionNameRequired";
    if (!form.startTms) return "merch.collectionStartRequired";
    if (!form.endTms) return "merch.collectionEndRequired";
    const start = new Date(form.startTms).getTime();
    const end = new Date(form.endTms).getTime();
    if (start >= end) return "merch.cloneStartAfterEnd";
    if (end <= now.getTime()) return "merch.cloneEndInPast";
    return null;
}

const formatPrice = (value: number) =>
    Number(value).toLocaleString("es-ES", { style: "currency", currency: "EUR" });

interface CloneCollectionModalProps {
    /** Colección a clonar; `null` = modal cerrado. */
    source: FamilyProduct | null;
    projects: Project[];
    onClose: () => void;
    onCloned: (copy: FamilyProduct) => void | Promise<void>;
}

export function CloneCollectionModal({ source, projects, onClose, onCloned }: CloneCollectionModalProps) {
    const { t } = useTranslation();
    const [form, setForm] = useState<CloneForm | null>(null);
    const [products, setProducts] = useState<CollectionProductSummary[]>([]);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [loadingProducts, setLoadingProducts] = useState(false);
    const [saving, setSaving] = useState(false);

    const sourceId = source?.id;
    useEffect(() => {
        if (!source) {
            setForm(null);
            return;
        }
        setForm(buildCloneForm(source, t("merch.cloneCopyPrefix")));
        setProducts([]);
        setSelected(new Set());
        setSaving(false);
        let cancelled = false;
        setLoadingProducts(true);
        familyProductService
            .listCollectionProducts(source.id)
            .then((list) => {
                if (cancelled) return;
                setProducts(list);
                setSelected(new Set(list.map((p) => p.id)));
            })
            .catch((err) => {
                if (!cancelled) toast.error(getErrorMessage(err, t("merch.cloneProductsError")));
            })
            .finally(() => {
                if (!cancelled) setLoadingProducts(false);
            });
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sourceId]);

    const projectOptions = useMemo(
        () => projects.map((project) => ({ value: project.id, label: project.name })),
        [projects]
    );

    if (!source || !form) return null;

    const pastDates = hasPastDates(source);
    const allSelected = products.length > 0 && selected.size === products.length;

    const toggleProduct = (id: string) =>
        setSelected((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });

    const handleClone = async () => {
        const errorKey = validateCloneForm(form);
        if (errorKey) {
            toast.error(t(errorKey));
            return;
        }
        try {
            setSaving(true);
            const copy = await familyProductService.cloneFamilyProduct(source.id, {
                name: form.name.trim(),
                startTms: form.startTms,
                endTms: form.endTms,
                projectIds: form.projectIds,
                roleAccess: form.roleAccess,
                productIds: products.filter((p) => selected.has(p.id)).map((p) => p.id),
                copyWatchers: form.copyWatchers,
            });
            toast.success(t("merch.cloneSuccess"));
            await onCloned(copy);
        } catch (err) {
            toast.error(getErrorMessage(err, t("merch.cloneError")));
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal
            isOpen
            onClose={onClose}
            title={t("merch.cloneCollectionTitle", { name: source.name })}
            size="lg"
            footer={
                <>
                    <ButtonComponent onClick={onClose} variant="neutral" disabled={saving}>
                        {t("common.cancel")}
                    </ButtonComponent>
                    <ButtonComponent onClick={handleClone} variant="primary" disabled={saving || loadingProducts}>
                        {saving ? t("merch.saving") : t("merch.cloneConfirm")}
                    </ButtonComponent>
                </>
            }
        >
            <div className="flex flex-col gap-4">
                <p className="text-sm text-gray-600">{t("merch.cloneDraftNote")}</p>
                <InputComponent
                    label={t("merch.collectionName")}
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((prev) => prev && { ...prev, name: e.target.value })}
                    required
                />
                {pastDates && (
                    <p role="alert" className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                        {t("merch.clonePastDatesNote")}
                    </p>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <InputComponent
                        label={t("merch.collectionStartLabel")}
                        type="datetime-local"
                        value={form.startTms}
                        onChange={(e) => setForm((prev) => prev && { ...prev, startTms: e.target.value })}
                        required
                    />
                    <InputComponent
                        label={t("merch.collectionEndLabel")}
                        type="datetime-local"
                        value={form.endTms}
                        onChange={(e) => setForm((prev) => prev && { ...prev, endTms: e.target.value })}
                        required
                    />
                </div>
                <div className="relative">
                    <label className="block text-sm font-medium text-gray-600 mb-1">
                        {t("merch.collectionProjectsLabel")}
                    </label>
                    <MultiSelectComponent
                        value={form.projectIds}
                        options={projectOptions}
                        placeholder={t("merch.selectProjects")}
                        name="projectIds"
                        onChange={(e) => {
                            const projectIds = Array.from(
                                (e.target as HTMLSelectElement).selectedOptions,
                                (option) => option.value
                            );
                            setForm((prev) => prev && { ...prev, projectIds });
                        }}
                    />
                </div>
                <RoleAccessFields
                    projectIds={form.projectIds}
                    projects={projects}
                    value={form.roleAccess}
                    onChange={(roleAccess) => setForm((prev) => prev && { ...prev, roleAccess })}
                />

                <fieldset className="border border-gray-200 rounded-lg p-4">
                    <legend className="px-1 text-sm font-medium text-gray-600">
                        {t("merch.cloneProductsLegend", { selected: selected.size, total: products.length })}
                    </legend>
                    {loadingProducts ? (
                        <LoadingSpinner size="sm" message={t("merch.cloneProductsLoading")} />
                    ) : products.length === 0 ? (
                        <p className="text-sm text-gray-500">{t("merch.cloneNoProducts")}</p>
                    ) : (
                        <div className="flex flex-col gap-1">
                            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer pb-2 border-b border-gray-100">
                                <input
                                    type="checkbox"
                                    checked={allSelected}
                                    onChange={() =>
                                        setSelected(allSelected ? new Set() : new Set(products.map((p) => p.id)))
                                    }
                                    className="rounded border-gray-300"
                                />
                                {t("merch.cloneSelectAll")}
                            </label>
                            <div className="max-h-56 overflow-y-auto flex flex-col">
                                {products.map((product) => (
                                    <label
                                        key={product.id}
                                        className="flex items-center gap-2 text-sm py-1.5 cursor-pointer"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={selected.has(product.id)}
                                            onChange={() => toggleProduct(product.id)}
                                            className="rounded border-gray-300"
                                        />
                                        <span className="flex-1">{product.name}</span>
                                        {!product.active && (
                                            <span className="text-xs text-gray-500">{t("merch.cloneInactive")}</span>
                                        )}
                                        <span className="text-xs text-gray-500">
                                            {formatPrice(product.basePrice)}
                                        </span>
                                    </label>
                                ))}
                            </div>
                            <p className="text-xs text-gray-500 pt-2">{t("merch.cloneImagesNote")}</p>
                        </div>
                    )}
                </fieldset>

                <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                        type="checkbox"
                        checked={form.copyWatchers}
                        onChange={(e) => setForm((prev) => prev && { ...prev, copyWatchers: e.target.checked })}
                        className="rounded border-gray-300"
                    />
                    {t("merch.cloneCopyWatchers")}
                </label>
            </div>
        </Modal>
    );
}
