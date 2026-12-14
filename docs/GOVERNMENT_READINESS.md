# Getting PlotProof ready for government

Researched on 14 December 2026. This is not legal advice: a Karnataka property lawyer should confirm it.

## The honest position

No website can make itself "government accepted". Only the Sub-Registrar can register property, and no private certificate replaces that. There are three separate things to aim for:

1. **Run legally as a private service.** Possible now, after the launch steps below.
2. **Be used by a department.** Through a pilot or a tender, after an independent security audit.
3. **Get live government data.** Only with written approval from the departments that own it.

Never use the State Emblem, a government name, or a look-alike address. The State Emblem of India (Prohibition of Improper Use) Act, 2005 bars using the emblem for business.

## What the rules say, and what we built

| Rule | What PlotProof does |
| --- | --- |
| **Registration Act, section 22-B** (Karnataka Act 47 of 2024): registering officers must refuse forged documents, sales prohibited by law, and attached property | An officer must confirm that each required paper is genuine, then clear 7 or 8 checks on official records, before approving |
| **Karnataka Act 42 of 2025**: a power of attorney to transfer property must be registered, and the person giving it proved alive. It starts on a date the State notifies; confirm it is in force | Part of the "authority to sell" check |
| **Registration (Karnataka Amendment) Bill, 2026** (LA Bill 26): would let the State require a land sketch, conversion order, sanctioned plan, e-Khata or title deed, and records fetched electronically. Confirm whether it is now law | These papers can already be added, by type of property |
| **PTCL Act**: granted land needs prior permission before sale | Part of the "not prohibited by law" check |
| **Registration fee**: 2% since 31 August 2025 (our app wrongly said 1%) | Calculator corrected |
| **Stamp duty**: 5%. The 2021 Bill gave lower rates to the *first sale of flats*. Some private websites apply them to all property | Lower rates only for a new flat. **Confirm with the Stamps and Registration Department** |
| **Cess 10% and surcharge 2% (urban) / 3% (rural) of stamp duty** | In the calculator. From private websites: **confirm officially** |
| **Income tax**: the buyer deducts 1% at ₹50 lakh or more (now section 393 of the Income-tax Act, 2025) | Shown in the calculator |
| **DPDP Act and Rules, 2025** (personal data). Main duties start about 13 May 2027 | Consent notice, withdrawal, download, erasure, 90-day grievance tracking, encryption, logs |
| **Aadhaar** | Full numbers are refused on ID uploads and masked elsewhere. PAN accepted |
| **GIGW 3.0** (government websites): accessibility, security, policies, yearly audit | Security headers, two-step officer login, attempt limits, skip link, policy pages. Not yet audited |

## Before any real customer uses it

- [ ] Register the company, and fill in `src/lib/company.js`.
- [ ] Have a lawyer approve the privacy notice, terms, certificate wording, the paper lists and the official checks.
- [ ] Appoint a grievance officer.
- [ ] Hire qualified people to do the official checks. Their work is the product.
- [ ] Get professional liability insurance.
- [ ] SMS provider with DLT-registered sender and template, plus an email provider. Without SMS, sellers cannot confirm.
- [ ] Hosting in India, a persistent disk, daily encrypted backups (`npm run backup`) kept on another disk, and a practice restore (`npm run backup:check`).
- [ ] Run `npm run generate-secrets`, keep the values in the host's secret settings, and store a backup copy of them safely. Losing `DATA_ENCRYPTION_KEY` means losing every uploaded file.
- [ ] Create real officers with `npm run create-officer`.
- [ ] Use a new, empty database. Production refuses the demo one.

## Before approaching a department

- [ ] DPIIT startup recognition (startupindia.gov.in), and a GeM seller account.
- [ ] Security audit by a CERT-In empanelled auditor, ending in a "safe to host" certificate.
- [ ] GIGW 3.0 and WCAG 2.1 accessibility test. STQC's Certified Quality Website scheme is for this.
- [ ] The whole site in Kannada, by a professional translator. Today only the menus and main headline are translated.
- [ ] Results from a small private pilot: files checked, problems found, mistakes made.

## Best way in

**Karnataka "Government First"**, under ELEVATE. It offers startups pilot work orders of up to ₹25 lakh, ₹25 crore in total over three years, for products ready to use. The last window was reported as 8 to 23 October 2026, and eight startups were picked in November. The articles we could read give no date for the next round, so ask the Karnataka Innovation and Technology Society (KITS).

A realistic pitch: *"A pre-check that gives citizens a complete, organised file before they reach the Sub-Registrar."* It supports the department's work and does not compete with it.

**DigiLocker**: private organisations may apply as a "requester" through apisetu.gov.in. This would let people share documents straight from the source, which is stronger than uploads.

**Kaveri, Bhoomi, e-Aasthi, e-Swathu**: we found no public way for a private company to connect. Ask the Revenue Department and the Inspector General of Registration. Never scrape these sites.

## Known gaps in the software

- No live government data. Officers look records up by hand.
- Kannada and Hindi document reading exists, but has not been measured on real RTC, Khata or EC papers. Names in Kannada are usually left for an officer.
- The PDF report cannot print Kannada or Hindi letters yet.
- Certificates are signed by PlotProof's own key, not a licensed Digital Signature Certificate.
- One-time codes live in memory and data in SQLite, so it runs on one server. Move to PostgreSQL before large use.
- Sign-up does not confirm the email address. Virus scanning works only after you connect a ClamAV server (`CLAMAV_HOST`).
- Old logs and inactive accounts are not deleted automatically.
- There is no written breach plan or staff access policy yet.

## Sources

Read directly:
- [Karnataka Act 47 of 2024, with Act 42 of 2025](https://prsindia.org/files/bills_acts/acts_states/karnataka/2024/Act47of2024KA.pdf)
- [Registration (Karnataka Amendment) Bill, 2026](https://prsindia.org/files/bills_acts/bills_states/karnataka/2026/Bill26of2026KA.pdf)
- [GIGW 3.0 scope](https://guidelines.india.gov.in/scope-and-objective/) and [security guidelines](https://guidelines.india.gov.in/security-guidelines-and-attributes/)

From search summaries or secondary articles:
- [Registration fee, Deccan Herald](https://www.deccanherald.com/amp/story/india%2Fkarnataka%2Fproperty-deals-to-cost-more-registration-fee-hiked-to-2-2-3704857)
- [Karnataka Stamp (Amendment) Bill, 2021](https://prsindia.org/files/bills_acts/bills_states/karnataka/2021/Bill%20No.%2029%20of%202021%20Karnataka.pdf)
- [Cess and surcharge rates, HomeFirst](https://homefirstindia.com/blog/article/stamp-duty-registration-charges-karnataka)
- [DPDP timeline, MirvoLegal](https://www.mirvolegal.com/insights/dpdp-rules-2025-compliance-timeline/) and [rule guide, RuleExpert](https://ruleexpert.com/guides/dpdp-rules-2025/)
- [Aadhaar offline verification changes, Ikigai Law](https://www.ikigailaw.com/article/658/aadhaar-authentication-and-offline-verification-amendment-rules)
- [TDS on property, Income Tax Department](https://www.incometaxindia.gov.in/w/tds-purchase-of-immovable-property)
- [Government First, Elets eGov](https://egov.eletsonline.com/?p=106606), [YourStory on the October window](https://yourstory.com/2026/09/karnataka-government-first-startup-initiative) and [the eight selected](https://yourstory.com/2026/11/karnataka-selects-eight-startups-for-government-first-initiative)
- [DigiLocker partner SOP](https://cf-media.api-setu.in/resources/Partners-SOP.pdf), [STQC website certification](https://stqc.gov.in/website-quality-certification-0)
- [State Emblem Act, 2005](https://www.indiacode.nic.in/handle/123456789/2038)
