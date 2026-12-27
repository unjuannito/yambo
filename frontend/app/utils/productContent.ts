import {
    faCheck, faUsers, faShirt, faLayerGroup, faArrowsLeftRightToLine, faShieldHalved, faLeaf, faDroplet,
    faStar, faHeart, faSun, faSnowflake, faRulerCombined, faTag, faPalette, faScissors,
    type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";
import type { Product, ProductContent, ProductSection, ProductSectionType } from "~/services/productService";

/** Iconos disponibles para las características (la clave es la que se guarda en la BD). */
export const FEATURE_ICONS: Record<string, { icon: IconDefinition; label: string }> = {
    check: { icon: faCheck, label: "Check" },
    users: { icon: faUsers, label: "Personas" },
    shirt: { icon: faShirt, label: "Prenda" },
    layers: { icon: faLayerGroup, label: "Capas" },
    stretch: { icon: faArrowsLeftRightToLine, label: "Elástico" },
    shield: { icon: faShieldHalved, label: "Resistente" },
    leaf: { icon: faLeaf, label: "Hoja" },
    droplet: { icon: faDroplet, label: "Gota" },
    star: { icon: faStar, label: "Estrella" },
    heart: { icon: faHeart, label: "Corazón" },
    sun: { icon: faSun, label: "Sol" },
    snowflake: { icon: faSnowflake, label: "Frío" },
    ruler: { icon: faRulerCombined, label: "Regla" },
    tag: { icon: faTag, label: "Etiqueta" },
    palette: { icon: faPalette, label: "Color" },
    scissors: { icon: faScissors, label: "Corte" },
};

export const MAX_FEATURES = 8;
export const MAX_SECTIONS = 8;

export const DEFAULT_SECTION_TITLES: Record<ProductSectionType, string> = {
    description: "Descripción",
    sizeGuide: "Guía de tallas",
    custom: "Nueva sección",
};

/** Plantilla de tabla de tallas: cada artículo la adapta a sus propias tallas y medidas. */
export const SIZE_TABLE_TEMPLATE = [
    "| Medida | S | M | L |",
    "| --- | --- | --- | --- |",
    "| Ancho (cm) |  |  |  |",
    "| Alto (cm) |  |  |  |",
].join("\n");

export function emptyContent(): ProductContent {
    return { version: 1, features: [], sections: [] };
}

let sectionCounter = 0;
export function newSection(type: ProductSectionType, markdown = ""): ProductSection {
    sectionCounter += 1;
    return {
        id: `${type.toLowerCase()}-${Date.now().toString(36)}${sectionCounter}`,
        type,
        title: DEFAULT_SECTION_TITLES[type],
        enabled: true,
        markdown,
    };
}

/** Separa un texto antiguo en descripción y «Guía de tallas» (a partir de ese encabezado). */
export function splitDescription(markdown?: string | null): { descriptionMarkdown: string; sizeGuideMarkdown: string } {
    const text = (markdown ?? "").trim();
    const match = /^#{1,3}\s*gu[ií]a de tallas\s*$/im.exec(text);
    if (!match) return { descriptionMarkdown: text, sizeGuideMarkdown: "" };
    return {
        descriptionMarkdown: text.slice(0, match.index).trim(),
        sizeGuideMarkdown: text.slice(match.index + match[0].length).trim(),
    };
}

/** Primer párrafo de texto plano, para el resumen junto al precio. */
export function firstParagraph(markdown: string): string {
    const block = markdown.split(/\n\s*\n/).find((b) => b.trim() && !/^(#|!\[|\||[-*] )/.test(b.trim()));
    return block ? block.replace(/[*_`]/g, "").trim() : "";
}

/**
 * Contenido de un artículo. Si todavía no tiene `content` (datos anteriores a la migración),
 * se deduce del texto antiguo para que la ficha y el editor funcionen igual.
 */
export function resolveContent(product: Pick<Product, "content" | "description"> | null | undefined): ProductContent {
    const content = product?.content;
    if (content && (content.sections?.length || content.features?.length)) {
        return { version: content.version ?? 1, features: content.features ?? [], sections: content.sections ?? [] };
    }
    const { descriptionMarkdown, sizeGuideMarkdown } = splitDescription(product?.description);
    const sections: ProductSection[] = [];
    if (descriptionMarkdown) sections.push({ ...newSection("description", descriptionMarkdown), id: "descripcion" });
    if (sizeGuideMarkdown) sections.push({ ...newSection("sizeGuide", sizeGuideMarkdown), id: "guia-de-tallas" });
    return { version: 1, features: [], sections };
}

/** Secciones que se muestran en la ficha, en su orden y solo si tienen texto. */
export function visibleSections(content: ProductContent): ProductSection[] {
    return content.sections.filter((s) => s.enabled && s.markdown.trim().length > 0);
}
