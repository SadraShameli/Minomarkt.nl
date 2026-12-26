# Checklist: Prices, VAT and Stock

**Purpose**: checks whether the spec and plan of P10 are complete and clear. It does not test the program.
**Part**: [spec.md](../spec.md) | [plan.md](../plan.md)

## Prices

- [x] CHK001 Does every way to change a price end in the price history: Medusa's screen, offers, restoring, import, and any other way? [plan, "Price history"]
- [x] CHK002 Is the package price in the editor calculated by the same code as the cart? [spec, 22]
- [x] CHK003 Is said what the owner sees when no "was" price may be shown yet? [spec, 25]
- [x] CHK004 Is the start and end of an offer right in the cart without waiting for the job? [plan, "Offers"]
- [x] CHK005 Do orders keep their old price? [spec, 11]

## VAT

- [x] CHK006 Is publishing without a VAT rate refused in every way? [spec, 9]
- [x] CHK007 Is it clear that the percentage itself is not changed here but on the page Btw (P19)? [plan, table "What is used first": the choice per dish only]

## Stock

- [x] CHK008 Is described what happens to open orders when a number is set, removed or lowered? [spec, edge cases; tasks, T008]
- [x] CHK009 Are the reservations of choices touched only by the three steps of P02? [plan, "Check of the stock of choices"]
- [x] CHK010 Is the check safe to run twice? [plan, limits]
- [x] CHK011 Does an import change everything or nothing? [spec, 28]
- [x] CHK012 Can an import delete something? No [plan, "Import"]
