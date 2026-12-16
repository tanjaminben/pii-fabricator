# PII Fabricator

Generate realistic sample contacts for demos, forms, and QA without personal information. A generated name can match a real person.

<p>
<a href="https://ben-tan.com/tools/pii-fabricator/"><strong>Try PII Fabricator</strong></a>&nbsp;
<a href="LICENSE"><img src="docs/images/buttons/mit-license.svg" height="50" alt="MIT license"></a>&nbsp; 
<a href="https://ko-fi.com/itsbent"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/images/buttons/kofi-static.svg"><img src="docs/images/buttons/kofi.svg" height="50" alt="Throw money at me"></picture></a>&nbsp; 
</p>

[![PII Fabricator with a generated sample of four contacts](docs/images/pii-fabricator.png)](https://ben-tan.com/tools/pii-fabricator/)

This repository contains the generator, CLI and verification Action. The hosted interface lives in the portfolio website. The package, CLI and setup format retain the name `safeseed` for compatibility.

## What it does

- Pick a preset for your audience: contacts, customer accounts, customers and orders, sales leads, employee records, map points, website and network logs, marketing attribution, or hashed audiences. Then add, rename or remove fields.
- Add a linked table, like orders, visits or activities. Each linked row points back to a main row by its ID, and its dates come on or after that row's signup date. Each table downloads as its own CSV.
- Mark names as fake to add `-Test` to every last name, like `Maria Ramos-Test`. Names then read as test data on sight, at the cost of looking less real.
- Use real US cities, states and ZIP codes so dropdowns, ZIP checks and maps work, with map points near each ZIP and a GeoJSON download.
- Add signup, activity, conversion and birth dates counted back from a reference date, plus lead source, lifecycle stage, lead status, amounts and order status, kept consistent within each row.
- Pick a scenario: standard values, tricky names, some phones blank, some emails blank, repeat people, or messy typing. Repeated rows share contact details. Birth dates, identifiers and SSN test values may differ. Only converted leads have a conversion date.
- See the sample in the page as you change settings. Each column name explains how fake its values are, why, and the source. Download a CSV when it looks right.
- Reuse a setup and keep retained values stable when selecting, renaming, or reordering columns.

The browser tool supports 1–10,000 rows and 1–256 fields, up to 100,000 values per sample.

## How fake is each field?

Every field gets one of seven labels: five levels of fakeness, strongest first, and two for values that are not fake at all (real places) or not personal (business values). Stating the level for each field is the point: "fake" means different things for an email and a name.

| Level | What it means | Catalog tier |
|---|---|---|
| 1. Reserved by a standard | An internet standard sets these values aside for examples and testing. | `protocol-reserved` |
| 2. Set aside or never issued | The body that issues the numbers sets this range aside or never issues it. That is a policy, so it is rechecked when sources are reviewed. | `authority-reserved` |
| 3. Published test value | Companies publish these for testing. They look valid on purpose. | `designated-test-only` |
| 4. Fake on sight | Nothing reserves this kind of value, so it is made to look fake, with labels like `TEST_` or `Example Way`. | `structurally-fake` |
| 5. Realistic, not reserved | Nothing reserves names. They come from name lists, not real records, but a generated name can match a real person. | none |
| Real place, not a person | Real cities, states and ZIP codes, so forms and maps work. Most are shared by many people, but together with a name, street and birth date they can narrow to one person. | none |
| Made-up business value | Dates, amounts and statuses come from simple rules, not records. They are not personal on their own. | none |

| Field | Level | How it’s generated | Source |
|---|---|---|---|
| Email | 1 | Uses example.com, example.net or example.org, which are reserved for documentation. The part before the @ can still match a real name. | [IANA](https://www.iana.org/help/example-domains), [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606) |
| Domain | 1 | Ends in `.invalid`, which can never become a real top-level domain. | [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606) |
| IPv4 address | 1 | From 192.0.2.0/24, 198.51.100.0/24 or 203.0.113.0/24, reserved for documentation. | [RFC 5737](https://www.rfc-editor.org/rfc/rfc5737) |
| IPv6 address | 1 | From 2001:db8::/32, reserved for documentation. | [RFC 3849](https://www.rfc-editor.org/rfc/rfc3849) |
| Hashed email | 1 (input) | SHA-256 of one of 100 example-domain emails. The hash itself looks like any hash, so only the published list of 100 values counts. Hashing is not anonymization. | [IANA](https://www.iana.org/help/example-domains) |
| US phone | 2 | A real area code plus 555-0100 to 555-0199, which NANPA sets aside for fictional use. Area codes reviewed October 19, 2026. | [NANPA](https://www.nanpa.com/numbering/555-line-numbers) |
| Hashed phone | 2 (input) | SHA-256 of one of 100 fictional 555-01xx numbers. Same limits as the hashed email. | [NANPA](https://www.nanpa.com/numbering/555-line-numbers) |
| US SSN test value | 2 | Group 00 or serial 0000, which the SSA never issues. Areas stay below 900, away from the IRS ITIN range (9XX), which holds real taxpayer IDs. It passes a format check; a validator that knows SSA rules rejects it. | [SSA FAQ](https://www.ssa.gov/employer/randomizationfaqs.html), [IRS ITIN](https://www.irs.gov/individuals/individual-taxpayer-identification-number) |
| Credit card test number | 3 | Card numbers payment processors publish for test mode. They pass the checksum; the test designation, not impossibility, makes them fake. | [Stripe test cards](https://docs.stripe.com/testing), [Braintree](https://developer.paypal.com/braintree/docs/guides/credit-cards/testing-go-live/node/), [Authorize.net](https://developer.authorize.net/hello_world/testing_guide.html) |
| Contact, account and business IDs | 4 | No range is reserved for IDs, so they carry `CONTACT_` or `TEST_` labels and row numbers. | Tool convention |
| Marketing URL | 4 | `https://campaign.example.com/landing` with `TEST_` campaign tags. | [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606) |
| Example street address | 4 | A row number on Example Way, St, Ave, Rd or Blvd. Street line only. | Tool convention |
| Obvious test text | 4 | `TEST_Text_` and a row number. | Tool convention |
| Marked first, last and full name | 4 | With Mark names as fake on, every last name ends in `-Test`. The first name alone can still match a real person, and strict name checks may reject the hyphen. | Tool convention |
| First, last and full name | 5 | From Faker's US English lists. Names look real on purpose and can match a real person. | [Faker](https://fakerjs.dev/api/person.html) |
| Realistic street address | 5 | A house number on a common street name, like `482 Oak St`. Can match a real address, especially next to a real city and ZIP. | Tool convention |
| Date of birth | 5 | Makes the person 18 to 85 on the reference date. Birth date, ZIP and sex together can single out most Americans. | [Sweeney (2000)](https://dataprivacylab.org/projects/identifiability/paper1.pdf) |
| City, state, ZIP code | Real place | Real and matched to each other. Filtered from GeoNames to the 50 states and DC, one row per ZIP. City names may differ from USPS's preferred name. | [GeoNames](https://www.geonames.org/) (CC BY 4.0) |
| Latitude, longitude | Real place | Made up within about 2 km of the ZIP area's center, to 4 decimals. A point can land on a real home, so don't present it as where a named person lives. | [GeoNames](https://www.geonames.org/) (CC BY 4.0) |
| Signup, activity and conversion dates | Made-up value | Counted back from the reference date (default 2026-12-01). Activity and conversion dates never come before signup, in the same row or in linked tables. | Tool rules |
| Lead source, lifecycle stage, lead status, converted | Made-up value | Stage, status and converted always agree. The mix is made up; don't read it as a real funnel. | Tool rules |
| Amount, order status | Made-up value | Amounts from 5.00 to 25,000.00, mostly small. | Tool rules |

Names are the weakest fake. Don't present a name with real-looking details, like a city and an illness, as a real record. Pair names with reserved fields, or mark them as fake. The safest full address is a real city, state and ZIP with an Example street.

The same text drives the hosted page: `CONTACT_FIELDS` and `ASSURANCE_LEVELS` in [`src/contact-config.ts`](src/contact-config.ts), checked against the catalog tiers in [`src/catalog.ts`](src/catalog.ts) by the tests.

## Repository layout

The codebase is organized into two entrypoints with zero production-data inputs:

- **Interactive US contact generator (`safeseed/contacts`, `safeseed/contact-config`)**
  - [`src/contact-config.ts`](src/contact-config.ts): field definitions, assurance levels, presets, scenarios, validation, and setup JSON serialization (no Faker import).
  - [`src/contacts.ts`](src/contacts.ts): deterministic US contact, linked-table, CSV, and GeoJSON generation backed by isolated Faker streams per field family.
  - [`src/extras.ts`](src/extras.ts), [`src/us-area-codes.ts`](src/us-area-codes.ts), [`src/us-places.ts`](src/us-places.ts): US postal centroids (GeoNames CC BY 4.0, generated via [`scripts/build-us-places.mjs`](scripts/build-us-places.mjs)), NANPA area codes, dates, amounts, and sales-funnel fields.
- **Catalog generator, integrity record, and CI verifier (`safeseed`, CLI, GitHub Action)**
  - [`src/catalog.ts`](src/catalog.ts) and [`src/types.ts`](src/types.ts): versioned reserved-range and test-designation catalog (`RFC 2606`, `RFC 5737`, `RFC 3849`, NANPA `555-01xx`, Ofcom drama numbers, SSA-invalid SSNs outside IRS `9XX` ITINs, processor test cards).
  - [`src/generate.ts`](src/generate.ts) and [`src/presets.ts`](src/presets.ts): zero-dependency deterministic schema generator using `mulberry32` ([`src/rng.ts`](src/rng.ts)).
  - [`src/record.ts`](src/record.ts), [`src/verify.ts`](src/verify.ts), [`src/scan.ts`](src/scan.ts): unsigned SHA-256 run records, strict or column-scoped CI verification, and reverse scanning of existing CSVs for out-of-range candidate PII.
  - [`src/cli.ts`](src/cli.ts), [`dist/`](dist/), [`action/index.mjs`](action/index.mjs): command-line interface, precompiled zero-dependency runtime for the GitHub Action, and workflow-command quarantine wrapper.

## Run locally

This repository contains the engine, tests, and command-line support. The engine build below does not include the hosted browser interface.

Use Node.js 22.13 or newer on the 22.x line, or Node.js 24 or newer.

```sh
npm ci --ignore-scripts
npm run build
```

Run this example inside the built checkout:

```js
import { generateContacts, contactCsv, contactFieldsFromPreset } from 'safeseed/contacts';

const sample = generateContacts({
  fields: contactFieldsFromPreset('us-contacts'),
  rows: 100,
  seed: 42,
  scenario: 'everyday',
});
const csv = contactCsv(sample);
```

The `safeseed` import and CLI names are retained for compatibility. No npm publication is required for this example.

## Build and check

```sh
npm run typecheck
npm test
npm run test:cli
npm run test:action
npm run build
```

## GitHub Action

The Action checks a catalog-generated CSV against its matching run record. Edited values or added columns fail. Browser contact samples do not include these run records.

For a published `v0.4.1` tag, add these steps to a job with `contents: read`:

```yaml
- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
  with:
    persist-credentials: false
- uses: tanjaminben/pii-fabricator@v0.4.1
  with:
    data: examples/customers.csv
    record: examples/customers.record.json
```

Use paths to the CSV and matching record in your checked-out repository. The packaged Action runs on Node.js 24; callers do not need to install dependencies.

## Limitations

Generated data is for testing; it does not establish anonymity or prove a value can never match a real record. The levels above say what each field's claim rests on. Levels 2 and 3 rest on policies that can change, so their sources are rechecked.

Legacy file-verification and integrity-record APIs remain in the source. The current browser generator does not require those workflows. The packaged Action uses strict whole-file verification.

## License and credits

Engine code uses the [MIT license](LICENSE). Names and example-domain emails use Faker; retain its [MIT notice](licenses/Faker-MIT.txt). US places in `src/us-places.ts` come from [GeoNames](https://www.geonames.org/) postal codes, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), filtered and rounded by `scripts/build-us-places.mjs`; keep that credit when you redistribute them. Code licensing does not grant rights to separately hosted artwork or website assets.

---

Made by [Ben Tan](https://ben-tan.com). [Report a security issue](SECURITY.md).
