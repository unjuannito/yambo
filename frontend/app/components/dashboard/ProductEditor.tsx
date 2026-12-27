import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import toast from "react-hot-toast";
import { getErrorMessage } from "~/types/error";
import { productService, type OptionValue, type Product, type ProductOption, type ProductContent, type ProductSection, type ProductSectionType } from "~/services/productService";
import { FEATURE_ICONS, MAX_FEATURES, MAX_SECTIONS, SIZE_TABLE_TEMPLATE, emptyContent, newSection, resolveContent } from "~/utils/productContent";
import { familyProductService, type FamilyProduct } from "~/services/familyProductService";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrash, faGripVertical, faArrowUp, faArrowDown, faArrowLeft, faPlus, faTableCells } from "@fortawesome/free-solid-svg-icons";
import FileUploader from "~/components/common/FileUploader";
import InputComponent from "~/components/common/forms/InputComponent";
import SelectComponent from "~/components/common/forms/SelectComponent";
import CheckboxComponent from "~/components/common/forms/CheckboxComponent";
import MarkdownEditor from "~/components/common/forms/MarkdownEditor";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, rectSortingStrategy, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import ButtonComponent from "~/components/common/forms/ButtonComponent";

type ProductEditorMode = "create" | "edit";

export interface ProductEditorProps {
    mode: ProductEditorMode;
    productId?: string;
}

function SortableImageItem({ id, url, index, onRemove }: {
    id: string;
    url: string;
    index: number;
    onRemove: (index: number) => void;
}) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    return (
        <div ref={setNodeRef} style={style} className="relative group">
            <img
                src={url}
                alt={`Imagen ${index + 1}`}
                className="w-full h-24 object-cover rounded-xl border border-gray-100"
                onError={(e) => {
                    (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Crect fill='%23f3f4f6' width='100' height='100'/%3E%3Ctext x='50' y='50' text-anchor='middle' dy='.3em' fill='%239ca3af' font-size='12'%3EError%3C/text%3E%3C/svg%3E";
                }}
            />
            <button
                type="button"
                {...attributes}
                {...listeners}
                className="absolute top-1 left-1 bg-gray-800/70 text-white rounded-full w-6 h-6 flex items-center justify-center cursor-grab opacity-0 group-hover:opacity-100 transition-opacity"
            >
                <FontAwesomeIcon icon={faGripVertical} className="w-3 h-3" />
            </button>
            <button
                type="button"
                onClick={() => onRemove(index)}
                className="absolute top-1 right-1 bg-coral text-white rounded-full w-6 h-6 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
            >
                <FontAwesomeIcon icon={faTrash} className="w-3 h-3" />
            </button>
            <span className="absolute bottom-1 left-1 bg-gray-800/70 text-white text-[10px] rounded-full px-1.5">
                {index + 1}
            </span>
        </div>
    );
}

function SortableOptionItem({ id, children }: {
    id: string;
    children: (props: { dragHandleProps: Record<string, any> }) => React.ReactNode;
}) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    return (
        <div ref={setNodeRef} style={style}>
            {children({ dragHandleProps: { ...attributes, ...listeners } })}
        </div>
    );
}

function SortableValueItem({ id, children }: {
    id: string;
    children: (props: { dragHandleProps: Record<string, any> }) => React.ReactNode;
}) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    return (
        <div ref={setNodeRef} style={style}>
            {children({ dragHandleProps: { ...attributes, ...listeners } })}
        </div>
    );
}

interface ValueItemRowProps {
    value: OptionValue;
    optionIndex: number;
    valueIndex: number;
    dragHandleProps: Record<string, any>;
    moveValue: (optionIndex: number, valueIndex: number, dir: "up" | "down") => void;
    updateValue: (optionIndex: number, valueIndex: number, updates: Partial<OptionValue>) => void;
    removeValue: (optionIndex: number, valueIndex: number) => void;
    valuesLength: number;
}

function ValueItemRow({ value, optionIndex, valueIndex, dragHandleProps, moveValue, updateValue, removeValue, valuesLength }: ValueItemRowProps) {
    const { t } = useTranslation();
    return (
        <div className="flex gap-1 items-end">
            <button
                type="button"
                {...dragHandleProps}
                className="cursor-grab text-gray-300 hover:text-gray-500 p-1 self-center"
                title={t('productEditor.dragToReorder')}
            >
                <FontAwesomeIcon icon={faGripVertical} className="w-3 h-3" />
            </button>
            <div className="flex flex-col gap-0.5 self-center">
                <button
                    type="button"
                    onClick={() => moveValue(optionIndex, valueIndex, "up")}
                    disabled={valueIndex === 0}
                    className="text-gray-300 hover:text-gray-500 disabled:opacity-30 disabled:cursor-not-allowed leading-none"
                    title={t('productEditor.moveUp')}
                >
                    <FontAwesomeIcon icon={faArrowUp} className="w-3 h-3" />
                </button>
                <button
                    type="button"
                    onClick={() => moveValue(optionIndex, valueIndex, "down")}
                    disabled={valueIndex === valuesLength - 1}
                    className="text-gray-300 hover:text-gray-500 disabled:opacity-30 disabled:cursor-not-allowed leading-none"
                    title={t('productEditor.moveDown')}
                >
                    <FontAwesomeIcon icon={faArrowDown} className="w-3 h-3" />
                </button>
            </div>
            <div className="flex-1">
                <InputComponent
                    label={t('productEditor.label')}
                    type="text"
                    value={value.label}
                    onChange={(e) => updateValue(optionIndex, valueIndex, { label: e.target.value })}
                    placeholder="ej. XL"
                    className="text-sm"
                />
            </div>
            <div className="w-24">
                <InputComponent
                    label={t('productEditor.price')}
                    type="number"
                    value={value.price || 0}
                    onChange={(e) =>
                        updateValue(optionIndex, valueIndex, {
                            price: parseFloat(e.target.value) || 0,
                        })
                    }
                    className="text-sm"
                />
            </div>
            <button type="button"
                onClick={() => removeValue(optionIndex, valueIndex)}
                className="px-2 py-1 bg-coral text-white rounded-full hover:bg-red-500 text-sm transition-colors"
                aria-label="Quitar valor"
            >
                <FontAwesomeIcon icon={faTrash} className="w-4 h-4" />
            </button>
        </div>
    );
}

function emptyProduct(): Product {
    return {
        id: "",
        name: "",
        projectId: null,
        familyProductId: null,
        active: true,
        basePrice: 0,
        options: [],
        images: [],
        description: "",
        shortDescription: "",
        // Un artículo nuevo arranca solo con la descripción: la guía de tallas y demás se añaden si hacen falta.
        content: { ...emptyContent(), sections: [newSection("description")] },
    };
}

function normalizeOptionalId(value: string | null | undefined): string | undefined {
    const trimmed = (value ?? "").trim();
    return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeOption(option: ProductOption): ProductOption {
    if (option.type === "select") {
        return {
            ...option,
            values: option.values ?? [],
        };
    }

    return {
        ...option,
        values: undefined,
    };
}

export default function ProductEditor({ mode, productId }: ProductEditorProps) {
    const navigate = useNavigate();
    const { t } = useTranslation();

    const isEditing = mode === "edit";

    const [familyProducts, setFamilyProducts] = useState<FamilyProduct[]>([]);
    const [selectedProductId, setSelectedProductId] = useState<string>("");
    const [jsonInput, setJsonInput] = useState("");
    const [jsonError, setJsonError] = useState("");

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [product, setProduct] = useState<Product>(() => emptyProduct());

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
    );

    const imageIdCounter = useRef(0);
    const imageIdMap = useRef(new Map<string, string>());

    const optionIdCounter = useRef(0);
    const optionIdListRef = useRef<string[]>([]);

    const imageIds = useMemo(() => {
        const imgs = product.images || [];
        const newMap = new Map<string, string>();
        const usedIds = new Set<string>();

        const ids = imgs.map((url) => {
            const existingId = imageIdMap.current.get(url);
            if (existingId && !usedIds.has(existingId)) {
                usedIds.add(existingId);
                newMap.set(url, existingId);
                return existingId;
            }
            const id = `img-${imageIdCounter.current++}`;
            usedIds.add(id);
            newMap.set(url, id);
            return id;
        });

        imageIdMap.current = newMap;
        return ids;
    }, [product.images]);

    const optionIds = useMemo(() => {
        const opts = product.options || [];
        const prev = optionIdListRef.current;
        while (prev.length < opts.length) {
            prev.push(`opt-${optionIdCounter.current++}`);
        }
        const ids = prev.slice(0, opts.length);
        optionIdListRef.current = ids;
        return ids;
    }, [product.options.length]);

    useEffect(() => {
        const loadProducts = async () => {
            try {
                setLoading(true);

                const familyResponse = await familyProductService.listFamilyProducts(0, 200);
                setFamilyProducts(familyResponse.content);

                if (isEditing) {
                    if (!productId) {
                        throw new Error("Missing productId for edit mode");
                    }
                    const productToEdit = await productService.getProductById(productId);
                    setProduct({ ...productToEdit, content: resolveContent(productToEdit) });
                    setJsonInput("");
                    setJsonError("");
                    return;
                }

                const response = await productService.getAllProducts(0, 100);
            } catch (err) {
                toast.error(getErrorMessage(err, "¡El producto se nos esconde!"));
                navigate("/mi-espacio/articulos");
            } finally {
                setLoading(false);
            }
        };

        loadProducts();
    }, [isEditing, navigate, productId]);

    // ── Contenido de la ficha (características y secciones) ──
    const content: ProductContent = product.content ?? emptyContent();
    const [editorRevision, setEditorRevision] = useState<Record<string, number>>({});

    const updateContent = (updater: (current: ProductContent) => ProductContent) => {
        setProduct((prev) => ({ ...prev, content: updater(prev.content ?? emptyContent()) }));
    };

    const updateSection = (id: string, updates: Partial<ProductSection>) =>
        updateContent((c) => ({ ...c, sections: c.sections.map((sec) => (sec.id === id ? { ...sec, ...updates } : sec)) }));

    const moveSection = (index: number, direction: -1 | 1) =>
        updateContent((c) => {
            const target = index + direction;
            if (target < 0 || target >= c.sections.length) return c;
            return { ...c, sections: arrayMove(c.sections, index, target) };
        });

    const removeSection = (id: string) =>
        updateContent((c) => ({ ...c, sections: c.sections.filter((sec) => sec.id !== id) }));

    const addSection = (type: ProductSectionType) =>
        updateContent((c) => (c.sections.length >= MAX_SECTIONS ? c : { ...c, sections: [...c.sections, newSection(type)] }));

    const insertSizeTemplate = (section: ProductSection) => {
        const base = section.markdown.trim();
        updateSection(section.id, { markdown: base ? `${base}\n\n${SIZE_TABLE_TEMPLATE}` : SIZE_TABLE_TEMPLATE });
        // El editor markdown no es controlado: se remonta para mostrar el texto nuevo.
        setEditorRevision((prev) => ({ ...prev, [section.id]: (prev[section.id] ?? 0) + 1 }));
    };

    const addFeature = () =>
        updateContent((c) => (c.features.length >= MAX_FEATURES ? c : { ...c, features: [...c.features, { icon: "check", label: "" }] }));

    const updateFeature = (index: number, updates: Partial<ProductContent["features"][number]>) =>
        updateContent((c) => ({ ...c, features: c.features.map((feat, i) => (i === index ? { ...feat, ...updates } : feat)) }));

    const removeFeature = (index: number) =>
        updateContent((c) => ({ ...c, features: c.features.filter((_, i) => i !== index) }));

    const hasSectionOfType = (type: ProductSectionType) => content.sections.some((sec) => sec.type === type);

    const addOption = () => {
        setProduct({
            ...product,
            options: [
                ...product.options,
                {
                    name: "",
                    type: "select",
                    values: [],
                    required: false,
                },
            ],
        });
    };

    const removeOption = (index: number) => {
        setProduct({
            ...product,
            options: product.options.filter((_, i) => i !== index),
        });
    };

    const updateOption = (index: number, updates: Partial<ProductOption>) => {
        const newOptions = [...product.options];
        const next = normalizeOption({ ...newOptions[index], ...updates } as ProductOption);
        newOptions[index] = next;
        setProduct({ ...product, options: newOptions });
    };

    const addValue = (optionIndex: number) => {
        const newOptions = [...product.options];
        const existing = newOptions[optionIndex];

        const nextValues = [...(existing.values ?? [])];
        nextValues.push({
            id: "",
            label: "",
            price: 0,
        });

        newOptions[optionIndex] = normalizeOption({ ...existing, values: nextValues });
        setProduct({ ...product, options: newOptions });
    };

    const removeValue = (optionIndex: number, valueIndex: number) => {
        const newOptions = [...product.options];
        const existing = newOptions[optionIndex];

        const nextValues = (existing.values ?? []).filter((_, i) => i !== valueIndex);
        newOptions[optionIndex] = normalizeOption({ ...existing, values: nextValues });
        setProduct({ ...product, options: newOptions });
    };

    const updateValue = (optionIndex: number, valueIndex: number, updates: Partial<OptionValue>) => {
        const newOptions = [...product.options];
        const existing = newOptions[optionIndex];

        const nextValues = [...(existing.values ?? [])];

        if (updates.label !== undefined) {
            updates.id = updates.label.toLowerCase();
        }

        nextValues[valueIndex] = {
            ...nextValues[valueIndex],
            ...updates,
        };

        newOptions[optionIndex] = normalizeOption({ ...existing, values: nextValues });
        setProduct({ ...product, options: newOptions });
    };

    const moveValue = (optionIndex: number, valueIndex: number, direction: "up" | "down") => {
        const newOptions = [...product.options];
        const existing = newOptions[optionIndex];
        const values = [...(existing.values ?? [])];
        const target = direction === "up" ? valueIndex - 1 : valueIndex + 1;
        if (target < 0 || target >= values.length) return;
        const reordered = arrayMove(values, valueIndex, target);
        newOptions[optionIndex] = normalizeOption({ ...existing, values: reordered });
        setProduct({ ...product, options: newOptions });
    };

    const handleValueDragEnd = (optionIndex: number) => (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;
        const values = product.options[optionIndex].values ?? [];
        const valueIds = values.map((_, i) => `val-${optionIndex}-${i}`);
        const oldIndex = valueIds.indexOf(active.id as string);
        const newIndex = valueIds.indexOf(over.id as string);
        if (oldIndex === -1 || newIndex === -1) return;
        const newOptions = [...product.options];
        const existing = newOptions[optionIndex];
        newOptions[optionIndex] = normalizeOption({ ...existing, values: arrayMove(values, oldIndex, newIndex) });
        setProduct({ ...product, options: newOptions });
    };

    const addImage = () => {
        setProduct({
            ...product,
            images: [...(product.images || []), ""],
        });
    };

    const removeImage = (index: number) => {
        setProduct({
            ...product,
            images: (product.images || []).filter((_, i) => i !== index),
        });
    };

    const moveImage = (index: number, direction: "up" | "down") => {
        const imgs = [...(product.images || [])];
        const target = direction === "up" ? index - 1 : index + 1;
        if (target < 0 || target >= imgs.length) return;
        [imgs[index], imgs[target]] = [imgs[target], imgs[index]];
        setProduct({ ...product, images: imgs });
    };

    const updateImage = (index: number, url: string) => {
        const newImages = [...(product.images || [])];
        newImages[index] = url;
        setProduct({ ...product, images: newImages });
    };

    const moveOption = (index: number, direction: "up" | "down") => {
        const opts = [...product.options];
        const target = direction === "up" ? index - 1 : index + 1;
        if (target < 0 || target >= opts.length) return;
        const newOpts = arrayMove(opts, index, target);
        optionIdListRef.current = arrayMove(optionIdListRef.current, index, target);
        setProduct({ ...product, options: newOpts });
    };

    const handleOptionDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldIndex = optionIds.indexOf(active.id as string);
        const newIndex = optionIds.indexOf(over.id as string);

        optionIdListRef.current = arrayMove(optionIdListRef.current, oldIndex, newIndex);
        setProduct((prev) => ({
            ...prev,
            options: arrayMove(prev.options, oldIndex, newIndex),
        }));
    };

    const handleImageDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldIndex = imageIds.indexOf(active.id as string);
        const newIndex = imageIds.indexOf(over.id as string);

        setProduct((prev) => ({
            ...prev,
            images: arrayMove(prev.images || [], oldIndex, newIndex),
        }));
    };

    const saveProduct = async () => {
        if (!product.name.trim()) {
            toast.error(t('productEditor.nameRequired'));
            return;
        }
        // La BD exige colección: sin ella el guardado fallaba con un error genérico.
        if (!normalizeOptionalId(product.familyProductId)) {
            toast.error(t('productEditor.collectionRequired'));
            return;
        }
        try {
            setSaving(true);

            if (isEditing) {
                if (!productId) {
                    throw new Error("Missing productId for edit mode");
                }

                const productData = {
                    name: product.name,
                    active: product.active,
                    images: product.images,
                    options: product.options,
                    basePrice: product.basePrice,
                    familyProductId: normalizeOptionalId(product.familyProductId),
                    shortDescription: product.shortDescription,
                    content: product.content,
                };

                await productService.updateProduct(productId, productData);
                toast.success("Producto actualizado exitosamente");
                navigate(`/mi-espacio/articulos/${productId}`);
                return;
            }

            await productService.createProduct({
                name: product.name,
                familyProductId: normalizeOptionalId(product.familyProductId),
                basePrice: product.basePrice,
                options: product.options.map(normalizeOption),
                images: product.images,
                shortDescription: product.shortDescription,
                content: product.content,
            });

            toast.success("Producto guardado exitosamente");
            navigate("/mi-espacio/articulos");
        } catch (err) {
            toast.error(getErrorMessage(err, "¡El producto se resiste a guardarse!"));
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-white to-yambo-green-50/30 py-12">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-yambo-green-500 mx-auto"></div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="container mx-auto px-4 pb-10">
            {/* Barra de acciones fija: guardar siempre a mano */}
            <div className="sticky top-0 z-20 -mx-4 mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-white/90 px-4 py-3 backdrop-blur">
                <div className="min-w-0">
                    <ButtonComponent
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate("/mi-espacio/articulos")}
                    >
                        <span className="inline-flex items-center gap-1.5">
                            <FontAwesomeIcon icon={faArrowLeft} className="w-3 h-3" />
                            {t('productEditor.backToProducts')}
                        </span>
                    </ButtonComponent>
                    <h1 className="text-xl sm:text-2xl font-extrabold font-display text-yambo-black truncate">
                        {isEditing ? t('productEditor.editProduct') : t('productEditor.createNewProduct')}
                    </h1>
                    <p className="text-sm text-gray-400">
                        {isEditing ? t('productEditor.editProductDesc') : t('productEditor.createProductDesc')}
                        {" · "}
                        <span className="text-red-500">*</span> {t('productEditor.requiredHint')}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <ButtonComponent variant="neutral" onClick={() => navigate("/mi-espacio/articulos")}>
                        {t('productEditor.cancel')}
                    </ButtonComponent>
                    <ButtonComponent variant="primary" onClick={saveProduct} isLoading={saving}>
                        {isEditing ? t('productEditor.saveChanges') : t('productEditor.createProduct')}
                    </ButtonComponent>
                </div>
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-2">
                {/* Columna izquierda: lo que define y se ve del artículo */}
                <div className="space-y-6">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                        <h2 className="text-xl font-bold font-display text-yambo-black mb-4">{t('productEditor.productDetails')}</h2>
                        <div className="space-y-4">
                            <InputComponent
                                label={t('productEditor.productName')}
                                type="text"
                                required
                                value={product.name}
                                onChange={(e) => setProduct({ ...product, name: e.target.value })}
                                placeholder="ej. Sudadera Jamboloco 2025"
                            />

                            <SelectComponent
                                label={t('productEditor.collection')}
                                required
                                value={product.familyProductId || ""}
                                onChange={(e) =>
                                    setProduct({
                                        ...product,
                                        familyProductId: e.target.value.length ? e.target.value : null,
                                    })
                                }
                                options={[
                                    { value: "", label: t('productEditor.selectCollection') },
                                    ...familyProducts.map((family) => ({
                                        value: family.id,
                                        label: family.status === "DRAFT" ? `${family.name} (${t('productEditor.draftTag')})` : family.name,
                                    })),
                                ]}
                            />

                            <InputComponent
                                label={t('productEditor.basePrice')}
                                type="number"
                                required
                                min={0}
                                step="0.01"
                                value={product.basePrice}
                                onChange={(e) => setProduct({ ...product, basePrice: parseFloat(e.target.value) || 0 })}
                                placeholder="0"
                            />

                            <div>
                                <CheckboxComponent
                                    label={t('productEditor.active')}
                                    variantType="toggle"
                                    variant="right"
                                    checked={product.active}
                                    disabled={!isEditing}
                                    onChange={(e) => {
                                        if (!isEditing) return;
                                        setProduct({ ...product, active: e.target.checked });
                                    }}
                                />
                                {!isEditing && <p className="mt-1 text-xs text-gray-400">{t('productEditor.activeNewHint')}</p>}
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                        <h2 className="text-xl font-bold font-display text-yambo-black mb-1">{t('productEditor.productImages')}</h2>
                        <p className="text-sm text-gray-400 mb-4">{t('productEditor.imagesHelp')}</p>
                        <FileUploader
                            multiple
                            label={t('productEditor.dragOrClickToUpload')}
                            accept="image/jpeg,image/png,image/gif,image/webp,image/svg+xml"
                            onUpload={(file) =>
                                setProduct((prev) => ({
                                    ...prev,
                                    images: [...(prev.images || []), file.url],
                                }))
                            }
                            onDelete={() =>
                                setProduct((prev) => ({
                                    ...prev,
                                    images: (prev.images || []).filter((_, i) => i !== (prev.images || []).length - 1),
                                }))
                            }
                        />
                        {(product.images || []).length > 0 && (
                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleImageDragEnd}>
                                <SortableContext items={imageIds} strategy={rectSortingStrategy}>
                                    <div className="mt-4 grid grid-cols-3 gap-3">
                                        {(product.images || []).map((url, index) => (
                                            <SortableImageItem
                                                key={imageIds[index]}
                                                id={imageIds[index]}
                                                url={url}
                                                index={index}
                                                onRemove={removeImage}
                                            />
                                        ))}
                                    </div>
                                </SortableContext>
                            </DndContext>
                        )}
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                        <h2 className="text-xl font-bold font-display text-yambo-black mb-4">{t('productEditor.summaryAndFeatures')}</h2>
                        <div className="mb-6">
                            <label className="block text-sm font-medium text-gray-700 mb-1">{t('productEditor.shortDescription')}</label>
                            <textarea
                                value={product.shortDescription || ""}
                                onChange={(e) => setProduct({ ...product, shortDescription: e.target.value })}
                                placeholder={t('productEditor.shortDescriptionPlaceholder')}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-yambo-green-500 focus:ring-1 focus:ring-yambo-green-500/50 resize-y"
                                rows={3}
                                maxLength={300}
                            />
                            <div className="flex justify-between gap-3 text-xs text-gray-400 mt-1">
                                <span>{t('productEditor.shortDescriptionHelp')}</span>
                                <span className="shrink-0">{(product.shortDescription || '').length}/300</span>
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1">
                                <h3 className="text-sm font-medium text-gray-700">{t('productEditor.featuresTitle')}</h3>
                                <ButtonComponent
                                    variant="secondary"
                                    size="sm"
                                    onClick={addFeature}
                                    disabled={content.features.length >= MAX_FEATURES}
                                >
                                    <span className="inline-flex items-center gap-1.5">
                                        <FontAwesomeIcon icon={faPlus} className="w-3 h-3" />
                                        {t('productEditor.addFeature')}
                                    </span>
                                </ButtonComponent>
                            </div>
                            <p className="text-xs text-gray-400 mb-3">{t('productEditor.featuresHelp', { max: MAX_FEATURES })}</p>
                            <div className="space-y-2">
                                {content.features.map((feature, index) => (
                                    <div key={index} className="flex items-center gap-2">
                                        <span className="w-9 h-9 shrink-0 rounded-full bg-yambo-green-50 text-yambo-green-600 flex items-center justify-center">
                                            <FontAwesomeIcon icon={(FEATURE_ICONS[feature.icon] ?? FEATURE_ICONS.check).icon} className="w-4 h-4" />
                                        </span>
                                        <select
                                            value={feature.icon}
                                            onChange={(e) => updateFeature(index, { icon: e.target.value })}
                                            aria-label={t('productEditor.featureIcon')}
                                            className="w-32 shrink-0 border border-gray-200 rounded-xl px-2 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-yambo-green-300"
                                        >
                                            {Object.entries(FEATURE_ICONS).map(([key, def]) => (
                                                <option key={key} value={key}>{def.label}</option>
                                            ))}
                                        </select>
                                        <input
                                            type="text"
                                            value={feature.label}
                                            maxLength={40}
                                            onChange={(e) => updateFeature(index, { label: e.target.value })}
                                            placeholder={t('productEditor.featurePlaceholder')}
                                            aria-label={t('productEditor.featureLabel')}
                                            className="min-w-0 flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-yambo-green-300"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => removeFeature(index)}
                                            className="p-2 text-gray-300 hover:text-red-500"
                                            aria-label={t('common.delete')}
                                        >
                                            <FontAwesomeIcon icon={faTrash} className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                                {content.features.length === 0 && (
                                    <p className="text-sm text-gray-400 py-2">{t('productEditor.noFeatures')}</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Columna derecha: secciones de la ficha, cada artículo con las que necesite */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <h2 className="text-xl font-bold font-display text-yambo-black mb-1">{t('productEditor.sectionsTitle')}</h2>
                    <p className="text-sm text-gray-400 mb-4">{t('productEditor.sectionsHelp')}</p>

                    <div className="space-y-4">
                        {content.sections.map((section, index) => (
                            <div key={section.id} className={`rounded-2xl border p-4 ${section.enabled ? "border-gray-200" : "border-dashed border-gray-200 bg-gray-50/60"}`}>
                                <div className="flex flex-wrap items-center gap-2">
                                    <input
                                        type="text"
                                        value={section.title}
                                        maxLength={60}
                                        onChange={(e) => updateSection(section.id, { title: e.target.value })}
                                        placeholder={t('productEditor.sectionTitlePlaceholder')}
                                        aria-label={t('productEditor.sectionTitle')}
                                        className="min-w-0 flex-1 border border-gray-200 rounded-xl px-3 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-yambo-green-300"
                                    />
                                    <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-500">
                                        {t(`productEditor.sectionType.${section.type}`)}
                                    </span>
                                    <button type="button" onClick={() => moveSection(index, -1)} disabled={index === 0}
                                        className="p-1 text-gray-300 hover:text-gray-500 disabled:opacity-30 disabled:cursor-not-allowed" title={t('productEditor.moveUp')}>
                                        <FontAwesomeIcon icon={faArrowUp} className="w-4 h-4" />
                                    </button>
                                    <button type="button" onClick={() => moveSection(index, 1)} disabled={index === content.sections.length - 1}
                                        className="p-1 text-gray-300 hover:text-gray-500 disabled:opacity-30 disabled:cursor-not-allowed" title={t('productEditor.moveDown')}>
                                        <FontAwesomeIcon icon={faArrowDown} className="w-4 h-4" />
                                    </button>
                                    <button type="button" onClick={() => removeSection(section.id)}
                                        className="p-1 text-gray-300 hover:text-red-500" title={t('productEditor.removeSection')}>
                                        <FontAwesomeIcon icon={faTrash} className="w-4 h-4" />
                                    </button>
                                </div>
                                <div className="mt-3">
                                    <CheckboxComponent
                                        label={t('productEditor.sectionShow')}
                                        variantType="toggle"
                                        variant="right"
                                        checked={section.enabled}
                                        onChange={(e) => updateSection(section.id, { enabled: e.target.checked })}
                                    />
                                </div>

                                {section.enabled ? (
                                    <div className="mt-3">
                                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                            <p className="text-xs text-gray-400">{t(`productEditor.sectionHint.${section.type}`)}</p>
                                            {section.type === "sizeGuide" && (
                                                <ButtonComponent variant="secondary" size="sm" onClick={() => insertSizeTemplate(section)}>
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <FontAwesomeIcon icon={faTableCells} className="w-3 h-3" />
                                                        {t('productEditor.insertSizeTemplate')}
                                                    </span>
                                                </ButtonComponent>
                                            )}
                                        </div>
                                        <div className="min-w-0 overflow-x-auto [&_img]:max-w-full [&_img]:h-auto [&_img]:max-h-64 [&_img]:object-contain">
                                            <MarkdownEditor
                                                key={`${section.id}-${editorRevision[section.id] ?? 0}`}
                                                value={section.markdown}
                                                onChange={(value) => updateSection(section.id, { markdown: value })}
                                                className="min-h-[160px] border border-gray-200 rounded-xl"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <p className="mt-3 text-sm text-gray-400">{t('productEditor.sectionHidden')}</p>
                                )}
                            </div>
                        ))}

                        {content.sections.length === 0 && (
                            <p className="text-sm text-gray-400 text-center py-4">{t('productEditor.noSections')}</p>
                        )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                        {!hasSectionOfType("description") && (
                            <ButtonComponent variant="secondary" size="sm" onClick={() => addSection("description")}>
                                + {t('productEditor.sectionType.description')}
                            </ButtonComponent>
                        )}
                        {!hasSectionOfType("sizeGuide") && (
                            <ButtonComponent variant="secondary" size="sm" onClick={() => addSection("sizeGuide")}>
                                + {t('productEditor.sectionType.sizeGuide')}
                            </ButtonComponent>
                        )}
                        <ButtonComponent variant="secondary" size="sm" onClick={() => addSection("custom")}
                            disabled={content.sections.length >= MAX_SECTIONS}>
                            + {t('productEditor.addCustomSection')}
                        </ButtonComponent>
                    </div>
                    {content.sections.length >= MAX_SECTIONS && (
                        <p className="mt-2 text-xs text-amber-700">{t('productEditor.sectionsLimit', { max: MAX_SECTIONS })}</p>
                    )}
                </div>
            </div>

            <div className="mt-6">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-xl font-bold font-display text-yambo-black">{t('productEditor.productOptions')}</h2>
                            <ButtonComponent
                                variant="primary"
                                size="sm"
                                onClick={addOption}
                            >
                                {t('productEditor.addOption')}
                            </ButtonComponent>
                        </div>

                        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleOptionDragEnd}>
                            <SortableContext items={optionIds} strategy={verticalListSortingStrategy}>
                        <div className="space-y-6">
                            {product.options.map((option, optionIndex) => (
                                <SortableOptionItem key={optionIds[optionIndex]} id={optionIds[optionIndex]}>
                                    {({ dragHandleProps }) => (
                                <div className="border border-gray-100 rounded-2xl p-5">
                                    <div className="flex justify-between items-center mb-4">
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                {...dragHandleProps}
                                                className="cursor-grab text-gray-300 hover:text-gray-500 p-1"
                                                title={t('productEditor.dragToReorder')}
                                            >
                                                <FontAwesomeIcon icon={faGripVertical} className="w-4 h-4" />
                                            </button>
                                            <h3 className="font-bold text-lg text-yambo-black">{t('productEditor.option', {count: optionIndex + 1})}</h3>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => moveOption(optionIndex, "up")}
                                                disabled={optionIndex === 0}
                                                className="p-1 text-gray-300 hover:text-gray-500 disabled:opacity-30 disabled:cursor-not-allowed"
                                                title={t('productEditor.moveUp')}
                                            >
                                                <FontAwesomeIcon icon={faArrowUp} className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => moveOption(optionIndex, "down")}
                                                disabled={optionIndex === product.options.length - 1}
                                                className="p-1 text-gray-300 hover:text-gray-500 disabled:opacity-30 disabled:cursor-not-allowed"
                                                title={t('productEditor.moveDown')}
                                            >
                                                <FontAwesomeIcon icon={faArrowDown} className="w-4 h-4" />
                                            </button>
                                            <ButtonComponent
                                                variant="danger-text"
                                                size="sm"
                                                onClick={() => removeOption(optionIndex)}
                                                className="ml-2"
                                            >
                                                {t('common.delete')}
                                            </ButtonComponent>
                                        </div>
                                    </div>

                                    <div className="grid md:grid-cols-2 gap-4 mb-4">
                                        <InputComponent
                                            label={t('productEditor.name')}
                                            type="text"
                                            value={option.name}
                                            onChange={(e) => updateOption(optionIndex, { name: e.target.value })}
                                            placeholder="ej. Talla"
                                        />

                                        <SelectComponent
                                            label={t('productEditor.type')}
                                            value={option.type}
                                            onChange={(e) =>
                                                updateOption(optionIndex, {
                                                    type: e.target.value as ProductOption["type"],
                                                })
                                            }
                                            options={[
                                                { value: "select", label: t('productEditor.selectOption') },
                                                { value: "checkbox", label: t('productEditor.checkboxOption') },
                                                { value: "text_input", label: t('productEditor.textInputOption') },
                                            ]}
                                        />
                                    </div>

                                    <div className="mb-4">
                                        <CheckboxComponent
                                            label={t('productEditor.required')}
                                            variant="left"
                                            checked={!!option.required}
                                            onChange={(e) => updateOption(optionIndex, { required: e.target.checked })}
                                        />
                                    </div>

                                    <div className="mb-4">
                                        <p className="text-xs font-medium text-gray-500 mb-2">{t('productEditor.excludeFromExcelReports')}</p>
                                        <div className="flex flex-col gap-2">
                                            <CheckboxComponent
                                                label={t('productEditor.excludeFromFull')}
                                                variant="left"
                                                checked={!!option.excludeFromFull}
                                                onChange={(e) => updateOption(optionIndex, { excludeFromFull: e.target.checked || undefined })}
                                            />
                                            <CheckboxComponent
                                                label={t('productEditor.excludeFromProduction')}
                                                variant="left"
                                                checked={!!option.excludeFromProduction}
                                                onChange={(e) => updateOption(optionIndex, { excludeFromProduction: e.target.checked || undefined })}
                                            />
                                        </div>
                                    </div>

                                    {option.type === "select" && (
                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between">
                                                <h4 className="font-semibold text-yambo-black">Valores</h4>
                                                <ButtonComponent
                                                    variant="primary"
                                                    size="sm"
                                                    onClick={() => addValue(optionIndex)}
                                                >
                                                    {t('productEditor.addValue')}
                                                </ButtonComponent>
                                            </div>

                                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleValueDragEnd(optionIndex)}>
                                                <SortableContext items={(option.values || []).map((_, vi) => `val-${optionIndex}-${vi}`)} strategy={verticalListSortingStrategy}>
                                            {(option.values || []).map((value, valueIndex) => (
                                                <SortableValueItem key={`val-${optionIndex}-${valueIndex}`} id={`val-${optionIndex}-${valueIndex}`}>
                                                    {({ dragHandleProps }) => (
                                                        <ValueItemRow
                                                            value={value}
                                                            optionIndex={optionIndex}
                                                            valueIndex={valueIndex}
                                                            dragHandleProps={dragHandleProps}
                                                            moveValue={moveValue}
                                                            updateValue={updateValue}
                                                            removeValue={removeValue}
                                                            valuesLength={(option.values || []).length}
                                                        />
                                                    )}
                                                </SortableValueItem>
                                            ))}
                                                </SortableContext>
                                            </DndContext>

                                            {(option.values || []).length === 0 && (
                                                <p className="text-gray-400 text-sm">{t('productEditor.noValues')}</p>
                                            )}
                                        </div>
                                    )}

                                    {option.type === "text_input" && (
                                        <div className="mt-4">
                                            <InputComponent
                                                label={t('productEditor.additionalPrice')}
                                                type="number"
                                                value={option.price || 0}
                                                onChange={(e) =>
                                                    updateOption(optionIndex, {
                                                        price: parseFloat(e.target.value) || 0,
                                                    })
                                                }
                                                className="w-40"
                                            />
                                        </div>
                                    )}
                                </div>
                                    )}
                                </SortableOptionItem>
                            ))}

                            {product.options.length === 0 && (
                                <p className="text-gray-400 text-sm text-center py-4">
                                    {t('productEditor.noOptions')}
                                </p>
                            )}
                        </div>
                            </SortableContext>
                        </DndContext>
                    </div>
            </div>
        </div>
    );
}
