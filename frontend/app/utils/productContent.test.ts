import { describe, expect, it } from "vitest";
import { firstParagraph, resolveContent, splitDescription, visibleSections, newSection } from "./productContent";

describe("splitDescription", () => {
    it("separa la guía de tallas por su encabezado", () => {
        const out = splitDescription("Texto\n\n## Guía de Tallas\n\n| a |\n| - |");
        expect(out.descriptionMarkdown).toBe("Texto");
        expect(out.sizeGuideMarkdown).toBe("| a |\n| - |");
    });
    it("sin encabezado, todo es descripción", () => {
        expect(splitDescription("Solo texto")).toEqual({ descriptionMarkdown: "Solo texto", sizeGuideMarkdown: "" });
    });
});

describe("firstParagraph", () => {
    it("salta imágenes, tablas y listas", () => {
        expect(firstParagraph("![](x.png)\n\n| a |\n\n- item\n\n**Hola** mundo")).toBe("Hola mundo");
    });
});

describe("resolveContent", () => {
    it("usa el contenido del artículo si existe", () => {
        const content = { version: 1, features: [{ icon: "users", label: "Unisex" }], sections: [newSection("description", "x")] };
        expect(resolveContent({ content, description: "ignorado" })).toEqual(content);
    });
    it("deduce el contenido del texto antiguo si no hay content", () => {
        const out = resolveContent({ description: "Texto\n\n## Guía de tallas\n\n| a |" });
        expect(out.sections.map((s) => s.type)).toEqual(["description", "sizeGuide"]);
        expect(out.sections[1].markdown).toBe("| a |");
    });
    it("sin nada, contenido vacío", () => {
        expect(resolveContent(undefined)).toEqual({ version: 1, features: [], sections: [] });
    });
});

describe("visibleSections", () => {
    it("omite deshabilitadas y vacías, conservando el orden", () => {
        const a = { ...newSection("description", "uno") };
        const b = { ...newSection("sizeGuide", "dos"), enabled: false };
        const c = { ...newSection("custom", "   ") };
        const d = { ...newSection("custom", "cuatro"), title: "Extra" };
        expect(visibleSections({ version: 1, features: [], sections: [a, b, c, d] }).map((s) => s.title)).toEqual(["Descripción", "Extra"]);
    });
});
