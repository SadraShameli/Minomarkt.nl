# Choices and Prices Checklist: P11 Menu and Dish

**Purpose**: Are the rules for choices, windows and prices complete and free of contradictions?
**Created**: 2026-12-26
**Feature**: [spec.md](../spec.md)

**Note**: These questions judge the documents, not the code. The reviewer ticks them.

- [ ] CHK001 Are minimum, maximum, required, default, condition, own stock and own price per dish all covered by a scenario or rule? [FR-004]
- [ ] CHK002 Is a chain of conditions covered: a group that depends on a group that disappears? [FR-004]
- [ ] CHK003 Is "vanaf" defined exactly? [FR-004]
- [ ] CHK004 Is it named who calculates each price that is shown, with one source only? [FR-008]
- [ ] CHK005 Is the price of a package with paid choices and more packages at once clear? [FR-013]
- [ ] CHK006 Is a lost answer described for a required and an optional group? [FR-004]
- [ ] CHK007 Is the "was" price limited to what FR-022 allows? [FR-022]
- [ ] CHK008 Does every state in "States of a dish" say what the visitor sees and whether ordering is possible? [FR-001]
- [ ] CHK009 Is it clear what happens when a dish goes off while its window is open? [FR-004]
- [ ] CHK010 Does each refusal have a code of `ShopProblem` and a Dutch text? [shared-types.md]
