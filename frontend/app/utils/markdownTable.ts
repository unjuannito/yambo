/**
 * Gira una tabla markdown (filas <-> columnas). Útil para tablas anchas en móvil:
 * una tabla con 13 columnas pasa a 13 filas de 3 columnas.
 * Si el texto no contiene una tabla, lo devuelve igual.
 */
export function transposeMarkdownTable(markdown: string): string {
    const lines = markdown.split("\n");
    const isRow = (l: string) => l.trim().startsWith("|") && l.trim().endsWith("|");
    const isSeparator = (l: string) =>
        l.trim().slice(1, -1).split("|").every((c) => /^\s*:?-+:?\s*$/.test(c));
    const start = lines.findIndex(isRow);
    if (start === -1) return markdown;
    let end = start;
    while (end < lines.length && isRow(lines[end])) end++;

    const rows = lines
        .slice(start, end)
        .filter((l) => !isSeparator(l))
        .map((l) => l.trim().slice(1, -1).split("|").map((c) => c.trim()));
    const width = Math.max(...rows.map((r) => r.length));
    if (rows.length < 2 || width < 2) return markdown;

    const grid = rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ""));
    const turned = Array.from({ length: width }, (_, c) => grid.map((r) => r[c]));
    const [header, ...body] = turned;
    const fmt = (cells: string[]) => `| ${cells.join(" | ")} |`;
    const table = [fmt(header), fmt(header.map(() => "---")), ...body.map(fmt)];
    return [...lines.slice(0, start), ...table, ...lines.slice(end)].join("\n");
}
