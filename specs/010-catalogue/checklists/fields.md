# Checklist: Fields and Screens

**Purpose**: checks whether the spec and plan of P10 are complete and clear. It does not test the program.
**Part**: [spec.md](../spec.md) | [plan.md](../plan.md)

## Complete

- [x] CHK001 Has every field of the inventory lines Dish, Choices of a dish, Choice group, Package and Category a new place and a screen? [plan, "Where each field lives"]
- [x] CHK002 Are functions that nobody uses today, such as stock, offers, preorders and conditions, built completely (C1, C34)? [spec, 12, 17, 24; plan, constraints]
- [x] CHK003 Are the two automatic rules of categories kept? [plan, below "Category"]
- [x] CHK004 Is said for a dish what a version holds and what it does not? [spec, 14; plan, "Versions"]
- [x] CHK005 Are edit, preview, publish, restore, copy, reorder, import and export of FR-055 each a scenario? [spec, 8 to 16, 27 to 29; tasks, T020]

## Clear

- [x] CHK006 Is "until tomorrow" one exact moment, also when the clock changes? [spec, edge cases]
- [x] CHK007 Is an empty field explained where it means "as in the group" or "unlimited"? [spec, 19; plan]
- [x] CHK008 Is said what happens when two people save the same dish? [spec, edge cases]
- [x] CHK009 Is the difference between "off" and "stock 0" clear? [plan, "On and off"]

## Consistent

- [x] CHK010 Do dashboard and Telegram use the same workflow? [plan, constraints, C14]
- [x] CHK011 Is there one check for publishing in all five ways to publish? [plan, "One way to save a dish"]
- [x] CHK012 Are all screens inside Medusa's dashboard and made with its components? [plan, "Dashboard"]
- [x] CHK013 Is red never used for mistakes or deleting? [plan, "Dashboard"]
- [x] CHK014 Does data-model.md have every field that the plan names? [plan, "Where the contracts settle it"]
- [x] CHK015 Do workflows.md and FR-003 say the same about unchecked allergens? [plan, "Where the contracts settle it"]
