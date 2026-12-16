/**
 * `scan` — inspect an existing CSV against declared column types and flag any cell
 * value outside the catalog's reserved or designated test ranges as candidate PII.
 *
 * Findings indicate values that are not provably test-safe under the configured
 * catalog constraints, rather than positive proof of real personal data.
 */
import { getEntry, isReserved } from "./catalog.js";
import { parseCsv } from "./csv.js";
/** Header matching is case-insensitive after stripping a leading BOM and surrounding whitespace. */
const normalizeHeader = (name) => name.replace(/^\uFEFF/, "").trim().toLowerCase();
export function scan(opts) {
    const findings = [];
    const perField = {};
    for (const col of opts.columns)
        perField[col.name] = 0;
    let parsed;
    try {
        parsed = parseCsv(opts.csv);
    }
    catch (error) {
        return {
            ok: false,
            findings,
            perField,
            scannedRows: 0,
            parseErrors: [error instanceof Error ? error.message : "malformed CSV"],
            missingColumns: [],
            duplicateColumns: [],
            malformedRows: [],
        };
    }
    const { columns: dataColumns, rows } = parsed;
    // A named column that silently doesn't get scanned is a false clean, so unmatched
    // names are reported: zero header matches -> missing, two or more -> ambiguous.
    const indicesByHeader = new Map();
    dataColumns.forEach((name, i) => {
        const key = normalizeHeader(name);
        const list = indicesByHeader.get(key);
        if (list)
            list.push(i);
        else
            indicesByHeader.set(key, [i]);
    });
    const missingColumns = [];
    const duplicateColumns = [];
    const malformedRows = [];
    const indexByName = new Map();
    for (const col of opts.columns) {
        const matches = indicesByHeader.get(normalizeHeader(col.name)) ?? [];
        if (matches.length === 0)
            missingColumns.push(col.name);
        else if (matches.length > 1)
            duplicateColumns.push(col.name);
        else
            indexByName.set(col.name, matches[0]);
    }
    rows.forEach((row, r) => {
        if (row.length !== dataColumns.length)
            malformedRows.push(r);
        for (const col of opts.columns) {
            const idx = indexByName.get(col.name);
            if (idx === undefined)
                continue;
            const value = row[idx];
            if (value === undefined || value === "")
                continue;
            const entry = getEntry(col.type);
            if (!isReserved(entry, value)) {
                findings.push({
                    field: col.name,
                    type: col.type,
                    row: r,
                    value,
                    reason: `not in reserved range for ${col.type}`,
                });
                perField[col.name] = (perField[col.name] ?? 0) + 1;
            }
        }
    });
    return {
        ok: findings.length === 0 &&
            missingColumns.length === 0 &&
            duplicateColumns.length === 0 &&
            malformedRows.length === 0,
        findings,
        perField,
        scannedRows: rows.length,
        parseErrors: [],
        missingColumns,
        duplicateColumns,
        malformedRows,
    };
}
