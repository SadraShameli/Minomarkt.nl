# Checklist: Saving, Restoring and Releasing

**Purpose**: Are the promises of P29 complete, measurable and free of gaps? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

The reviewer ticks a line when the documents answer it. A tick says nothing about built code.

## Saving and restoring

- [ ] CHK001 Is "at most 5 minutes" shown by a setting, and not only by a wish? [plan "Saving"]
- [ ] CHK002 Is every kind of lasting data named: database, photos, settings of the hosting, passphrases, Redis? [plan "Saving", "Putting back"]
- [ ] CHK003 Is it clear what happens when the second server is away for a day? [spec scenario 4]
- [ ] CHK004 Can a restore happen by accident, by the text? [plan "Putting back"]
- [ ] CHK005 Is every step after a restore named, also order numbers and missing payments? [T008]
- [ ] CHK006 Is the three-monthly proof automatic, and does its absence give an alert? [T007, T012]

## Releasing

- [ ] CHK007 Is the failure of each release step answered? [plan "Releasing"]
- [ ] CHK008 Can two commits ever run together after a failure? [plan "Releasing"]
- [ ] CHK009 Is it said why tables stay as they are when going back?
- [ ] CHK010 Is it clear who gives the word for a release before, on and after the switch? (C27)
- [ ] CHK011 Do PostgreSQL and Redis have the order "stop first" everywhere? [T015]

## Watching

- [ ] CHK012 Does every fault in FR-084 have a check, a time and a number of misses that add up to 5 minutes? [T014]
- [ ] CHK013 Does the alert reach staff when the shop, its server or its Telegram connection is down? [plan "Watching"]
- [ ] CHK014 Is it said that the check never orders, and leaves no cart and no statistics? [T013]

## Slow pages

- [ ] CHK015 Are all five lines of "Measuring slow pages" in a task, by their exact names? [T012, T022, T023]
- [ ] CHK016 Does measuring stop by itself in every case? [T022]
- [ ] CHK017 Is it said what the first release checks, where, and what happens when it fails? [plan "The first release", T016]
- [ ] CHK018 Does every application have its order of stopping and starting, and its way back? [plan "Saving", T015]
- [ ] CHK019 Is it said which paths the staff address lets through, and who closes the rest? [plan "What the staff address lets through"]
