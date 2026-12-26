# Checklist: Privacy and Secrets

**Purpose**: Is it complete and clear what is kept, for how long, and what may leave? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

The reviewer ticks a line when the documents answer it. A tick says nothing about built code.

## Periods

- [x] CHK001 Does every table with personal data in data-model.md have a period or a reason to stay? [plan "Clean-up"]
- [x] CHK002 Are backups, staff chat and connected services covered, as FR-071 asks? [plan "Saving", "Clean-up"]
- [x] CHK003 Is the start of each period exact: end of year, closing, sending, last touch? [data-model.md "How long data stays"; T018, T019]
- [x] CHK004 Is it said what may not be deleted yet, and why? [spec "Edge cases"]
- [x] CHK005 Does the points balance stay equal to its history after an order goes? (FR-031) [plan "Clean-up"; T018]

## Texts

- [x] CHK006 Does each service have data, purpose, period and country? [T021]
- [x] CHK007 Are the services that stop with the old shop out of the texts? (C31) [T021]
- [x] CHK008 Is it said who shows the texts and who approves them? [spec "Not in this part"; T021; L020]

## What may leave

- [x] CHK009 Is the list for error reports a list of what is allowed, not of what is forbidden? [plan "Error reports"]
- [x] CHK010 Is a private link never in a report, a measurement or a check? (FR-060) [plan "Error reports"; T010, T013]
- [x] CHK011 Does every outside service have an answer for a test system? [T024, line added for Postcode.eu, Sentry and Clarity]

## Public repository

- [x] CHK012 Is the search done before the push, not only after it? [T002]
- [x] CHK013 Is it impossible that the rules themselves give a private value away? [T001]
- [x] CHK014 Is it said what happens with a real finding: replaced at its service, not only removed? [T003]
- [x] CHK015 Do public logs of GitHub stay free of addresses and values? [T002, T017]
