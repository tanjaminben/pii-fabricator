import { expect, it } from 'vitest';
import {
    checkContactDataset,
    contactCsv,
    generateContacts,
    NAME_VARIATIONS,
} from './contacts.js';
import {
    CONTACT_RULES_VERSION,
    contactFieldsFromPreset,
    loadContactSetup,
    saveContactSetup,
} from './contact-config.js';
import { parseCsv } from './csv.js';

it('keeps 10,000 emails unique, readable and deterministic in every scenario', () => {
    for (const scenario of ['everyday', 'name-variations', 'missing-phone'] as const) {
        for (const seed of [0, 42, 0xffffffff]) {
            const settings = {
                fields: contactFieldsFromPreset('us-contacts'),
                rows: 10000,
                seed,
                scenario,
            };
            const sample = generateContacts(settings);
            const emails = sample.rows.map(row => row[2]!);

            expect(new Set(emails).size).toBe(10000);
            expect(emails.every(email => /^[a-z0-9.]+\.\d+@example\.(com|net|org)$/.test(email))).toBe(true);
            expect(emails.every(email => email.split('@')[0]!.length <= 64)).toBe(true);
            expect(generateContacts({ ...settings, rows: 10 }).rows).toEqual(sample.rows.slice(0, 10));

            if (scenario === 'name-variations') {
                const expectedStems = [
                    ['José', 'Muñoz', 'jose.munoz.'],
                    ['Søren', 'Andersen', 'soren.andersen.'],
                    ['Renée', 'Ng', 'renee.ng.'],
                ] as const;
                for (const [first, last, stem] of expectedStems) {
                    const row = sample.rows.find(candidate => candidate[0] === first && candidate[1] === last)!;
                    expect(row[2]!.startsWith(stem)).toBe(true);
                }
            }

            const broken = structuredClone(sample);
            broken.rows[1]![2] = broken.rows[0]![2]!;
            expect(() => checkContactDataset(broken)).toThrow(/unique/);
        }
    }
}, 30000);

it('exports UTF-8 BOM by default without damaging Unicode or comma-containing headers', () => {
    const fields = contactFieldsFromPreset('us-contacts');
    fields[0]!.name = 'First, name';

    const sample = generateContacts({
        fields,
        rows: NAME_VARIATIONS.length,
        seed: 0,
        scenario: 'name-variations',
    });
    const csv = contactCsv(sample);

    expect([...Buffer.from(csv).subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(csv.startsWith('\uFEFF"First, name",')).toBe(true);
    expect(csv).toContain('José');
    expect(csv).toContain('Søren');
    expect(parseCsv(csv)).toEqual({ columns: sample.columns, rows: sample.rows });
    expect(contactCsv(sample, { bom: false })).toBe(csv.slice(1));
    expect(parseCsv(contactCsv(sample, { bom: false }))).toEqual(parseCsv(csv));
});

it('versions the changed output and refuses to silently reinterpret older saved setups', () => {
    const settings = {
        fields: contactFieldsFromPreset('us-contacts'),
        rows: 10,
        seed: 42,
        scenario: 'everyday' as const,
    };
    const setup = JSON.parse(saveContactSetup(settings));

    expect(setup.rulesVersion).toBe(CONTACT_RULES_VERSION);
    expect(loadContactSetup(JSON.stringify(setup))).toEqual(settings);

    setup.rulesVersion = '1.0.0';
    expect(() => loadContactSetup(JSON.stringify(setup))).toThrow(/different generator version/);
});
