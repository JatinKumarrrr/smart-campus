# Design diagrams

The eight diagrams for the academic report (SDLC report, Appendix A). Each one has a
Mermaid source (`.mmd`) and a rendered PNG. Edit the `.mmd`, then re-render the PNG.

| Diagram | Source | Image | SDLC report section |
| --- | --- | --- | --- |
| Use case | [use-case.mmd](use-case.mmd) | [use-case.png](use-case.png) | §7 Users, roles and permissions; §8 Workflows |
| ER diagram | [er-diagram.mmd](er-diagram.mmd) | [er-diagram.png](er-diagram.png) | §13 Data model |
| DFD level 0 | [dfd-level-0.mmd](dfd-level-0.mmd) | [dfd-level-0.png](dfd-level-0.png) | Appendix A |
| DFD level 1 | [dfd-level-1.mmd](dfd-level-1.mmd) | [dfd-level-1.png](dfd-level-1.png) | Appendix A |
| Ticket state diagram | [ticket-state.mmd](ticket-state.mmd) | [ticket-state.png](ticket-state.png) | §9 Ticket lifecycle |
| Sequence: report submission | [sequence-report-submission.mmd](sequence-report-submission.mmd) | [sequence-report-submission.png](sequence-report-submission.png) | §8.1 Reporter; §14.3 Duplicate detection; §15 API |
| Sequence: resolve and feedback | [sequence-resolve-feedback.mmd](sequence-resolve-feedback.mmd) | [sequence-resolve-feedback.png](sequence-resolve-feedback.png) | §8.3 Technician; §9; §15 API |
| Architecture | [architecture.mmd](architecture.mmd) | [architecture.png](architecture.png) | §12 System architecture |

## Differences from AI Build Playbook §10

The sources start from the Playbook §10 blocks, with these changes so they match the
report and the database:

- **Use case:** added "View landing page" for the public reporter (docs/DESIGN.md adds a
  landing page at `/`). Split "View dashboard and asset risk" in two. SDLC §7 gives the
  dashboard to Admin only, while Technician and Admin can both view asset detail and risk.
- **ER diagram:** generated from `server/prisma/schema.prisma`. It shows the key fields of
  every table: primary key, foreign keys, unique fields, and status and enum fields.
  `createdAt`, `updatedAt`, cost fields and some optional fields are left out to keep it
  readable. It adds two relationships the Playbook diagram missed:
  `Ticket.possibleDuplicateOfId` (ticket to ticket) and `Report.suggestedTicketId`. Optional
  relationships (`|o`) match the nullable foreign keys.
- **Ticket state:** labels name who can make each transition, and that reject and merge
  both lead to REJECTED (two rows in the §9 table).
- **Architecture:** laid out left to right so no arrow crosses a title.

## How to re-render

Do not add mermaid-cli to `package.json`. Run it as a one-off from outside the repo:

```sh
npx -y @mermaid-js/mermaid-cli -i docs/diagrams/<name>.mmd -o docs/diagrams/<name>.png -b white -s 2
```

Or paste the `.mmd` into <https://mermaid.live> and export a PNG.
