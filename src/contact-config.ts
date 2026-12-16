/** Settings and honest field descriptions for the US contact generator. No Faker import. */
import { isSafeColumnName } from './generate.js';
import { CARD_TEST_SOURCES } from './catalog.js';
import type { FieldType } from './types.js';
export { isSafeColumnName };
export const CONTACT_RULES_VERSION = '1.4.0';
/** Setups saved by these earlier rule versions still load. Since 1.4.0 their places, map points and
 *  (with a signup date) birth dates come out different for the same seed; other fields repeat. */
export const COMPATIBLE_CONTACT_RULES_VERSIONS: readonly string[] = ['1.1.0', '1.2.0', '1.3.0', '1.4.0'];
export const CONTACT_PROVIDER_VERSION = '10.6.0';
export const MAX_CONTACT_ROWS = 10000;
export const MAX_CONTACT_FIELDS = 256;
export const MAX_CONTACT_CELLS = 100000;
export const MAX_CONTACT_SEED = 0xffffffff;
/** Keep wide samples within the same practical output budget as narrow samples. */
export function contactRowLimit(fieldCount: number, related?: { maxPerParent: number; fieldCount: number }): number {
    const perRow = Math.max(1, fieldCount) + (related ? related.maxPerParent * (related.fieldCount + 1) : 0);
    return Math.min(MAX_CONTACT_ROWS, Math.floor(MAX_CONTACT_CELLS / perRow));
}
export const DEFAULT_REFERENCE_DATE = '2026-12-01';
export const MAX_RELATED_PER_PARENT = 10;
export const MAX_RELATED_FIELDS = 64;
export type ContactType = Exclude<FieldType, 'ukPhone'> | 'contactId' | 'accountId'
    | 'city' | 'state' | 'zip' | 'latitude' | 'longitude' | 'realStreet' | 'birthDate'
    | 'signupDate' | 'activityDate' | 'leadSource' | 'lifecycleStage' | 'leadStatus' | 'converted' | 'conversionDate' | 'amount' | 'orderStatus';
/** Field types that can serve as the key a linked table points back to. */
export const KEY_TYPES: readonly ContactType[] = ['contactId', 'accountId', 'opaqueId'];
/** Field types that read from the US place table (loaded separately because it is large). */
export const PLACE_TYPES: readonly ContactType[] = ['city', 'state', 'zip', 'latitude', 'longitude'];
export type ContactScenario = 'everyday' | 'name-variations' | 'missing-phone' | 'missing-email' | 'repeat-people' | 'messy-typing';
export interface ContactField {
    id: string;
    name: string;
    type: ContactType;
}
/** A second table whose rows point back to the main table's first ID field. */
export interface RelatedTable {
    name: string;
    /** Each main row gets 0 to this many linked rows. */
    maxPerParent: number;
    fields: ContactField[];
}
export interface ContactSettings {
    fields: ContactField[];
    rows: number;
    seed: number;
    scenario: ContactScenario;
    /** 'marked' adds -Test to last names so names are fake on sight. Default 'realistic'. */
    nameStyle?: 'realistic' | 'marked';
    /** Dates count back from this day (YYYY-MM-DD). Default DEFAULT_REFERENCE_DATE. */
    referenceDate?: string;
    related?: RelatedTable;
}
/**
 * How a field's values are kept fake, strongest first. These are plain-language names for the
 * catalog tiers (protocol-reserved, authority-reserved, designated-test-only, structurally-fake)
 * plus "realistic" for generated names, which nothing reserves.
 */
export type AssuranceLevel = 'standard-reserved' | 'authority-reserved' | 'test-designated' | 'obviously-fake' | 'realistic' | 'real-place' | 'made-up-value';
export const ASSURANCE_LEVELS: ReadonlyArray<{
    id: AssuranceLevel;
    rank: number;
    label: string;
    catalogTier: string;
    meaning: string;
}> = [
    {
        id: 'standard-reserved',
        rank: 1,
        label: 'Reserved by a standard',
        catalogTier: 'protocol-reserved',
        meaning: 'An internet standard sets these values aside for examples and testing.',
    },
    {
        id: 'authority-reserved',
        rank: 2,
        label: 'Set aside or never issued',
        catalogTier: 'authority-reserved',
        meaning: 'The body that issues these numbers sets this range aside or never issues it. That is a policy, so the range is rechecked when sources are reviewed.',
    },
    {
        id: 'test-designated',
        rank: 3,
        label: 'Published test value',
        catalogTier: 'designated-test-only',
        meaning: 'Companies publish these for testing. They look valid on purpose.',
    },
    {
        id: 'obviously-fake',
        rank: 4,
        label: 'Fake on sight',
        catalogTier: 'structurally-fake',
        meaning: 'Nothing reserves this kind of value, so it is made to look fake, with labels like TEST_ or Example Way.',
    },
    {
        id: 'realistic',
        rank: 5,
        label: 'Realistic, not reserved',
        catalogTier: 'none',
        meaning: 'Nothing reserves names. They come from name lists, not real records, but a generated name can match a real person.',
    },
    {
        id: 'real-place',
        rank: 6,
        label: 'Real place, not a person',
        catalogTier: 'none',
        meaning: 'Real cities, states and ZIP codes, so forms and maps work. Most are shared by many people, but together with a name, street and birth date they can narrow to one person.',
    },
    {
        id: 'made-up-value',
        rank: 0,
        label: 'Made-up business value',
        catalogTier: 'none',
        meaning: 'Dates, amounts and statuses come from simple rules, not records. They are not personal on their own.',
    },
];
export interface FieldSource { label: string; url: string }
export interface ContactFieldInfo {
    type: ContactType;
    label: string;
    description: string;
    basis: 'generated' | 'reserved' | 'test-designated' | 'catalog';
    /** First source URL, kept for older callers. */
    source: string;
    level: AssuranceLevel;
    /** What the values look like. */
    how: string;
    /** Why that makes them fake, in plain words. */
    why: string;
    /** What the level does not promise. */
    caveat: string;
    sources: readonly FieldSource[];
}
const NAMES: FieldSource = { label: 'Faker name lists', url: 'https://fakerjs.dev/api/person.html' };
const IANA: FieldSource = { label: 'IANA example domains', url: 'https://www.iana.org/help/example-domains' };
const RFC2606: FieldSource = { label: 'RFC 2606', url: 'https://www.rfc-editor.org/rfc/rfc2606' };
const NANPA: FieldSource = { label: 'NANPA 555 numbers', url: 'https://www.nanpa.com/numbering/555-line-numbers' };
const GEONAMES: FieldSource = { label: 'GeoNames postal codes (CC BY 4.0)', url: 'https://www.geonames.org/' };
const PLACE_CAVEAT = 'This place exists. A name, street and birth date can narrow the match to a real person. City names come from GeoNames and may differ from USPS’s preferred name.';
const POINT_CAVEAT = 'A point can land on a real home or business. Don’t present a point next to a name as where that person lives.';
const NAME_CAVEAT = 'Any name can belong to someone. Don’t present a name with real-looking details, like a city and an illness, as a real record.';
const info = (type: ContactType, label: string, description: string, basis: ContactFieldInfo['basis'], level: AssuranceLevel, how: string, why: string, caveat: string, sources: FieldSource[] = []): ContactFieldInfo =>
    ({ type, label, description, basis, source: sources[0]?.url ?? '', level, how, why, caveat, sources });
export const CONTACT_FIELDS: ReadonlyArray<ContactFieldInfo> = [
    info('firstName', 'First name', 'A realistic generated first name. Name variations include punctuation, accents and longer names.', 'generated', 'realistic',
        'A first name from Faker’s US English lists.', 'Names look real on purpose, so forms and layouts behave normally. No real records are used.', NAME_CAVEAT, [NAMES]),
    info('lastName', 'Last name', 'A realistic generated last name, kept consistent with full name and email.', 'generated', 'realistic',
        'A last name from Faker’s US English lists.', 'Names look real on purpose, so forms and layouts behave normally. No real records are used.', NAME_CAVEAT, [NAMES]),
    info('fullName', 'Full name', 'The same contact’s first and last names combined.', 'generated', 'realistic',
        'The row’s first and last name joined.', 'Names look real on purpose, so forms and layouts behave normally. No real records are used.', NAME_CAVEAT, [NAMES]),
    info('email', 'Email', 'An ASCII email based on the contact’s name with a row suffix, reused for repeated contacts, using example.com, example.net or example.org.', 'reserved', 'standard-reserved',
        'The contact’s name and row number at example.com, example.net or example.org.', 'IANA reserves these three domains for examples. Keep outgoing email turned off during tests.', 'The part before the @ can still match a real person’s name.', [IANA, RFC2606]),
    info('phone', 'US phone', 'A US-based phone number using a reviewed area code and the fictional 555-0100–0199 range.', 'reserved', 'authority-reserved',
        'A real US area code plus a line from 555-0100 to 555-0199.', 'NANPA, which runs US phone numbering, sets these 100 lines aside for fictional use in films, TV and ads.', 'This is NANPA policy, rechecked when sources are reviewed. Area codes were last reviewed October 19, 2026.', [NANPA, { label: 'NANPA area codes', url: 'https://www.nanpa.com/reports/npa-reports' }]),
    info('contactId', 'Contact ID', 'A generated ID that is unique within your sample.', 'generated', 'obviously-fake',
        'CONTACT_, then the seed, then the row number.', 'No range is reserved for contact IDs, so this one is labeled and numbered to stand out.', 'Unique within your sample only.'),
    info('accountId', 'Account ID', 'An obvious test account ID, such as TEST_ACCOUNT_ID_000001.', 'generated', 'obviously-fake',
        'TEST_ACCOUNT_ID_ and the row number.', 'No range is reserved for account IDs, so the TEST_ label makes them easy to spot and filter out.', 'A system that accepts any text could still store it as if it were real.'),
    info('opaqueId', 'Business ID', 'An obvious TEST_ identifier. Its value stays the same when you rename the column.', 'catalog', 'obviously-fake',
        'TEST_, the field’s name and the row number, like TEST_ORDER_ID_000001.', 'No range is reserved for order, event or employee IDs, so the TEST_ label makes them easy to spot and filter out.', 'A system that accepts any text could still store it as if it were real.'),
    info('sha256Email', 'Hashed email (SHA-256)', 'A digest taken in turn from 100 published example-email test values. Values repeat and are not derived from this row’s email.', 'catalog', 'standard-reserved',
        'The SHA-256 hash of one of 100 test emails at the reserved example domains.', 'The email that was hashed is on a reserved domain. The hash itself looks like any other hash, so only this tool’s published list of 100 values counts as test data.', 'The level is for the email that was hashed, not the hash. Hashing is not anonymization. Values repeat and don’t match this row’s email.', [IANA]),
    info('sha256Phone', 'Hashed phone (SHA-256)', 'A digest taken in turn from 100 published fictional-phone test values. Values repeat and are not derived from this row’s phone.', 'catalog', 'authority-reserved',
        'The SHA-256 hash of one of 100 fictional 555-01xx phone numbers.', 'The phone that was hashed is in NANPA’s fictional range. The hash itself looks like any other hash, so only this tool’s published list of 100 values counts as test data.', 'The level is for the phone number that was hashed, not the hash. Hashing is not anonymization. Values repeat and don’t match this row’s phone.', [NANPA]),
    info('marketingUrl', 'Marketing URL (UTM)', 'An example URL with obvious test campaign parameters.', 'catalog', 'obviously-fake',
        'https://campaign.example.com/landing with TEST_ campaign tags.', 'The site is on a reserved example domain and every tag starts with TEST_.', 'Only this exact pattern counts. Other links on example.com are not checked.', [IANA, RFC2606]),
    info('domain', 'Domain', 'A generated host name under the reserved .invalid domain.', 'reserved', 'standard-reserved',
        'A host name ending in .invalid, like host1.invalid.', '.invalid is reserved so it can never become a real top-level domain.', 'Reserved for the name only. It says nothing about what a test system does with it.', [RFC2606]),
    info('ipv4', 'IPv4 address', 'An address from a documentation-only IPv4 block.', 'reserved', 'standard-reserved',
        'An address in 192.0.2.0/24, 198.51.100.0/24 or 203.0.113.0/24.', 'These blocks are reserved for documentation and are never assigned to anyone on the internet.', 'A private test network could still route them.', [{ label: 'RFC 5737', url: 'https://www.rfc-editor.org/rfc/rfc5737' }]),
    info('ipv6', 'IPv6 address', 'An address from the 2001:db8::/32 documentation block.', 'reserved', 'standard-reserved',
        'An address in 2001:db8::/32.', 'This block is reserved for documentation and is never assigned to anyone on the internet.', 'A private test network could still route them.', [{ label: 'RFC 3849', url: 'https://www.rfc-editor.org/rfc/rfc3849' }]),
    info('ssn', 'US SSN test value', 'An SSN-shaped test value with group 00 or serial 0000, which the SSA never issues.', 'catalog', 'authority-reserved',
        'Shaped like an SSN, with 00 in the middle or 0000 at the end, like 223-81-0000.', 'The Social Security Administration never issues group 00 or serial 0000. The first three digits stay below 900, away from the 9XX range the IRS uses for real taxpayer IDs (ITINs).', 'It passes a format check. A validator that knows SSA rules will reject it, which is the point.', [{ label: 'SSA randomization FAQ', url: 'https://www.ssa.gov/employer/randomizationfaqs.html' }, { label: 'IRS ITIN', url: 'https://www.irs.gov/individuals/individual-taxpayer-identification-number' }]),
    info('creditCard', 'Credit card test number', 'A card number from the catalog’s published payment-testing list.', 'test-designated', 'test-designated',
        'A card number payment companies publish for testing, like 4242 4242 4242 4242.', 'Processors publish these numbers for test mode. They pass the card checksum. Each processor decides which numbers its sandbox accepts.', 'Use them in test mode only. They are fake because they are published as test cards, not because they are impossible.', [...CARD_TEST_SOURCES]),
    info('streetAddress', 'Example street address', 'An obvious example address, such as 1 Example Way.', 'catalog', 'obviously-fake',
        'A row number on Example Way, St, Ave, Rd or Blvd.', 'No street addresses are reserved, so the street is called Example.', 'Street line only. There is no city, state or ZIP, and some towns may have an Example Street.'),
    info('freeText', 'Obvious test text', 'A numbered TEST_Text placeholder.', 'catalog', 'obviously-fake',
        'TEST_Text_ and the row number.', 'Placeholder text that no one would mistake for a real note.', 'Short placeholder only. It doesn’t test long or unusual text.'),
    info('city', 'City', 'A real US city or town, matched to the row’s state and ZIP.', 'generated', 'real-place',
        'A real US city or town, matched to the row’s state and ZIP code.', 'Cities aren’t personal on their own, and real names pass dropdowns and address checks.', PLACE_CAVEAT, [GEONAMES]),
    info('state', 'State', 'A two-letter state code, matched to the row’s city and ZIP.', 'generated', 'real-place',
        'A two-letter code for one of the 50 states or DC, matched to the row’s city and ZIP.', 'States aren’t personal on their own, and real codes pass dropdowns and address checks.', PLACE_CAVEAT, [GEONAMES]),
    info('zip', 'ZIP code', 'A real 5-digit ZIP code, matched to the row’s city and state.', 'generated', 'real-place',
        'A real 5-digit ZIP code, matched to the row’s city and state.', 'Real ZIP codes pass format and lookup checks. Most ZIPs that belong to one organization (the White House, a company headquarters) or hold only PO boxes are left out, so nearly every one is shared by many households.', PLACE_CAVEAT, [GEONAMES]),
    info('latitude', 'Latitude', 'A latitude near the center of the row’s ZIP area.', 'generated', 'real-place',
        'A latitude within about 2 km of the ZIP area’s center, to 4 decimal places.', 'Made up near a real ZIP so maps show a realistic spread. Not taken from any address.', POINT_CAVEAT, [GEONAMES]),
    info('longitude', 'Longitude', 'A longitude near the center of the row’s ZIP area.', 'generated', 'real-place',
        'A longitude within about 2 km of the ZIP area’s center, to 4 decimal places.', 'Made up near a real ZIP so maps show a realistic spread. Not taken from any address.', POINT_CAVEAT, [GEONAMES]),
    info('realStreet', 'Realistic street address', 'A house number on a common street name, like 482 Oak St.', 'generated', 'realistic',
        'A house number from 100 to 9999 on a common street name, like 482 Oak St.', 'Made up from a short list of common street names, not from any address list.', 'Main, Oak and Maple exist in most towns, so this can match a real address, especially next to a real city and ZIP. Use Example street address when realism isn’t needed.'),
    info('birthDate', 'Date of birth', 'A date that makes the person 18 to 85 on the reference date.', 'generated', 'realistic',
        'A date (YYYY-MM-DD) that makes the person 18 to 85 years old on the reference date.', 'Picked at random, not from records.', 'Birth date, ZIP and sex together are enough to single out most Americans. Avoid sharing a real-looking birth date next to a real ZIP and a realistic name.', [{ label: 'Sweeney, Simple Demographics (2000)', url: 'https://dataprivacylab.org/projects/identifiability/paper1.pdf' }]),
    info('signupDate', 'Signup date', 'A date in the three years before the reference date.', 'generated', 'made-up-value',
        'A date (YYYY-MM-DD) in the three years before the reference date.', 'Picked by a simple rule, not from records. Activity and conversion dates fall on or after it, including in linked tables.', 'Dates count back from the reference date, so the same seed and reference date give the same dates.'),
    info('activityDate', 'Activity date', 'An order or visit date on or after the row’s signup date.', 'generated', 'made-up-value',
        'A date (YYYY-MM-DD) between the row’s signup date and the reference date. Use it for order, visit or last-login dates.', 'Picked by a simple rule, not from records. It never comes before the signup date.', 'Dates count back from the reference date, so the same seed and reference date give the same dates.'),
    info('leadSource', 'Lead source', 'Where the lead came from: Website, Referral, Event, Paid search, Email or Partner.', 'generated', 'made-up-value',
        'One of Website, Referral, Event, Paid search, Email or Partner.', 'Picked from a fixed list, not from records.', 'The mix is made up. Don’t read it as a real conversion rate.'),
    info('lifecycleStage', 'Lifecycle stage', 'Subscriber, Lead, Marketing qualified, Sales qualified, Opportunity or Customer.', 'generated', 'made-up-value',
        'One of Subscriber, Lead, Marketing qualified, Sales qualified, Opportunity or Customer.', 'Picked from a fixed list, and kept consistent with lead status and converted in the same row.', 'The mix is made up. Don’t read it as a real funnel.'),
    info('leadStatus', 'Lead status', 'New, Working, Qualified, Unqualified or Converted, consistent with the stage.', 'generated', 'made-up-value',
        'One of New, Working, Qualified, Unqualified or Converted, matching the row’s lifecycle stage.', 'Picked by a simple rule, not from records.', 'The mix is made up. Don’t read it as a real funnel.'),
    info('converted', 'Converted', 'Yes for customers, otherwise No.', 'generated', 'made-up-value',
        'Yes when the lifecycle stage is Customer, otherwise No.', 'Follows the row’s lifecycle stage.', 'The mix is made up. Don’t read it as a real conversion rate.'),
    info('conversionDate', 'Conversion date', 'Blank unless converted; then a date on or after signup.', 'generated', 'made-up-value',
        'Blank unless the row converted. Then a date (YYYY-MM-DD) between signup and the reference date.', 'Follows the row’s stage and signup date.', 'Blank cells are intentional for rows that didn’t convert.'),
    info('amount', 'Amount (USD)', 'A US dollar amount from 5.00 to 25,000.00.', 'generated', 'made-up-value',
        'A dollar amount from 5.00 to 25,000.00 with two decimals, mostly small. Use it for order totals or deal sizes.', 'Picked by a simple rule, not from records.', 'Amounts are made up. Totals across rows mean nothing.'),
    info('orderStatus', 'Order status', 'Placed, Paid, Shipped, Delivered, Returned or Cancelled.', 'generated', 'made-up-value',
        'One of Placed, Paid, Shipped, Delivered, Returned or Cancelled.', 'Picked from a fixed list, not from records.', 'The mix is made up.'),
];
/** How names read when the fake-name option is on. */
export const MARKED_NAME_INFO: Readonly<Partial<Record<ContactType, Pick<ContactFieldInfo, 'how' | 'why' | 'caveat'>>>> = {
    firstName: { how: 'A first name from Faker’s US English lists. Its row’s last name ends in -Test.', why: 'With Mark names as fake on, every last name ends in -Test, so the whole name reads as test data.', caveat: 'The first name alone can still match a real person. Strict name checks may reject the hyphen.' },
    lastName: { how: 'A last name from Faker’s lists with -Test added, like Ramos-Test.', why: 'The -Test ending marks the name as test data on sight.', caveat: 'Strict name checks may reject the hyphen, and a field that cuts names short drops the mark. Turn the option off when you need fully realistic names.' },
    fullName: { how: 'The row’s first and last name, like Maria Ramos-Test.', why: 'The -Test ending marks the name as test data on sight.', caveat: 'Strict name checks may reject the hyphen, and a field that cuts names short drops the mark. Turn the option off when you need fully realistic names.' },
};
/** A field's level under the given settings: marked names move from realistic to fake on sight. */
export function fieldLevel(
    type: ContactType,
    settings?: Pick<ContactSettings, 'nameStyle'> & { fields?: ReadonlyArray<Pick<ContactField, 'type'>> },
): AssuranceLevel {
    const fieldInfo = CONTACT_FIELDS.find(field => field.type === type);
    if (!fieldInfo) throw new Error('Choose a supported field type.');
    if (settings?.nameStyle !== 'marked' || !MARKED_NAME_INFO[type]) return fieldInfo.level;
    // The -Test suffix sits on the last name; a standalone firstName column carries no visible mark.
    if (
        type === 'firstName' &&
        settings.fields &&
        !settings.fields.some(field => field.type === 'lastName' || field.type === 'fullName')
    ) {
        return fieldInfo.level;
    }
    return 'obviously-fake';
}

export const CONTACT_SCENARIOS: ReadonlyArray<{
    id: ContactScenario;
    label: string;
    description: string;
    needs: readonly ContactType[];
    needsLabel: string;
}> = [
    {
        id: 'everyday',
        label: 'Standard',
        description: 'Use the usual rules for each field. Only converted leads have a conversion date.',
        needs: [],
        needsLabel: '',
    },
    {
        id: 'name-variations',
        label: 'Tricky names',
        description: 'Names with accents, apostrophes, hyphens and long spellings.',
        needs: ['firstName', 'lastName', 'fullName', 'email'],
        needsLabel: 'a name or email field',
    },
    {
        id: 'missing-phone',
        label: 'Some phones blank',
        description: 'Every fifth phone is empty.',
        needs: ['phone'],
        needsLabel: 'a phone field',
    },
    {
        id: 'missing-email',
        label: 'Some emails blank',
        description: 'Every fifth email is empty.',
        needs: ['email'],
        needsLabel: 'an email field',
    },
    {
        id: 'repeat-people',
        label: 'Repeat people',
        description: 'Every tenth row repeats contact details only (name, email and phone). Birth dates, IDs and SSN test values can differ.',
        needs: ['firstName', 'lastName', 'fullName', 'email', 'phone'],
        needsLabel: 'a name, email or phone field',
    },
    {
        id: 'messy-typing',
        label: 'Messy typing',
        description: 'Every third row has extra spaces, odd capitals and mixed phone formats.',
        needs: ['firstName', 'lastName', 'fullName', 'email', 'phone'],
        needsLabel: 'a name, email or phone field',
    },
];
const field = (name: string, type: ContactType): ContactField => ({ id: name, name, type });
export const CONTACT_PRESETS: ReadonlyArray<{ id: string; label: string; audience: string; description: string; fields: ContactField[]; related?: RelatedTable }> = [
    { id: 'us-contacts', label: 'Contacts', audience: 'demos, sign-up forms and CSV imports', description: 'Names, emails and phone numbers.', fields: [field('first_name', 'firstName'), field('last_name', 'lastName'), field('email', 'email'), field('phone', 'phone')] },
    { id: 'customer-accounts', label: 'Customer accounts', audience: 'CRM, support and account screens', description: 'Accounts with a name, email, phone, full address and signup date.', fields: [field('account_id', 'accountId'), field('full_name', 'fullName'), field('email', 'email'), field('phone', 'phone'), field('street_address', 'streetAddress'), field('city', 'city'), field('state', 'state'), field('zip', 'zip'), field('signup_date', 'signupDate')] },
    { id: 'online-orders', label: 'Customers and orders', audience: 'checkout, payments and order history', description: 'Customers with a linked orders table. Order dates come on or after each customer’s signup.', fields: [field('customer_id', 'opaqueId'), field('full_name', 'fullName'), field('email', 'email'), field('shipping_street', 'streetAddress'), field('city', 'city'), field('state', 'state'), field('zip', 'zip'), field('signup_date', 'signupDate')],
        related: { name: 'orders', maxPerParent: 4, fields: [field('order_id', 'opaqueId'), field('order_date', 'activityDate'), field('order_total', 'amount'), field('order_status', 'orderStatus'), field('card_number', 'creditCard')] } },
    { id: 'sales-leads', label: 'Sales leads', audience: 'CRM, marketing automation and sales reports', description: 'Leads with a source, stage, status and conversion, kept consistent, plus linked activities.', fields: [field('lead_id', 'opaqueId'), field('first_name', 'firstName'), field('last_name', 'lastName'), field('work_email', 'email'), field('phone', 'phone'), field('lead_source', 'leadSource'), field('lifecycle_stage', 'lifecycleStage'), field('lead_status', 'leadStatus'), field('created_date', 'signupDate'), field('converted', 'converted'), field('conversion_date', 'conversionDate'), field('deal_amount', 'amount')],
        related: { name: 'activities', maxPerParent: 3, fields: [field('activity_id', 'opaqueId'), field('activity_date', 'activityDate'), field('notes', 'freeText')] } },
    { id: 'employee-records', label: 'Employee records', audience: 'HR, payroll and privacy training', description: 'Employees with contact details, a birth date and an SSN test value.', fields: [field('employee_id', 'opaqueId'), field('first_name', 'firstName'), field('last_name', 'lastName'), field('work_email', 'email'), field('phone', 'phone'), field('date_of_birth', 'birthDate'), field('start_date', 'signupDate'), field('ssn', 'ssn')] },
    { id: 'map-points', label: 'Map points', audience: 'GIS training, maps and location apps', description: 'Places with a real city, state and ZIP and a point near it, plus linked site visits.', fields: [field('site_id', 'opaqueId'), field('street', 'streetAddress'), field('city', 'city'), field('state', 'state'), field('zip', 'zip'), field('latitude', 'latitude'), field('longitude', 'longitude'), field('created_date', 'signupDate')],
        related: { name: 'visits', maxPerParent: 3, fields: [field('visit_id', 'opaqueId'), field('visit_date', 'activityDate'), field('notes', 'freeText')] } },
    { id: 'network-logs', label: 'Website and network logs', audience: 'IT, security and log tools', description: 'Events with host names, IP addresses and visitor IDs.', fields: [field('event_id', 'opaqueId'), field('visitor_id', 'opaqueId'), field('host', 'domain'), field('ipv4', 'ipv4'), field('ipv6', 'ipv6'), field('page_url', 'marketingUrl'), field('event_date', 'activityDate')] },
    { id: 'marketing-attribution', label: 'Marketing attribution', audience: 'campaign and analytics tools', description: 'Test event IDs, campaign links and hashed match keys.', fields: [field('event_id', 'opaqueId'), field('cookie_id', 'opaqueId'), field('campaign_id', 'opaqueId'), field('landing_page_url', 'marketingUrl'), field('email_sha256', 'sha256Email'), field('phone_sha256', 'sha256Phone')] },
    { id: 'hashed-audience', label: 'Hashed audience', audience: 'audience format tests in a sandbox', description: 'Test audience IDs with hashed email and phone values.', fields: [field('audience_member_id', 'opaqueId'), field('email_sha256', 'sha256Email'), field('phone_sha256', 'sha256Phone'), field('campaign_id', 'opaqueId')] },
];
/** A preset's linked table, copied, or undefined. */
export function presetRelated(id: string): RelatedTable | undefined {
    const preset = CONTACT_PRESETS.find(candidate => candidate.id === id);
    return preset?.related ? structuredClone(preset.related) : undefined;
}

/** True when the scenario's required fields are present, or it needs none. */
export function scenarioAvailable(scenario: ContactScenario, fields: readonly ContactField[]): boolean {
    const entry = CONTACT_SCENARIOS.find(candidate => candidate.id === scenario);
    return !!entry && (!entry.needs.length || fields.some(field => entry.needs.includes(field.type)));
}

export function contactFieldsFromPreset(id: string): ContactField[] {
    const preset = CONTACT_PRESETS.find(candidate => candidate.id === id);
    if (!preset) {
        throw new Error('Choose a supported preset.');
    }
    return preset.fields.map(field => ({ ...field }));
}

const ALLOWED_FIELD_KEYS = new Set(['id', 'name', 'type']);
const ALLOWED_SETTINGS_KEYS = new Set([
    'fields',
    'rows',
    'seed',
    'scenario',
    'nameStyle',
    'referenceDate',
    'related',
]);
const ALLOWED_RELATED_KEYS = new Set(['name', 'maxPerParent', 'fields']);
const ALLOWED_SETUP_KEYS = new Set(['format', 'version', 'providerVersion', 'rulesVersion', 'settings']);

function checkFieldList(fields: unknown, max: number, label: string): asserts fields is ContactField[] {
    if (!Array.isArray(fields) || fields.length < 1 || fields.length > max) {
        throw new Error(`Choose between 1 and ${max} fields${label}.`);
    }
    const names = new Set<string>();
    const ids = new Set<string>();
    for (const entry of fields as ContactField[]) {
        if (
            !entry ||
            typeof entry !== 'object' ||
            Array.isArray(entry) ||
            Object.keys(entry).some(key => !ALLOWED_FIELD_KEYS.has(key))
        ) {
            throw new Error('Each field needs a name and supported type.');
        }
        if (!isSafeColumnName(entry.name) || names.has(entry.name)) {
            throw new Error(`Use unique, single-line column names without a formula prefix${label}.`);
        }
        if (typeof entry.id !== 'string' || !/^\w{1,64}$/.test(entry.id) || ids.has(entry.id)) {
            throw new Error('These settings contain an invalid field identifier.');
        }
        if (!CONTACT_FIELDS.some(candidate => candidate.type === entry.type)) {
            throw new Error('These settings contain an unsupported field type.');
        }
        names.add(entry.name);
        ids.add(entry.id);
    }
}

/** First ID field in the main table that a linked table can reference. */
export function parentKeyField(fields: readonly ContactField[]): ContactField | undefined {
    return fields.find(field => KEY_TYPES.includes(field.type));
}

/** Valid calendar day written YYYY-MM-DD between 1950 and 2100. */
export function isReferenceDate(value: unknown): value is string {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T00:00:00Z');
    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value &&
        date.getUTCFullYear() >= 1950 &&
        date.getUTCFullYear() <= 2100
    );
}

export function assertContactSettings(value: unknown): asserts value is ContactSettings {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('Choose valid sample settings.');
    }
    const settings = value as ContactSettings;
    if (Object.keys(settings).some(key => !ALLOWED_SETTINGS_KEYS.has(key))) {
        throw new Error('These settings contain unsupported options.');
    }
    if (!Number.isSafeInteger(settings.rows) || settings.rows < 1 || settings.rows > MAX_CONTACT_ROWS) {
        throw new Error('Rows must be a whole number from 1 to 10,000.');
    }
    if (!Number.isSafeInteger(settings.seed) || settings.seed < 0 || settings.seed > MAX_CONTACT_SEED) {
        throw new Error('Seed must be a whole number from 0 to 4,294,967,295.');
    }
    if (!CONTACT_SCENARIOS.some(candidate => candidate.id === settings.scenario)) {
        throw new Error('Choose a supported scenario.');
    }
    if (
        settings.nameStyle !== undefined &&
        settings.nameStyle !== 'realistic' &&
        settings.nameStyle !== 'marked'
    ) {
        throw new Error('Choose realistic or marked names.');
    }
    if (settings.referenceDate !== undefined && !isReferenceDate(settings.referenceDate)) {
        throw new Error('Use a reference date written YYYY-MM-DD, between 1950 and 2100.');
    }
    checkFieldList(settings.fields, MAX_CONTACT_FIELDS, '');

    const related = settings.related;
    if (related !== undefined) {
        if (
            !related ||
            typeof related !== 'object' ||
            Array.isArray(related) ||
            Object.keys(related).some(key => !ALLOWED_RELATED_KEYS.has(key))
        ) {
            throw new Error('These settings contain an invalid linked table.');
        }
        if (typeof related.name !== 'string' || !/^[A-Za-z][\w-]{0,39}$/.test(related.name)) {
            throw new Error(
                'Name the linked table with letters, numbers, - or _, starting with a letter, up to 40 characters.',
            );
        }
        if (
            !Number.isSafeInteger(related.maxPerParent) ||
            related.maxPerParent < 1 ||
            related.maxPerParent > MAX_RELATED_PER_PARENT
        ) {
            throw new Error(`Linked rows per main row must be a whole number from 1 to ${MAX_RELATED_PER_PARENT}.`);
        }
        checkFieldList(related.fields, MAX_RELATED_FIELDS, ' in the linked table');
        const key = parentKeyField(settings.fields);
        if (!key) {
            throw new Error(
                'Add an ID field (Contact ID, Account ID or Business ID) to the main table so linked rows can point to it.',
            );
        }
        if (related.fields.some(field => field.name === key.name)) {
            throw new Error(
                `The linked table already gets a ${key.name} column that points back to the main table. Rename its field.`,
            );
        }
    }

    const limit = contactRowLimit(
        settings.fields.length,
        related ? { maxPerParent: related.maxPerParent, fieldCount: related.fields.length } : undefined,
    );
    if (settings.rows > limit) {
        throw new Error(
            `With these fields${related ? ' and linked rows' : ''}, choose up to ${limit.toLocaleString('en-US')} rows. Samples are limited to 100,000 values.`,
        );
    }
    if (!scenarioAvailable(settings.scenario, settings.fields)) {
        const scenario = CONTACT_SCENARIOS.find(candidate => candidate.id === settings.scenario)!;
        throw new Error(`Add ${scenario.needsLabel} to use ${scenario.label}.`);
    }
}

export function saveContactSetup(settings: ContactSettings): string {
    assertContactSettings(settings);
    return (
        JSON.stringify(
            {
                format: 'safeseed-setup',
                version: 1,
                providerVersion: CONTACT_PROVIDER_VERSION,
                rulesVersion: CONTACT_RULES_VERSION,
                settings,
            },
            null,
            2,
        ) + '\n'
    );
}

export function loadContactSetup(input: string): ContactSettings {
    if (input.length > 262144) {
        throw new Error('Choose a SafeSeed setup file smaller than 256 KB.');
    }
    let parsed: Record<string, unknown>;
    try {
        parsed = JSON.parse(input);
    } catch {
        throw new Error('Choose a valid SafeSeed setup JSON file.');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || parsed.format !== 'safeseed-setup') {
        throw new Error('Choose a saved SafeSeed setup.');
    }
    if (
        parsed.version !== 1 ||
        parsed.providerVersion !== CONTACT_PROVIDER_VERSION ||
        !COMPATIBLE_CONTACT_RULES_VERSIONS.includes(parsed.rulesVersion as string)
    ) {
        throw new Error('This setup uses a different generator version. Save a new setup with this version.');
    }
    if (Object.keys(parsed).some(key => !ALLOWED_SETUP_KEYS.has(key))) {
        throw new Error('This setup contains unsupported data.');
    }
    assertContactSettings(parsed.settings);
    return structuredClone(parsed.settings);
}
