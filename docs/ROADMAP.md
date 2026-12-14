# PlotProof roadmap

Updated 14 December 2026.

## The idea everything follows

**Papers that agree are not the same as papers that are genuine.** A forged deed can match everything else. So PlotProof shows four separate answers and never merges them:

1. **Details agree**: the computer compared the papers.
2. **Papers are genuine**: an officer saw the original, or asked the office that issued it.
3. **Official records**: an officer looked at Kaveri, Bhoomi and the others.
4. **Officer's decision**: possible only after the first three.

Even all four cannot promise that nobody will ever dispute the property.

## Done: a stronger product

| Need | What PlotProof does now |
| --- | --- |
| Show the evidence | Select any value to open the page with the exact words marked. Shows how clearly each was read |
| Explain a mismatch | Says which paper differs, what it says, and which papers agree |
| Signs of editing | Odd fonts, hidden text, photo editors, files changed later, future dates, the same file or document number used elsewhere |
| Genuine or not | The officer records how they confirmed each paper. Approval needs all required papers confirmed |
| Past owners | A dated chain, with breaks marked |
| Officer's judgement | A warning can be cleared only with a written reason. It returns if the paper is replaced |
| Decision records | A frozen copy of papers, warnings, checks and owners for each decision, which shows if it was altered |
| Certificates | Signed, cancellable, valid for 90 days; show status, dates and officer |
| Papers by property type | Bengaluru, other city, flat, commercial, village, farm land |
| Unsafe files | PDFs with programs or hidden files refused. Optional ClamAV virus scan |
| Backups | `npm run backup`, and `npm run backup:check` to prove a restore works |

## Next: better Karnataka checks

1. **Lawyer's review** of the paper lists, the official checks and the wording. Do this first; it may change the rest.
2. **Measure the reading** on real RTC, Khata, EC and deed papers in Kannada, with people's permission. We do not know the accuracy yet.
3. **Read the EC line by line**: each sale and mortgage as a row, compared with the past owners.
4. **Compare Kannada and English spellings** of the same name.
5. **Whole site in Kannada**, by a translator.

## Then: ready for customers

- SMS provider (DLT registered) and email.
- PostgreSQL and private file storage, so it can run on more than one server.
- Error monitoring, daily scheduled backups, and a written plan for data breaches.
- Outside security audit.

## Waiting for someone else

| Item | Why it is not built |
| --- | --- |
| Live Bhoomi, Kaveri, e-Swathu, e-Aasthi and Mojini data | Needs permission from the departments. Officers look records up by hand until then |
| Map with plot boundaries | No boundary data we are allowed to use and could rely on. A wrong line on a map would mislead a buyer |
| Checking digital signatures inside PDFs | Needs India's list of trusted signing authorities. Officers check it in a PDF reader for now |

## What the warnings cannot do

- A careful forger can avoid every sign of editing we look for. That is why officers confirm each paper.
- Odd-font and hidden-text checks work on PDFs, not on photos or paper scans.
- Only the first 5 pages of a scan, or the first 30 pages of a text PDF, are read.

## For a demonstration

Run `npm run samples` to make practice papers, including a Khata with the wrong size and a deed with an edited name. Upload them and watch PlotProof find both.
