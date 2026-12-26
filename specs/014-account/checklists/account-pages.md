# Checklist: Account Pages

**Purpose**: Does every page of today exist, with every state? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

The reviewer ticks a line when the documents answer it. A tick says nothing about built code.

## Complete

- [ ] CHK001 Has each page an empty state, a refused state and a state after saving? [spec "Screens"]
- [ ] CHK002 Are all fields of an address there, in Medusa's own fields? [T028]
- [ ] CHK003 Is each result of ordering again named with its text? [spec "Ordering again"]
- [ ] CHK004 Are the three kinds of expiry, a negative balance and a programme that is off described? [spec "Points"]
- [ ] CHK005 Is it said which part delivers allergens, newsletter, order lines, receipts and reviews? [plan "Sections of others"]

## Clear

- [ ] CHK006 Is there one default address, and one place where it is kept? [scenario 6.3; data-move.md]
- [ ] CHK007 Is it clear who chooses the preferred time beforehand in the checkout? [scenario 6.5]
- [ ] CHK008 Is it clear which orders can be added, and that points come once? [story 5]

## Design and access

- [ ] CHK009 Names every screen its shadcn block or part, and every own component its reason? [C5]
- [ ] CHK010 Is it explained why the block `sidebar` is not used? [C11]
- [ ] CHK011 Does the points table stay a table for a screen reader on a phone? [T025]
- [ ] CHK012 Is each mistake under its own field, with nothing typed lost? [T027]
