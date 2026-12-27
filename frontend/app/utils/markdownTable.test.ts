import { describe, expect, it } from "vitest";
import { transposeMarkdownTable } from "./markdownTable";

describe("transposeMarkdownTable", () => {
    const table = [
        "| Medida | 3/4 | 5/6 | XS |",
        "| ------ | --- | :-- | -- |",
        "| Ancho  | 36  | 39  | 51 |",
        "| Alto   | 44  | 48  | 64 |",
    ].join("\n");

    it("gira filas y columnas y reconstruye cabecera y separador", () => {
        expect(transposeMarkdownTable(table)).toBe([
            "| Medida | Ancho | Alto |",
            "| --- | --- | --- |",
            "| 3/4 | 36 | 44 |",
            "| 5/6 | 39 | 48 |",
            "| XS | 51 | 64 |",
        ].join("\n"));
    });

    it("reconoce separadores con alineación corta (:-, :--, --)", () => {
        const t = "| M | a | b |\n| - | :- | -: |\n| x | 1 | 2 |";
        expect(transposeMarkdownTable(t)).toBe("| M | x |\n| --- | --- |\n| a | 1 |\n| b | 2 |");
    });

    it("respeta el texto alrededor de la tabla", () => {
        const out = transposeMarkdownTable(`Antes\n\n${table}\n\nDespués`);
        expect(out.startsWith("Antes\n\n| Medida | Ancho | Alto |")).toBe(true);
        expect(out.endsWith("| XS | 51 | 64 |\n\nDespués")).toBe(true);
    });

    it("devuelve el texto igual si no hay tabla", () => {
        expect(transposeMarkdownTable("Solo texto")).toBe("Solo texto");
    });
});
