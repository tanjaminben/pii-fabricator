import { describe, expect, it } from 'vitest';
import { generateContacts, contactCsv, contactGeoJson, checkContactDataset, placeByZip, STATUS_FOR_STAGE } from './contacts.js';
import { assertContactSettings, contactFieldsFromPreset, presetRelated, fieldLevel, CONTACT_FIELDS, type ContactField, type ContactSettings } from './contact-config.js';
import { registerUsPlaces } from './extras.js';
import { US_PLACES, US_PLACES_SOURCE } from './us-places.js';
import { parseCsv } from './csv.js';
registerUsPlaces(US_PLACES);

const f = (name: string, type: ContactField['type']): ContactField => ({ id: name, name, type });
const preset = (id: string, rows = 40, seed = 11, extra: Omit<Partial<ContactSettings>, 'related'> = {}): ContactSettings => {
    const related = presetRelated(id);
    return { fields: contactFieldsFromPreset(id), rows, seed, scenario: 'everyday', ...(related ? { related } : {}), ...extra } as ContactSettings;
};
const col = (d: { columns: string[] }, n: string) => d.columns.indexOf(n);

describe('place table', () => {
    it('ships a filtered GeoNames table with attribution', () => {
        expect(US_PLACES_SOURCE.license).toBe('CC BY 4.0');
        expect(US_PLACES_SOURCE.rows).toBeGreaterThan(30000);
        expect(placeByZip('94107')?.state).toBe('CA');
    });
    it('leaves out single-organization and PO-box ZIPs', () => {
        for (const zip of ['00501', '12345', '20500', '20505', '20515', '72716']) expect(placeByZip(zip)).toBeUndefined();
    });
    it('keeps map points within 2 km of the ZIP center', () => {
        const d = generateContacts({ fields: [f('zip', 'zip'), f('lat', 'latitude'), f('lon', 'longitude')], rows: 3000, seed: 2026, scenario: 'everyday' });
        let worst = 0;
        for (const r of d.rows) {
            const p = placeByZip(r[0]!)!;
            const dy = (Number(r[1]) - p.lat) * 111.32, dx = (Number(r[2]) - p.lon) * 111.32 * Math.max(0.2, Math.cos(p.lat * Math.PI / 180));
            worst = Math.max(worst, Math.hypot(dx, dy));
        }
        expect(worst).toBeLessThan(2.05);
    });
});

describe('places and map points', () => {
    it('keeps city, state and ZIP together and points near the ZIP', () => {
        const d = generateContacts(preset('map-points', 200));
        for (const row of d.rows) {
            const p = placeByZip(row[col(d, 'zip')]!)!;
            expect(row[col(d, 'city')]).toBe(p.city);
            expect(row[col(d, 'state')]).toBe(p.state);
            expect(Math.abs(Number(row[col(d, 'latitude')]) - p.lat)).toBeLessThan(0.02);
        }
    });
    it('rejects a mismatched city and ZIP', () => {
        const d = generateContacts(preset('map-points', 5));
        d.rows[0]![col(d, 'city')] = d.rows[0]![col(d, 'city')] === 'Holtsville' ? 'Springfield' : 'Holtsville';
        expect(() => checkContactDataset(d)).toThrow(/don’t match/);
    });
    it('exports GeoJSON points with the other columns as properties', () => {
        const d = generateContacts(preset('map-points', 10));
        const g = JSON.parse(contactGeoJson(d));
        expect(g.type).toBe('FeatureCollection');
        expect(g.features).toHaveLength(10);
        expect(g.features[0].geometry.coordinates[0]).toBeLessThan(0);
        expect(g.features[0].properties.zip).toMatch(/^\d{5}$/);
        expect(g.features[0].properties.latitude).toBeUndefined();
    });
    it('asks for latitude and longitude before exporting GeoJSON', () => {
        expect(() => contactGeoJson(generateContacts(preset('us-contacts', 3)))).toThrow(/Latitude and Longitude/);
    });
    it('is a real place, not reserved, and says so', () => {
        for (const t of ['city', 'state', 'zip', 'latitude', 'longitude'] as const) {
            const info = CONTACT_FIELDS.find(x => x.type === t)!;
            expect(info.level).toBe('real-place');
            expect(info.caveat).toMatch(/narrow|real home/);
            expect(info.sources[0]!.url).toBe('https://www.geonames.org/');
        }
    });
});

describe('dates and sales fields', () => {
    it('keeps dates in order and stages consistent', () => {
        const d = generateContacts(preset('sales-leads', 300));
        const ref = '2026-12-01';
        for (const row of d.rows) {
            const created = row[col(d, 'created_date')]!, conv = row[col(d, 'conversion_date')]!, stage = row[col(d, 'lifecycle_stage')]!;
            expect(created <= ref).toBe(true);
            expect(STATUS_FOR_STAGE[stage]).toContain(row[col(d, 'lead_status')]);
            expect(row[col(d, 'converted')]).toBe(stage === 'Customer' ? 'Yes' : 'No');
            if (stage === 'Customer') expect(conv >= created && conv <= ref).toBe(true);
            else expect(conv).toBe('');
        }
        expect(new Set(d.rows.map(r => r[col(d, 'lifecycle_stage')])).size).toBeGreaterThan(4);
    });
    it('counts dates back from the reference date', () => {
        const d = generateContacts(preset('employee-records', 50, 3, { referenceDate: '2020-06-30' }));
        for (const row of d.rows) {
            expect(row[col(d, 'start_date')]! <= '2020-06-30').toBe(true);
            const age = (Date.parse('2020-06-30') - Date.parse(row[col(d, 'date_of_birth')]!)) / 31557600000;
            expect(age).toBeGreaterThan(18);
            expect(age).toBeLessThan(85);
            const ageAtStart = (Date.parse(row[col(d, 'start_date')]!) - Date.parse(row[col(d, 'date_of_birth')]!)) / 31557600000;
            expect(ageAtStart).toBeGreaterThanOrEqual(18);
        }
    });
    it('makes every employee at least 18 on the start date, across many rows', () => {
        const d = generateContacts(preset('employee-records', 10000, 7));
        for (const row of d.rows) {
            const ageAtStart = (Date.parse(row[col(d, 'start_date')]!) - Date.parse(row[col(d, 'date_of_birth')]!)) / 31557600000;
            expect(ageAtStart).toBeGreaterThanOrEqual(18);
        }
    });
    it('rejects a bad reference date', () => {
        expect(() => assertContactSettings({ ...preset('us-contacts'), referenceDate: '2026-02-30' })).toThrow(/reference date/);
    });
    it('does not change other fields when a field is added', () => {
        const a = generateContacts({ fields: [f('email', 'email'), f('signup', 'signupDate')], rows: 20, seed: 5, scenario: 'everyday' });
        const b = generateContacts({ fields: [f('email', 'email'), f('amount', 'amount'), f('signup', 'signupDate')], rows: 20, seed: 5, scenario: 'everyday' });
        expect(b.rows.map(r => [r[0], r[2]])).toEqual(a.rows);
    });
    it('uses only common street names for realistic streets', () => {
        const d = generateContacts({ fields: [f('street', 'realStreet')], rows: 50, seed: 1, scenario: 'everyday' });
        for (const [v] of d.rows) expect(v).toMatch(/^[1-9]\d{2,3} \w+ (St|Ave|Rd|Dr|Ln|Blvd|Ct|Way)$/);
    });
});

describe('fake-name option', () => {
    it('marks every last name and full name with -Test', () => {
        const d = generateContacts({ fields: [f('first', 'firstName'), f('last', 'lastName'), f('full', 'fullName'), f('email', 'email')], rows: 100, seed: 9, scenario: 'everyday', nameStyle: 'marked' });
        for (const row of d.rows) {
            expect(row[1]).toMatch(/-Test$/);
            expect(row[2]).toBe(`${row[0]} ${row[1]}`);
            expect(row[3]).toMatch(/\.test\.\d+@example\./);
        }
    });
    it('still marks names in the messy and tricky-name scenarios', () => {
        for (const scenario of ['messy-typing', 'name-variations', 'repeat-people'] as const) {
            const d = generateContacts({ fields: [f('first', 'firstName'), f('last', 'lastName'), f('email', 'email'), f('phone', 'phone')], rows: 30, seed: 2, scenario, nameStyle: 'marked' });
            for (const row of d.rows) expect(row[1]!.trim()).toMatch(/-test$/i);
        }
    });
    it('rejects an unmarked name when the option is on', () => {
        const d = generateContacts({ fields: [f('last', 'lastName')], rows: 3, seed: 1, scenario: 'everyday', nameStyle: 'marked' });
        d.rows[0]![0] = 'Ramos';
        expect(() => contactCsv(d)).toThrow();
    });
    it('moves names from realistic to fake on sight', () => {
        expect(fieldLevel('lastName')).toBe('realistic');
        expect(fieldLevel('lastName', { nameStyle: 'marked' })).toBe('obviously-fake');
        expect(fieldLevel('email', { nameStyle: 'marked' })).toBe('standard-reserved');
    });
    it('keeps a first name realistic when no last or full name carries the mark', () => {
        expect(fieldLevel('firstName', { nameStyle: 'marked', fields: [f('first', 'firstName'), f('phone', 'phone')] })).toBe('realistic');
        expect(fieldLevel('firstName', { nameStyle: 'marked', fields: [f('first', 'firstName'), f('last', 'lastName')] })).toBe('obviously-fake');
    });
    it('leaves realistic names unchanged by default', () => {
        const a = generateContacts({ fields: [f('last', 'lastName')], rows: 20, seed: 4, scenario: 'everyday' });
        const b = generateContacts({ fields: [f('last', 'lastName')], rows: 20, seed: 4, scenario: 'everyday', nameStyle: 'marked' });
        expect(b.rows.map(r => r[0])).toEqual(a.rows.map(r => r[0] + '-Test'));
    });
});

describe('linked tables', () => {
    it('points every order at a real customer, after the customer signed up', () => {
        const d = generateContacts(preset('online-orders', 100));
        const t = d.related!;
        expect(t.columns[0]).toBe('customer_id');
        const signup = new Map(d.rows.map(r => [r[0], r[col(d, 'signup_date')]]));
        const counts = new Map<string, number>();
        for (const row of t.rows) {
            expect(signup.has(row[0])).toBe(true);
            expect(row[col(t, 'order_date')]! >= signup.get(row[0])!).toBe(true);
            counts.set(row[0]!, (counts.get(row[0]!) ?? 0) + 1);
        }
        expect(Math.max(...counts.values())).toBeLessThanOrEqual(4);
        expect(t.rows.length).toBeGreaterThan(100);
        expect(new Set(t.rows.map(r => r[1])).size).toBe(t.rows.length);
    });
    it('is reproducible from the seed', () => {
        expect(generateContacts(preset('sales-leads', 30, 77))).toEqual(generateContacts(preset('sales-leads', 30, 77)));
    });
    it('exports the linked table as its own CSV', () => {
        const d = generateContacts(preset('online-orders', 10));
        const parsed = parseCsv(contactCsv(d, { table: 'related', bom: false }));
        expect(parsed.columns).toEqual(d.related!.columns);
        expect(() => contactCsv(generateContacts(preset('us-contacts', 3)), { table: 'related' })).toThrow(/no linked table/);
    });
    it('rejects a linked row with an unknown key', () => {
        const d = generateContacts(preset('online-orders', 10));
        d.related!.rows[0]![0] = 'TEST_CUSTOMER_ID_999999';
        expect(() => checkContactDataset(d)).toThrow(/doesn’t exist/);
    });
    it('needs an ID field in the main table', () => {
        expect(() => assertContactSettings({ fields: [f('email', 'email')], rows: 5, seed: 1, scenario: 'everyday', related: { name: 'orders', maxPerParent: 2, fields: [f('order_id', 'opaqueId')] } })).toThrow(/Add an ID field/);
    });
    it('counts linked rows toward the 100,000-value limit', () => {
        expect(() => assertContactSettings(preset('online-orders', 10000))).toThrow(/linked rows/);
    });
});

describe('GeoJSON attribution and column-name character guards', () => {
    it('credits GeoNames inside the GeoJSON download', () => {
        const d = generateContacts({ fields: [f('zip', 'zip'), f('lat', 'latitude'), f('lon', 'longitude')], rows: 3, seed: 1, scenario: 'everyday' });
        const geo = JSON.parse(contactGeoJson(d));
        expect(geo.source.license).toBe('CC BY 4.0');
        expect(geo.source.url).toBe('https://www.geonames.org/');
    });
    it('refuses invisible and direction-changing characters in column names', () => {
        for (const name of ['ssn\u202e', 'e\u200bmail', '\ufeffname']) {
            expect(() => assertContactSettings({ fields: [f(name, 'email')], rows: 1, seed: 1, scenario: 'everyday' })).toThrow();
        }
    });
});
