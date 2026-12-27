import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import i18n from "~/i18n/config";
import { useParams, useNavigate, Link } from "react-router";
import { productService, type Product } from "~/services/productService";
import { familyProductService, type FamilyProduct } from "~/services/familyProductService";
import { productViewService } from "~/services/productViewService";
import { useCart } from "~/context/CartContext";
import ButtonComponent from "~/components/common/forms/ButtonComponent";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faArrowLeft, faLock, faTruckFast, faBan, faClock, faChevronRight, faChevronLeft, faCalendarDays,
    faMagnifyingGlassPlus, faShirt, faCartShopping, faFileLines, faRulerCombined, faCheck, faCircleInfo,
} from "@fortawesome/free-solid-svg-icons";
import { transposeMarkdownTable } from "~/utils/markdownTable";
import { FEATURE_ICONS, firstParagraph, resolveContent, visibleSections } from "~/utils/productContent";
import type { ProductSection } from "~/services/productService";
import { orderAvailability, type OrderBlockReason } from "~/utils/collectionPhase";
import ProductOptionsFields from "~/components/common/forms/ProductOptionsFields";
import { calculateProductPrice } from "~/utils/calculatePrice";
import MarkdownEditor from "~/components/common/forms/MarkdownEditor";

import { LoadingSpinner } from "~/components/common/LoadingSpinner";
import { ErrorMessage } from "~/components/common/ErrorMessage";
import { getErrorMessage } from "~/types/error";
import toast from "react-hot-toast";

const BLOCK_STYLES: Record<OrderBlockReason, { icon: typeof faLock; box: string }> = {
    closed: { icon: faLock, box: "bg-amber-50 border-amber-200 text-amber-900" },
    delivered: { icon: faTruckFast, box: "bg-gray-50 border-gray-200 text-gray-700" },
    canceled: { icon: faBan, box: "bg-red-50 border-red-200 text-red-800" },
    notStarted: { icon: faClock, box: "bg-blue-50 border-blue-200 text-blue-800" },
};

export function meta() {
    return [
        { title: i18n.t("merch.productPageTitle") },
        {
            name: "description",
            content: i18n.t("merch.productMeta"),
        },
    ];
}

/** Texto de una sección. La guía de tallas pone la ilustración a un lado y la tabla (girada) al otro. */
function SectionBody({ section }: { section: ProductSection }) {
    const wrap = "min-w-0 overflow-x-auto [&_img]:max-w-full [&_img]:h-auto";
    if (section.type !== "sizeGuide") {
        return (
            <div className={wrap}>
                <MarkdownEditor key={section.id} value={section.markdown} readOnly className="border-0" />
            </div>
        );
    }
    const lines = section.markdown.split("\n");
    const images = lines.filter((l) => /^!\[/.test(l.trim())).join("\n\n");
    // La tabla se gira (tallas en filas): con muchas columnas no cabe en móvil sin desplazarla.
    const rest = transposeMarkdownTable(lines.filter((l) => !/^!\[/.test(l.trim())).join("\n").trim());
    return (
        <div className={`grid grid-cols-1 gap-6 ${images && rest ? "md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : ""} md:items-start`}>
            {images && (
                <div className={wrap}>
                    <MarkdownEditor key={`${section.id}-img`} value={images} readOnly className="border-0" />
                </div>
            )}
            {rest && (
                <div className={wrap}>
                    <MarkdownEditor key={`${section.id}-rest`} value={rest} readOnly className="border-0" />
                </div>
            )}
        </div>
    );
}

export default function ProductPage() {
    const { t } = useTranslation();
    const { productId } = useParams<{ productId: string }>();
    const navigate = useNavigate();
    const { addItem } = useCart();
    const [product, setProduct] = useState<Product | null>(null);
    const [drop, setDrop] = useState<FamilyProduct | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [configuration, setConfiguration] = useState<Record<string, any>>({});
    const [totalPrice, setTotalPrice] = useState(0);
    const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);
    const [activeImage, setActiveImage] = useState(0);
    const [activeSectionId, setActiveSectionId] = useState<string | null>(null);

    useEffect(() => {
        const loadProduct = async () => {
            if (!productId) return;
            try {
                setLoading(true);
                const prod = await productService.getProductById(productId);

                setProduct(prod);
                setTotalPrice(prod.basePrice);
                document.title = `${t("merch.productPageTitle")} - ${prod.name}`;

                if (prod.familyProductId) {
                    try {
                        const dropData = await familyProductService.getFamilyProduct(prod.familyProductId);
                        setDrop(dropData);
                    } catch {
                        // Drop data is supplementary
                    }
                }
            } catch (err) {
                setError(getErrorMessage(err, t("merch.productDataError")));
            } finally {
                setLoading(false);
            }
        };

        loadProduct();
    }, [productId, t]);

    useEffect(() => {
        if (productId) {
            productViewService.trackView(productId);
        }
    }, [productId]);

    useEffect(() => {
        if (product) {
            setTotalPrice(calculateProductPrice(product, configuration));
        }
    }, [configuration, product]);

    const content = useMemo(() => resolveContent(product), [product]);
    const sections = useMemo(() => visibleSections(content), [content]);
    const activeSection: ProductSection | undefined =
        sections.find((s) => s.id === activeSectionId) ?? sections[0];
    const descriptionSection = content.sections.find((s) => s.type === "description" && s.enabled);
    const summary = product?.shortDescription || firstParagraph(descriptionSection?.markdown ?? "");

    const availability = orderAvailability(drop);
    const blockReason = availability.orderable ? null : availability.reason;

    const handleAddToCart = () => {
        if (!product || blockReason) return;

        const missingRequired = product.options.filter(
            (option) => option.required && !configuration[option.name]
        );

        if (missingRequired.length > 0) {
            toast.error(t("merch.missingOptions", { options: missingRequired.map(o => o.name).join(", ") }));
            return;
        }

        addItem(product, configuration, totalPrice);
        toast.success(t("merch.addedToCart"));
    };

    const openImageModal = (index: number) => {
        setSelectedImageIndex(index);
    };

    const closeImageModal = () => {
        setSelectedImageIndex(null);
    };

    const nextImage = () => {
        if (product?.images && selectedImageIndex !== null) {
            setSelectedImageIndex((selectedImageIndex + 1) % product.images.length);
        }
    };

    const prevImage = () => {
        if (product?.images && selectedImageIndex !== null) {
            setSelectedImageIndex((selectedImageIndex - 1 + product.images.length) % product.images.length);
        }
    };

    if (loading) {
        return (
            <main className="flex flex-col p-3 sm:p-6 w-full">
                <div className="flex justify-center py-12">
                    <LoadingSpinner size="lg" message={t("merch.productLoading")} />
                </div>
            </main>
        );
    }

    if (error || !product) {
        return (
            <main className="flex flex-col p-3 sm:p-6 w-full">
                <h1 className="text-3xl font-extrabold font-display text-yambo-black mb-6">{t("merch.productNotFound")}</h1>
                <ErrorMessage message={error || t("merch.productUnavailable")} className="mb-4" />
                <div>
                    <ButtonComponent
                        onClick={() => navigate("/mi-espacio/articulos")}
                        variant="neutral"
                    >
                        {t("merch.backToArticles")}
                    </ButtonComponent>
                </div>
            </main>
        );
    }

    const formatEuro = (value: number) => value.toFixed(2).replace(".", ",") + " €";
    const formatDate = (iso: string) =>
        new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
    const images = product.images ?? [];
    const currentIndex = Math.min(activeImage, Math.max(images.length - 1, 0));

    return (
        <main className="flex flex-col p-3 sm:p-6 w-full max-w-7xl mx-auto">
            <div className="mb-4 sm:mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
                <ButtonComponent
                    onClick={() => navigate("/mi-espacio/articulos")}
                    variant="neutral"
                    size="sm"
                >
                    <span className="inline-flex items-center gap-1.5">
                        <FontAwesomeIcon icon={faArrowLeft} className="w-3 h-3" />
                        {t("merch.backToArticles")}
                    </span>
                </ButtonComponent>
                <nav aria-label="breadcrumb" className="hidden sm:flex items-center gap-2 text-sm text-gray-500 min-w-0">
                    <Link to="/mi-espacio/articulos" className="hover:text-yambo-green-700">{t("merch.articles")}</Link>
                    {drop && (
                        <>
                            <FontAwesomeIcon icon={faChevronRight} className="w-2.5 h-2.5 text-gray-300" />
                            <span className="truncate">{drop.name}</span>
                        </>
                    )}
                    <FontAwesomeIcon icon={faChevronRight} className="w-2.5 h-2.5 text-gray-300" />
                    <span className="font-semibold text-yambo-black truncate">{product.name}</span>
                </nav>
            </div>

            {blockReason && (
                <div role="status" className={`mb-4 sm:mb-6 flex items-start gap-3 rounded-2xl border p-4 ${BLOCK_STYLES[blockReason].box}`}>
                    <FontAwesomeIcon icon={BLOCK_STYLES[blockReason].icon} className="w-4 h-4 mt-1 shrink-0" />
                    <div>
                        <p className="font-bold">{t(`merch.block.${blockReason}.title`)}</p>
                        <p className="text-sm opacity-90">
                            {t(`merch.block.${blockReason}.text`, {
                                date: drop ? formatDate(blockReason === "notStarted" ? drop.startTms : drop.endTms) : "",
                            })}
                        </p>
                    </div>
                </div>
            )}

            {/* Móvil: una columna (título, galería, precio y texto, formulario). Escritorio: galería | info | formulario. */}
            <div className={`grid grid-cols-1 gap-x-8 gap-y-5 ${blockReason ? "lg:grid-cols-[1.25fr_1fr]" : "lg:grid-cols-[1.25fr_1fr_1.1fr]"} lg:grid-rows-[auto_1fr] lg:items-start`}>
                {/* Título + colección + disponibilidad */}
                <div className="lg:col-start-2 lg:row-start-1">
                    <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold font-display text-yambo-black leading-tight mb-3">
                        {product.name}
                    </h1>
                    {drop && (
                        <div className="space-y-2">
                            <span className="inline-block bg-yambo-green-600 text-white px-4 py-1.5 rounded-full font-semibold text-sm">
                                {drop.name}
                            </span>
                            {drop.endTms && (
                                <p className="flex items-center gap-2 text-sm sm:text-base text-gray-600">
                                    <FontAwesomeIcon icon={faCalendarDays} className="w-4 h-4 text-gray-500" />
                                    <span>
                                        {t(blockReason === "notStarted" ? "merch.availableFrom" : blockReason ? "merch.orderedUntil" : "merch.availableUntil")}{" "}
                                        {formatDate(blockReason === "notStarted" ? drop.startTms : drop.endTms)}
                                    </span>
                                </p>
                            )}
                        </div>
                    )}
                </div>

                {/* Galería */}
                <div className="lg:col-start-1 lg:row-start-1 lg:row-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 p-2 sm:p-3">
                    {images.length > 0 ? (
                        <div className="space-y-3">
                            <div className="relative aspect-[2/1] sm:aspect-[4/3] lg:aspect-[6/5] bg-gray-50 rounded-xl overflow-hidden flex items-center justify-center">
                                <img
                                    src={images[currentIndex]}
                                    alt={product.name}
                                    className="w-full h-full object-contain cursor-zoom-in"
                                    onClick={() => openImageModal(currentIndex)}
                                />
                                <button type="button"
                                    onClick={() => openImageModal(currentIndex)}
                                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white shadow flex items-center justify-center text-gray-600 hover:text-yambo-green-700"
                                    aria-label={t("merch.zoomImage")}
                                >
                                    <FontAwesomeIcon icon={faMagnifyingGlassPlus} className="w-4 h-4" />
                                </button>
                                {images.length > 1 && (
                                    <>
                                        <button type="button"
                                            onClick={(e) => { e.stopPropagation(); setActiveImage((currentIndex - 1 + images.length) % images.length); }}
                                            className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white shadow flex items-center justify-center text-gray-700 hover:text-yambo-green-700"
                                            aria-label={t("merch.prevImage")}
                                        >
                                            <FontAwesomeIcon icon={faChevronLeft} className="w-3.5 h-3.5" />
                                        </button>
                                        <button type="button"
                                            onClick={(e) => { e.stopPropagation(); setActiveImage((currentIndex + 1) % images.length); }}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white shadow flex items-center justify-center text-gray-700 hover:text-yambo-green-700"
                                            aria-label={t("merch.nextImage")}
                                        >
                                            <FontAwesomeIcon icon={faChevronRight} className="w-3.5 h-3.5" />
                                        </button>
                                    </>
                                )}
                            </div>

                            {images.length > 1 && (
                                <div className="flex gap-2 overflow-x-auto pb-1">
                                    {images.map((image, idx) => (
                                        <button type="button"
                                            key={idx}
                                            onClick={() => setActiveImage(idx)}
                                            aria-label={`${product.name} ${idx + 1}`}
                                            aria-current={currentIndex === idx}
                                            className={`shrink-0 w-16 h-14 sm:w-[4.5rem] sm:h-16 rounded-lg overflow-hidden bg-gray-50 border-2 transition-all ${
                                                currentIndex === idx
                                                    ? "border-yambo-green-600 p-0.5"
                                                    : "border-gray-100 hover:border-gray-300"
                                            }`}
                                        >
                                            <img src={image} alt="" className="w-full h-full object-cover rounded-md" />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="w-full aspect-[4/3] bg-gray-100 rounded-xl flex items-center justify-center">
                            <span className="text-gray-400">{t("merch.noImage")}</span>
                        </div>
                    )}
                </div>

                {/* Precio + resumen */}
                <div className="lg:col-start-2 lg:row-start-2 space-y-3">
                    <p className="text-3xl sm:text-4xl font-extrabold text-yambo-green-600">{formatEuro(product.basePrice)}</p>
                    {summary && <p className="text-base text-gray-700 leading-relaxed">{summary}</p>}
                    {content.features.length > 0 && (
                        <ul className="flex flex-wrap gap-x-6 gap-y-4 pt-2" aria-label={t("merch.features")}>
                            {content.features.map((feature, idx) => (
                                <li key={idx} className="flex flex-col items-center gap-2 text-center text-xs sm:text-sm text-gray-700 w-20">
                                    <span className="w-11 h-11 rounded-full bg-yambo-green-50 text-yambo-green-600 flex items-center justify-center">
                                        <FontAwesomeIcon icon={(FEATURE_ICONS[feature.icon] ?? FEATURE_ICONS.check).icon} className="w-5 h-5" />
                                    </span>
                                    {feature.label}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {/* Panel de pedido (fijo en escritorio). Sin pedidos, no se muestra ningún campo. */}
                {!blockReason && (
                <div className="lg:col-start-3 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-6">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
                        <h2 className="flex items-center gap-2.5 text-lg sm:text-xl font-bold font-display text-yambo-black mb-4">
                            <FontAwesomeIcon icon={faShirt} className="w-5 h-5 text-yambo-green-600" />
                            {t("merch.customizeOrder")}
                        </h2>
                        <div className="space-y-4">
                            <ProductOptionsFields
                                product={product}
                                configuration={configuration}
                                onChange={setConfiguration}
                            />
                        </div>

                        <hr className="my-4 border-gray-100" />

                        <div className="flex items-center justify-between mb-4">
                            <span className="text-base sm:text-xl font-bold text-yambo-black">{t("merch.totalLabel")}</span>
                            <span className="text-xl sm:text-2xl font-extrabold text-yambo-green-600">{formatEuro(totalPrice)}</span>
                        </div>

                        <ButtonComponent className="w-full" variant="primary" onClick={handleAddToCart}>
                            <span className="inline-flex items-center justify-center gap-2.5">
                                <FontAwesomeIcon icon={faCartShopping} className="w-4 h-4" />
                                {t("merch.addToCart")}
                            </span>
                        </ButtonComponent>
                    </div>
                </div>
                )}
            </div>

            {/* Secciones de la ficha (las que el artículo tenga habilitadas) */}
            {activeSection && (
                <section className="mt-6 sm:mt-8">
                    {sections.length > 1 && (
                        <div role="tablist" className="inline-flex max-w-full gap-1 overflow-x-auto bg-white rounded-2xl shadow-sm border border-gray-100 p-1.5 mb-4">
                            {sections.map((section) => (
                                <button type="button"
                                    key={section.id}
                                    role="tab"
                                    aria-selected={activeSection.id === section.id}
                                    onClick={() => setActiveSectionId(section.id)}
                                    className={`inline-flex shrink-0 items-center gap-2 px-4 sm:px-5 py-2 rounded-xl text-sm sm:text-base font-semibold transition-colors ${
                                        activeSection.id === section.id
                                            ? "bg-yambo-green-600 text-white"
                                            : "text-gray-700 hover:bg-gray-50"
                                    }`}
                                >
                                    <FontAwesomeIcon
                                        icon={section.type === "sizeGuide" ? faRulerCombined : section.type === "custom" ? faCircleInfo : faFileLines}
                                        className="w-4 h-4"
                                    />
                                    {section.title}
                                </button>
                            ))}
                        </div>
                    )}
                    <div role="tabpanel" className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
                        <h2 className="text-xl sm:text-2xl font-extrabold font-display text-yambo-black mb-4">
                            {activeSection.title}
                        </h2>
                        <SectionBody section={activeSection} />
                        {activeSection.type === "description" && content.features.length > 0 && (
                            <div className="mt-6">
                                <h3 className="text-lg font-bold font-display text-yambo-black mb-3">{t("merch.features")}</h3>
                                <ul className="space-y-1.5">
                                    {content.features.map((feature, idx) => (
                                        <li key={idx} className="flex items-center gap-2.5 text-gray-700">
                                            <FontAwesomeIcon icon={faCheck} className="w-4 h-4 text-yambo-green-600" />
                                            {feature.label}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                </section>
            )}

            {/* Image Modal */}
            {selectedImageIndex !== null && product?.images && (
                <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-75" onClick={closeImageModal} role="presentation">
                    <div className="relative max-w-4xl max-h-full p-4">
                        <button type="button"
                            onClick={closeImageModal}
                            className="absolute top-6 right-6 z-10 bg-black/50 text-white rounded-full w-10 h-10 flex items-center justify-center hover:bg-opacity-75 transition-all"
                            aria-label={t("merch.closeImage")}
                        >
                            ✕
                        </button>
                        <img
                            src={product.images[selectedImageIndex]}
                            alt={`${product.name} ${selectedImageIndex + 1}`}
                            className="max-w-full max-h-[80vh] object-contain rounded-2xl"
                            onClick={(e) => e.stopPropagation()}
                        />
                        {product.images.length > 1 && (
                            <>
                                <button type="button"
                                    onClick={(e) => { e.stopPropagation(); prevImage(); }}
                                    className="absolute left-6 top-1/2 transform -translate-y-1/2 bg-black/50 text-white rounded-full w-12 h-12 flex items-center justify-center hover:bg-opacity-75 transition-all text-xl"
                                    aria-label={t("merch.prevImage")}
                                >‹</button>
                                <button type="button"
                                    onClick={(e) => { e.stopPropagation(); nextImage(); }}
                                    className="absolute right-6 top-1/2 transform -translate-y-1/2 bg-black/50 text-white rounded-full w-12 h-12 flex items-center justify-center hover:bg-opacity-75 transition-all text-xl"
                                    aria-label={t("merch.nextImage")}
                                >›</button>
                            </>
                        )}
                        <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 bg-black/50 text-white px-3 py-1 rounded-full text-sm">
                            {t("merch.imageCounter", { current: selectedImageIndex + 1, total: product.images.length })}
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}
