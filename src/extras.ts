/**
 * Places, dates, sales fields and realistic streets for the contact generator.
 * Each field family uses a dedicated Faker stream ([seed, row, streamId]) so adding
 * or removing columns never shifts the values generated for other columns.
 */
import { faker } from '@faker-js/faker/locale/en_US';
import type { ContactType } from './contact-config.js';

export interface Place {
    zip: string;
    city: string;
    state: string;
    lat: number;
    lon: number;
}

let places: Place[] | null = null;
let byZip = new Map<string, Place>();

/** Register the US place table (zip|city|state|lat|lon per line). Browsers load it on demand. */
export function registerUsPlaces(table: string): void {
    const list: Place[] = [];
    for (const line of table.split('\n')) {
        const [zip, city, state, lat, lon] = line.split('|');
        if (!zip || !city || !state) continue;
        list.push({ zip, city, state, lat: Number(lat), lon: Number(lon) });
    }
    if (list.length < 1000) {
        throw new Error('The place table looks incomplete.');
    }
    places = list;
    byZip = new Map(list.map(place => [place.zip, place]));
}

export function usPlacesLoaded(): boolean {
    return places !== null;
}

export function placeByZip(zip: string): Place | undefined {
    return byZip.get(zip);
}

export const US_STATE_CODES: readonly string[] = [
    'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID',
    'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO',
    'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA',
    'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
];

export const DAY_MS = 86400000;
export const SIGNUP_WINDOW_DAYS = 1095;
export const POINT_JITTER_DEGREES = 0.018;

export const refTime = (ref: string): number => Date.parse(ref + 'T00:00:00Z');
export const isoDay = (timeMs: number): string => new Date(timeMs).toISOString().slice(0, 10);

export const STREET_NAMES: readonly string[] = [
    'Main', 'Oak', 'Maple', 'Pine', 'Cedar', 'Elm', 'Washington', 'Lake', 'Hill', 'Park',
    'Walnut', 'Sunset', 'Lincoln', 'Jackson', 'Church', 'River', 'Highland', 'Center', 'Mill', 'Spring',
];
export const STREET_TYPES: readonly string[] = ['St', 'Ave', 'Rd', 'Dr', 'Ln', 'Blvd', 'Ct', 'Way'];
export const LEAD_SOURCES: readonly string[] = ['Website', 'Referral', 'Event', 'Paid search', 'Email', 'Partner'];
export const LIFECYCLE_STAGES: readonly string[] = [
    'Subscriber', 'Lead', 'Marketing qualified', 'Sales qualified', 'Opportunity', 'Customer',
];
const STAGE_WEIGHTS = [25, 30, 18, 12, 7, 8];

export const LEAD_STATUSES: readonly string[] = ['New', 'Working', 'Qualified', 'Unqualified', 'Converted'];

/** Allowed lead statuses for each lifecycle stage. */
export const STATUS_FOR_STAGE: Readonly<Record<string, readonly string[]>> = {
    Subscriber: ['New'],
    Lead: ['New', 'Working', 'Unqualified'],
    'Marketing qualified': ['Working', 'Unqualified'],
    'Sales qualified': ['Qualified'],
    Opportunity: ['Qualified'],
    Customer: ['Converted'],
};

export const ORDER_STATUSES: readonly string[] = [
    'Placed', 'Paid', 'Shipped', 'Delivered', 'Returned', 'Cancelled',
];
const ORDER_WEIGHTS = [8, 10, 15, 55, 7, 5];

export const AMOUNT_MIN = 5;
export const AMOUNT_MAX = 25000;

export const EXTRA_TYPES: ReadonlySet<ContactType> = new Set<ContactType>([
    'city', 'state', 'zip', 'latitude', 'longitude', 'realStreet', 'birthDate',
    'signupDate', 'activityDate', 'leadSource', 'lifecycleStage', 'leadStatus',
    'converted', 'conversionDate', 'amount', 'orderStatus',
]);

// Stable per-field-family Faker stream numbers (1..3 and 40 belong to contacts.ts).
const EXTRA_STREAMS = {
    place: 20,
    pointJitter: 21,
    realStreet: 22,
    birthDate: 23,
    signupDate: 24,
    activityDate: 25,
    lifecycle: 26,
    conversionDate: 27,
    amount: 28,
    orderStatus: 29,
    leadSource: 30,
} as const;

function seedStream(seed: number, row: number, streamId: number): void {
    faker.seed([seed, row, streamId]);
}

const randomInt = (min: number, max: number): number => faker.number.int({ min, max });

function pickWeighted<T>(items: readonly T[], weights: readonly number[]): T {
    let remaining = randomInt(0, weights.reduce((sum, w) => sum + w, 0) - 1);
    for (let i = 0; i < items.length; i++) {
        remaining -= weights[i]!;
        if (remaining < 0) return items[i]!;
    }
    return items.at(-1)!;
}

/** Signup timestamp for a row; anchors activity and conversion dates in main and linked tables. */
export function signupTime(seed: number, row: number, ref: number): number {
    seedStream(seed, row, EXTRA_STREAMS.signupDate);
    return ref - randomInt(0, SIGNUP_WINDOW_DAYS) * DAY_MS;
}

/** Generate requested extra field values for one zero-based row. */
export function rowExtras(
    seed: number,
    row: number,
    ref: number,
    wanted: ReadonlySet<ContactType>,
    anchor?: number,
): Partial<Record<ContactType, string>> {
    const out: Partial<Record<ContactType, string>> = {};
    const has = (...types: ContactType[]) => types.some(type => wanted.has(type));

    if (has('city', 'state', 'zip', 'latitude', 'longitude')) {
        if (!places) {
            throw new Error('Place data is still loading. Try again in a moment.');
        }
        seedStream(seed, row, EXTRA_STREAMS.place);
        const place = places[randomInt(0, places.length - 1)]!;
        out.city = place.city;
        out.state = place.state;
        out.zip = place.zip;

        seedStream(seed, row, EXTRA_STREAMS.pointJitter);
        // Sample uniformly inside a ~2 km circle around the ZIP centroid.
        const radius = POINT_JITTER_DEGREES * Math.sqrt(faker.number.float({ min: 0, max: 1 }));
        const angle = faker.number.float({ min: 0, max: 2 * Math.PI });
        const dLat = radius * Math.cos(angle);
        const dLon = radius * Math.sin(angle) / Math.max(0.2, Math.cos(place.lat * Math.PI / 180));
        out.latitude = (place.lat + dLat).toFixed(4);
        out.longitude = (place.lon + dLon).toFixed(4);
    }

    if (has('realStreet')) {
        seedStream(seed, row, EXTRA_STREAMS.realStreet);
        const number = randomInt(100, 9999);
        const street = STREET_NAMES[randomInt(0, STREET_NAMES.length - 1)];
        const suffix = STREET_TYPES[randomInt(0, STREET_TYPES.length - 1)];
        out.realStreet = `${number} ${street} ${suffix}`;
    }

    const signup = anchor ?? signupTime(seed, row, ref);
    if (has('birthDate')) {
        seedStream(seed, row, EXTRA_STREAMS.birthDate);
        // Ensure the person is already at least 18 on the row's signup or start date.
        const signupOffsetDays = has('signupDate') ? Math.max(0, Math.round((ref - signup) / DAY_MS)) : 0;
        const minAgeDays = Math.ceil(18 * 365.25) + 1 + signupOffsetDays;
        const ageDays = randomInt(minAgeDays, Math.floor(85 * 365.25) - 1);
        out.birthDate = isoDay(ref - ageDays * DAY_MS);
    }

    if (has('signupDate')) {
        out.signupDate = isoDay(signup);
    }
    if (has('activityDate')) {
        seedStream(seed, row, EXTRA_STREAMS.activityDate);
        const offsetDays = randomInt(0, Math.round((ref - signup) / DAY_MS));
        out.activityDate = isoDay(signup + offsetDays * DAY_MS);
    }
    if (has('lifecycleStage', 'leadStatus', 'converted', 'conversionDate')) {
        seedStream(seed, row, EXTRA_STREAMS.lifecycle);
        const stage = pickWeighted(LIFECYCLE_STAGES, STAGE_WEIGHTS);
        const statuses = STATUS_FOR_STAGE[stage]!;
        out.lifecycleStage = stage;
        out.leadStatus = statuses[randomInt(0, statuses.length - 1)]!;
        out.converted = stage === 'Customer' ? 'Yes' : 'No';

        seedStream(seed, row, EXTRA_STREAMS.conversionDate);
        const offsetDays = randomInt(0, Math.round((ref - signup) / DAY_MS));
        out.conversionDate = stage === 'Customer' ? isoDay(signup + offsetDays * DAY_MS) : '';
    }
    if (has('amount')) {
        seedStream(seed, row, EXTRA_STREAMS.amount);
        const unit = faker.number.float({ min: 0, max: 1 });
        const logValue = Math.log(AMOUNT_MIN) + unit * (Math.log(AMOUNT_MAX) - Math.log(AMOUNT_MIN));
        out.amount = Math.min(AMOUNT_MAX, Math.max(AMOUNT_MIN, Math.exp(logValue))).toFixed(2);
    }
    if (has('orderStatus')) {
        seedStream(seed, row, EXTRA_STREAMS.orderStatus);
        out.orderStatus = pickWeighted(ORDER_STATUSES, ORDER_WEIGHTS);
    }
    if (has('leadSource')) {
        seedStream(seed, row, EXTRA_STREAMS.leadSource);
        out.leadSource = LEAD_SOURCES[randomInt(0, LEAD_SOURCES.length - 1)]!;
    }
    return out;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const parseIsoDay = (value: string): number => {
    if (!ISO_DATE.test(value)) return NaN;
    const parsed = Date.parse(value + 'T00:00:00Z');
    return isoDay(parsed) === value ? parsed : NaN;
};

/** Format and range check for a single extra field value; cross-column checks run in contacts.ts. */
export function isExtraValue(type: ContactType, value: string, ref: number): boolean {
    switch (type) {
        case 'city':
            return value.length > 0 && value.length <= 64 && !/^[=+@-]/.test(value);
        case 'state':
            return US_STATE_CODES.includes(value);
        case 'zip':
            return /^\d{5}$/.test(value) && (!places || byZip.has(value));
        case 'latitude':
            return /^-?\d{1,2}\.\d{4}$/.test(value) && Number(value) > 17 && Number(value) < 72;
        case 'longitude':
            return /^-\d{2,3}\.\d{4}$/.test(value) && Number(value) > -180 && Number(value) < -64;
        case 'realStreet':
            return new RegExp(`^[1-9]\\d{2,3} (${STREET_NAMES.join('|')}) (${STREET_TYPES.join('|')})$`).test(value);
        case 'birthDate': {
            const time = parseIsoDay(value);
            const ageYears = (ref - time) / DAY_MS / 365.25;
            return ageYears > 18 && ageYears < 85;
        }
        case 'signupDate':
        case 'activityDate': {
            const time = parseIsoDay(value);
            return time <= ref && time >= ref - SIGNUP_WINDOW_DAYS * DAY_MS;
        }
        case 'conversionDate': {
            if (value === '') return true;
            const time = parseIsoDay(value);
            return time <= ref && time >= ref - SIGNUP_WINDOW_DAYS * DAY_MS;
        }
        case 'leadSource':
            return LEAD_SOURCES.includes(value);
        case 'lifecycleStage':
            return LIFECYCLE_STAGES.includes(value);
        case 'leadStatus':
            return LEAD_STATUSES.includes(value);
        case 'converted':
            return value === 'Yes' || value === 'No';
        case 'amount':
            return /^\d{1,5}\.\d{2}$/.test(value) && Number(value) >= AMOUNT_MIN && Number(value) <= AMOUNT_MAX;
        case 'orderStatus':
            return ORDER_STATUSES.includes(value);
        default:
            return false;
    }
}
