/** US contact generation. Independent from catalog integrity run records. */
import { faker } from '@faker-js/faker/locale/en_US';
import { generate } from './generate.js';
import { RFC2606_DOMAINS, getEntry, isReserved } from './catalog.js';
import { toCsv } from './csv.js';
import {
    assertContactSettings,
    CONTACT_PROVIDER_VERSION,
    CONTACT_RULES_VERSION,
    DEFAULT_REFERENCE_DATE,
    KEY_TYPES,
    PLACE_TYPES,
    parentKeyField,
    type ContactField,
    type ContactScenario,
    type ContactSettings,
    type ContactType,
} from './contact-config.js';
import type { FieldType } from './types.js';
import {
    EXTRA_TYPES,
    isExtraValue,
    placeByZip,
    POINT_JITTER_DEGREES,
    refTime,
    rowExtras,
    signupTime,
    STATUS_FOR_STAGE,
    usPlacesLoaded,
} from './extras.js';
import { US_AREA_CODES, US_AREA_CODES_DATE } from './us-area-codes.js';

export * from './contact-config.js';
export { US_AREA_CODES, US_AREA_CODES_DATE } from './us-area-codes.js';
export {
    registerUsPlaces,
    usPlacesLoaded,
    placeByZip,
    LEAD_SOURCES,
    LIFECYCLE_STAGES,
    LEAD_STATUSES,
    ORDER_STATUSES,
    STATUS_FOR_STAGE,
} from './extras.js';

export interface ContactDataset {
    columns: string[];
    rows: string[][];
    settings: ContactSettings;
    seed: number;
    rulesVersion: string;
    providerVersion: string;
    /** Linked child table when settings.related is configured; column 0 holds the parent key. */
    related?: { name: string; columns: string[]; rows: string[][] };
}

// Stable Faker stream numbers ([seed, row, streamId]); streams 20..30 belong to extras.ts.
const CONTACT_STREAMS = {
    name: 1,
    emailDomain: 2,
    phone: 3,
    relatedCount: 40,
} as const;

const areaCodes = new Set<string>(US_AREA_CODES);

function emailName(value: string): string {
    const replacements: Record<string, string> = {
        'ø': 'o',
        'ł': 'l',
        'ß': 'ss',
        'æ': 'ae',
        'œ': 'oe',
        'ð': 'd',
        'þ': 'th',
    };
    return value
        .toLowerCase()
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .replace(/[øłßæœðþ]/g, char => replacements[char]!)
        .replace(/['’]/g, '')
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '');
}

const CONTACT_TYPES = new Set<ContactType>([
    'firstName',
    'lastName',
    'fullName',
    'email',
    'phone',
    'contactId',
    'accountId',
]);

export const NAME_VARIATIONS: ReadonlyArray<readonly [string, string]> = [
    ['Anne-Marie', "O'Neill"],
    ['José', 'Muñoz'],
    ['Renée', 'Ng'],
    ['D’Andre', 'Williams'],
    ['Jean-Luc', 'Martinez-García'],
    ['Zoë', 'Lee'],
    ['María Elena', 'de la Cruz'],
    ['Alexandria-Catherine', 'Montgomery-Worthington'],
    ['Chloë', 'O’Connor'],
    ['Søren', 'Andersen'],
];

/** Derive an independent 32-bit FNV-1a sub-seed per field or linked-table identifier. */
function roleSeed(seed: number, id: string): number {
    let hash = 2166136261 ^ seed;
    for (const char of id) {
        hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    }
    return hash >>> 0;
}

function validName(value: string): boolean {
    return (
        value.length > 0 &&
        value.length <= 256 &&
        !/[\u0000-\u001f\u007f]/.test(value) &&
        !/^[=+@-]/.test(value.trimStart())
    );
}

/** Row-level scenario allowances accepted during post-generation validation. */
export interface RowAllowance {
    blankPhone?: boolean;
    blankEmail?: boolean;
    messy?: boolean;
}

/** Compute which scenario effects apply to a zero-based row index. */
export function rowEffects(
    scenario: ContactSettings['scenario'],
    rowIndex: number,
): { blankPhone: boolean; blankEmail: boolean; repeatOf: number; messy: boolean } {
    return {
        blankPhone: scenario === 'missing-phone' && (rowIndex + 1) % 5 === 0,
        blankEmail: scenario === 'missing-email' && (rowIndex + 1) % 5 === 0,
        repeatOf: scenario === 'repeat-people' && (rowIndex + 1) % 10 === 0 ? rowIndex - 5 : -1,
        messy: scenario === 'messy-typing' && (rowIndex + 1) % 3 === 0,
    };
}

const PHONE_FORMATS = [
    (area: string, line: string) => `${area}-555-${line}`,
    (area: string, line: string) => `${area}.555.${line}`,
    (area: string, line: string) => `${area}555${line}`,
    (area: string, line: string) => `(${area})555-${line}`,
] as const;

function messyEmail(email: string): string {
    const [local, domain] = email.split('@') as [string, string];
    const mixedLocal = local
        .split('.')
        .map(part => part.charAt(0).toUpperCase() + part.slice(1))
        .join('.');
    return `${mixedLocal}@${domain.charAt(0).toUpperCase()}${domain.slice(1)}`;
}

export function isContactValue(
    type: ContactType,
    value: string,
    allow: boolean | RowAllowance = false,
    ref: number = refTime(DEFAULT_REFERENCE_DATE),
): boolean {
    const allowance: RowAllowance = typeof allow === 'boolean' ? { blankPhone: allow } : allow;
    if (typeof value !== 'string') return false;
    if (EXTRA_TYPES.has(type)) return isExtraValue(type, value, ref);
    if (['firstName', 'lastName', 'fullName'].includes(type)) return validName(value);

    if (type === 'email') {
        if (allowance.blankEmail && value === '') return true;
        return allowance.messy
            ? /^[a-z0-9._+-]{1,64}@example\.(com|net|org)$/i.test(value)
            : /^[a-z0-9._+-]{1,64}@example\.(com|net|org)$/.test(value);
    }

    if (type === 'phone') {
        if (allowance.blankPhone && value === '') return true;
        const standardMatch = /^\((\d{3})\) 555-01\d{2}$/.exec(value);
        if (standardMatch) return areaCodes.has(standardMatch[1]!);
        if (!allowance.messy) return false;
        const messyMatch = /^(?:\((\d{3})\)555-01\d{2}|(\d{3})([.-]?)555\3(01\d{2}))$/.exec(value);
        return !!messyMatch && areaCodes.has((messyMatch[1] ?? messyMatch[2])!);
    }

    if (type === 'contactId') return /^CONTACT_[0-9A-F]{8}_\d{6}$/.test(value);
    if (type === 'accountId') return /^TEST_ACCOUNT_ID_\d{6}$/.test(value);
    return isReserved(getEntry(type as FieldType), value);
}

type TableCheckSettings = {
    scenario: ContactScenario;
    nameStyle?: ContactSettings['nameStyle'];
};

/** Validate every cell and cross-column invariant within one generated table. */
function checkTable(
    fields: readonly ContactField[],
    rows: readonly string[][],
    settings: TableCheckSettings,
    ref: number,
): void {
    const uniqueIds = new Map<number, Set<string>>();
    fields.forEach((field, index) => {
        if (field.type === 'contactId' || field.type === 'email' || KEY_TYPES.includes(field.type)) {
            uniqueIds.set(index, new Set());
        }
    });

    const colIndex = (type: ContactType) => fields.findIndex(field => field.type === type);
    const firstCol = colIndex('firstName');
    const lastCol = colIndex('lastName');
    const zipCol = colIndex('zip');
    const cityCol = colIndex('city');
    const stateCol = colIndex('state');
    const latCol = colIndex('latitude');
    const lonCol = colIndex('longitude');
    const signupCol = colIndex('signupDate');
    const stageCol = colIndex('lifecycleStage');
    const statusCol = colIndex('leadStatus');
    const convertedCol = colIndex('converted');
    const conversionDateCol = colIndex('conversionDate');

    const failField = (name: string): never => {
        throw new Error(`The generated ${name} field failed its data checks. Generate it again.`);
    };

    rows.forEach((row, rowIndex) => {
        if (row.length !== fields.length) {
            throw new Error('A generated row is incomplete. Generate it again.');
        }
        const effects = rowEffects(settings.scenario, rowIndex);

        fields.forEach((field, col) => {
            const value = row[col]!;
            const unexpectedPhone = field.type === 'phone' && effects.blankPhone && value !== '';
            const unexpectedEmail = field.type === 'email' && effects.blankEmail && value !== '';
            if (!isContactValue(field.type, value, effects, ref) || unexpectedPhone || unexpectedEmail) {
                failField(field.name);
            }
            if (
                settings.nameStyle === 'marked' &&
                (field.type === 'lastName' || field.type === 'fullName') &&
                !/-test$/i.test(value.trim())
            ) {
                failField(field.name);
            }
            if (field.type === 'fullName' && firstCol >= 0 && lastCol >= 0 && value !== `${row[firstCol]} ${row[lastCol]}`) {
                throw new Error('A generated full name is inconsistent. Generate it again.');
            }
            if (field.type === 'activityDate' && signupCol >= 0 && value < row[signupCol]!) {
                throw new Error('A generated activity date comes before its signup date. Generate it again.');
            }

            const seen = uniqueIds.get(col);
            if (seen && !(field.type === 'email' && (value === '' || settings.scenario === 'repeat-people'))) {
                if (seen.has(value)) {
                    throw new Error(`Generated ${field.type === 'email' ? 'emails' : 'IDs'} must be unique within the sample.`);
                }
                seen.add(value);
            }
        });

        if (zipCol >= 0 && usPlacesLoaded()) {
            const place = placeByZip(row[zipCol]!);
            if (
                !place ||
                (cityCol >= 0 && row[cityCol] !== place.city) ||
                (stateCol >= 0 && row[stateCol] !== place.state)
            ) {
                throw new Error('A generated city, state and ZIP don’t match. Generate it again.');
            }
            const latDrift = latCol >= 0 && Math.abs(Number(row[latCol]) - place.lat) > POINT_JITTER_DEGREES + 0.001;
            const lonDrift = lonCol >= 0 && Math.abs(Number(row[lonCol]) - place.lon) > 0.2;
            if (latDrift || lonDrift) {
                throw new Error('A generated map point is too far from its ZIP. Generate it again.');
            }
        }

        if (stageCol >= 0 && statusCol >= 0 && !STATUS_FOR_STAGE[row[stageCol]!]!.includes(row[statusCol]!)) {
            throw new Error('A generated lead status doesn’t fit its stage. Generate it again.');
        }
        if (stageCol >= 0 && convertedCol >= 0 && (row[convertedCol] === 'Yes') !== (row[stageCol] === 'Customer')) {
            throw new Error('A generated converted value doesn’t fit its stage. Generate it again.');
        }
        if (conversionDateCol >= 0) {
            const convDate = row[conversionDateCol]!;
            const mismatchConverted = convertedCol >= 0 && (convDate !== '') !== (row[convertedCol] === 'Yes');
            const mismatchStage = stageCol >= 0 && (convDate !== '') !== (row[stageCol] === 'Customer');
            const beforeSignup = Boolean(convDate) && signupCol >= 0 && convDate < row[signupCol]!;
            if (mismatchConverted || mismatchStage || beforeSignup) {
                throw new Error('A generated conversion date doesn’t fit its row. Generate it again.');
            }
        }
    });
}

export function checkContactDataset(dataset: ContactDataset): void {
    assertContactSettings(dataset.settings);
    const settings = dataset.settings;
    const { fields, rows, seed } = settings;

    const headerMismatch =
        dataset.columns.length !== fields.length ||
        dataset.columns.some((name, i) => name !== fields[i]!.name);
    if (
        dataset.rulesVersion !== CONTACT_RULES_VERSION ||
        dataset.providerVersion !== CONTACT_PROVIDER_VERSION ||
        dataset.seed !== seed ||
        dataset.rows.length !== rows ||
        headerMismatch
    ) {
        throw new Error('The generated sample does not match your settings. Generate it again.');
    }

    const ref = refTime(settings.referenceDate ?? DEFAULT_REFERENCE_DATE);
    checkTable(fields, dataset.rows, settings, ref);

    if (!settings.related) {
        if (dataset.related) {
            throw new Error('The generated sample does not match your settings. Generate it again.');
        }
        return;
    }

    const relatedSpec = settings.related;
    const relatedTable = dataset.related;
    const keyField = parentKeyField(fields)!;
    const keyIndex = fields.indexOf(keyField);
    const invalidRelatedColumns =
        !relatedTable ||
        relatedTable.name !== relatedSpec.name ||
        relatedTable.columns.length !== relatedSpec.fields.length + 1 ||
        relatedTable.columns[0] !== keyField.name ||
        relatedTable.columns.slice(1).some((name, i) => name !== relatedSpec.fields[i]!.name) ||
        relatedTable.rows.length > rows * relatedSpec.maxPerParent;
    if (invalidRelatedColumns) {
        throw new Error('The generated linked table does not match your settings. Generate it again.');
    }

    const parentsByKey = new Map(dataset.rows.map(row => [row[keyIndex]!, row]));
    const parentSignupCol = fields.findIndex(field => field.type === 'signupDate');
    const childActivityCol = relatedSpec.fields.findIndex(field => field.type === 'activityDate');
    const countsPerParent = new Map<string, number>();

    for (const row of relatedTable.rows) {
        const parent = parentsByKey.get(row[0]!);
        if (!parent) {
            throw new Error('A linked row points to a main row that doesn’t exist. Generate it again.');
        }
        countsPerParent.set(row[0]!, (countsPerParent.get(row[0]!) ?? 0) + 1);
        if (
            parentSignupCol >= 0 &&
            childActivityCol >= 0 &&
            row[childActivityCol + 1]! < parent[parentSignupCol]!
        ) {
            throw new Error('A linked date comes before its main row’s signup date. Generate it again.');
        }
    }
    if ([...countsPerParent.values()].some(count => count > relatedSpec.maxPerParent)) {
        throw new Error('The generated linked table does not match your settings. Generate it again.');
    }

    checkTable(
        relatedSpec.fields,
        relatedTable.rows.map(row => row.slice(1)),
        { scenario: 'everyday', nameStyle: settings.nameStyle },
        ref,
    );
}

/** Build rows for a main or linked table; anchors provide parent signup timestamps for linked rows. */
function buildRows(
    fields: readonly ContactField[],
    count: number,
    seed: number,
    scenario: ContactScenario,
    nameStyle: ContactSettings['nameStyle'],
    ref: number,
    anchors?: readonly number[],
): string[][] {
    // Catalog-backed fields use an independent sub-seed per stable field ID.
    const catalogColumns = new Map<string, string[][]>();
    for (const field of fields) {
        if (!CONTACT_TYPES.has(field.type) && !EXTRA_TYPES.has(field.type)) {
            const generated = generate({
                schema: [{ name: field.id, type: field.type as FieldType }],
                rows: count,
                seed: roleSeed(seed, field.id),
            });
            catalogColumns.set(field.id, generated.rows);
        }
    }

    const wantedExtras = new Set(fields.map(field => field.type).filter(type => EXTRA_TYPES.has(type)));
    const rows: string[][] = [];
    const people: Array<{ firstName: string; lastName: string; email: string; phone: string }> = [];
    const seedHex = seed.toString(16).toUpperCase().padStart(8, '0');

    for (let i = 0; i < count; i++) {
        const effects = rowEffects(scenario, i);

        faker.seed([seed, i, CONTACT_STREAMS.name]);
        const variation =
            scenario === 'name-variations'
                ? NAME_VARIATIONS[(i + (seed % NAME_VARIATIONS.length)) % NAME_VARIATIONS.length]!
                : undefined;
        const firstName = variation?.[0] ?? faker.person.firstName();
        const lastName = (variation?.[1] ?? faker.person.lastName()) + (nameStyle === 'marked' ? '-Test' : '');

        faker.seed([seed, i, CONTACT_STREAMS.emailDomain]);
        const emailStem = [emailName(firstName), emailName(lastName)].filter(Boolean).join('.') || 'contact';
        const domain = RFC2606_DOMAINS[faker.number.int({ min: 0, max: 2 })];
        const email = `${emailStem.slice(0, 57).replace(/\.+$/g, '')}.${i + 1}@${domain}`;

        faker.seed([seed, i, CONTACT_STREAMS.phone]);
        const area = US_AREA_CODES[faker.number.int({ min: 0, max: US_AREA_CODES.length - 1 })]!;
        const line = String(faker.number.int({ min: 100, max: 199 })).padStart(4, '0');

        let person = { firstName, lastName, email, phone: `(${area}) 555-${line}` };
        people.push(person);

        if (effects.repeatOf >= 0) {
            person = people[effects.repeatOf]!;
        }
        if (effects.messy) {
            const formatPhone = PHONE_FORMATS[Math.floor(i / 3) % PHONE_FORMATS.length]!;
            person = {
                firstName: `  ${person.firstName.toLowerCase()}`,
                lastName: `${person.lastName.toUpperCase()} `,
                email: messyEmail(person.email),
                phone: formatPhone(area, line),
            };
        }
        if (effects.blankPhone) {
            person = { ...person, phone: '' };
        }
        if (effects.blankEmail) {
            person = { ...person, email: '' };
        }

        const extras = wantedExtras.size ? rowExtras(seed, i, ref, wantedExtras, anchors?.[i]) : {};
        const rowNumber = String(i + 1).padStart(6, '0');
        const values: Partial<Record<ContactType, string>> = {
            ...extras,
            ...person,
            fullName: `${person.firstName} ${person.lastName}`,
            contactId: `CONTACT_${seedHex}_${rowNumber}`,
            accountId: `TEST_ACCOUNT_ID_${rowNumber}`,
        };
        rows.push(fields.map(field => values[field.type] ?? catalogColumns.get(field.id)![i]![0]!));
    }
    return rows;
}

/** True when any configured main or linked field requires the US place table. */
export function needsUsPlaces(settings: Pick<ContactSettings, 'fields' | 'related'>): boolean {
    return [...settings.fields, ...(settings.related?.fields ?? [])].some(field =>
        PLACE_TYPES.includes(field.type),
    );
}

export function generateContacts(settings: ContactSettings): ContactDataset {
    assertContactSettings(settings);
    const cloned = structuredClone(settings);
    if (needsUsPlaces(cloned) && !usPlacesLoaded()) {
        throw new Error('Place data is still loading. Try again in a moment.');
    }

    const ref = refTime(cloned.referenceDate ?? DEFAULT_REFERENCE_DATE);
    const rows = buildRows(
        cloned.fields,
        cloned.rows,
        cloned.seed,
        cloned.scenario,
        cloned.nameStyle,
        ref,
    );

    let related: ContactDataset['related'];
    if (cloned.related) {
        const relatedSpec = cloned.related;
        const keyField = parentKeyField(cloned.fields)!;
        const keyIndex = cloned.fields.indexOf(keyField);
        const childSeed = roleSeed(cloned.seed, 'related:' + relatedSpec.name);
        const owners: number[] = [];

        for (let i = 0; i < cloned.rows; i++) {
            faker.seed([cloned.seed, i, CONTACT_STREAMS.relatedCount]);
            const childCount = faker.number.int({ min: 0, max: relatedSpec.maxPerParent });
            for (let k = 0; k < childCount; k++) {
                owners.push(i);
            }
        }

        const anchors = owners.map(ownerRow => signupTime(cloned.seed, ownerRow, ref));
        const childRows = buildRows(
            relatedSpec.fields,
            owners.length,
            childSeed,
            'everyday',
            cloned.nameStyle,
            ref,
            anchors,
        );
        related = {
            name: relatedSpec.name,
            columns: [keyField.name, ...relatedSpec.fields.map(field => field.name)],
            rows: childRows.map((row, j) => [rows[owners[j]!]![keyIndex]!, ...row]),
        };
    }

    const dataset: ContactDataset = {
        columns: cloned.fields.map(field => field.name),
        rows,
        settings: cloned,
        seed: cloned.seed,
        rulesVersion: CONTACT_RULES_VERSION,
        providerVersion: CONTACT_PROVIDER_VERSION,
        ...(related ? { related } : {}),
    };
    checkContactDataset(dataset);
    return dataset;
}

/** Re-validate and serialize a generated contact table (or its linked table) to CSV. */
export function contactCsv(
    dataset: ContactDataset,
    options: { bom?: boolean; table?: 'main' | 'related' } = {},
): string {
    checkContactDataset(dataset);
    const target = options.table === 'related' ? dataset.related : dataset;
    if (!target) {
        throw new Error('This sample has no linked table.');
    }
    return (options.bom === false ? '' : '\uFEFF') + toCsv(target.columns, target.rows);
}

/** Serialize rows with latitude and longitude as a GeoJSON FeatureCollection with GeoNames attribution. */
export function contactGeoJson(dataset: ContactDataset): string {
    checkContactDataset(dataset);
    const latCol = dataset.settings.fields.findIndex(field => field.type === 'latitude');
    const lonCol = dataset.settings.fields.findIndex(field => field.type === 'longitude');
    if (latCol < 0 || lonCol < 0) {
        throw new Error('Add Latitude and Longitude fields to export map points.');
    }

    const features = dataset.rows.map(row => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [Number(row[lonCol]), Number(row[latCol])] },
        properties: Object.fromEntries(
            dataset.columns
                .map((column, i) => [column, row[i]])
                .filter((_, i) => i !== latCol && i !== lonCol),
        ),
    }));

    const source = {
        name: 'GeoNames US postal codes',
        url: 'https://www.geonames.org/',
        license: 'CC BY 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
        note: 'Cities, states, ZIP codes and ZIP-area centers from GeoNames, filtered. Points are made up near each center.',
    };
    return JSON.stringify({ type: 'FeatureCollection', source, features }, null, 1) + '\n';
}
