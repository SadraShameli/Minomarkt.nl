# Checklist: Content and Fields

**Purpose**: checks whether the spec and plan of P06 are complete and clear. It does not test the program.
**Part**: [spec.md](../spec.md) | [plan.md](../plan.md)

## Complete

- [x] CHK001 Has every kind of content in the inventory's "Fields per kind of content" that belongs to P06 a collection with all its fields? [plan, "Collections and fields"]
- [x] CHK002 Is said for each global which part makes it? [plan, second table there]
- [x] CHK003 Are drafts, planning, versions, passwords and SVG of the line "All content" each named with a scenario? [spec, 9 and 15 to 18]
- [x] CHK004 Is copying and reordering of FR-055 covered for every list that has an order today? [spec, 20]
- [x] CHK005 Is said what happens to fields that are left out, with proof that nothing uses them? [plan, "Featured"]
- [x] CHK006 Does each record keep its old number (FR-074)? [plan, `oldId`]
- [x] CHK007 Is it clear which words of FR-055 other parts build? [spec, below the lines]

## Clear

- [x] CHK008 Is "within one minute" given as a number with a safety net? [spec, 21]
- [x] CHK009 Is the difference between a draft, a planned page and a page with a password visible in what a visitor gets? [spec, 15, 16, 18]
- [x] CHK010 Is described what a block does with a dish that no longer exists, for the visitor and for the owner? [spec, 19]
- [x] CHK011 Can two parts add a block at the same time without the same file? [plan, first decision]

## Consistent

- [x] CHK012 Are the cache names the same as in content.md, with one place in the code? [plan, "Reading"]
- [x] CHK013 Is there one owner for each value, with Medusa's ids and never a copy of a name or price? [plan, "Choosing dishes in Payload"]
- [ ] CHK014 Are all contract points of the plan answered by the lead before the tasks that need them start? [plan, last section]
