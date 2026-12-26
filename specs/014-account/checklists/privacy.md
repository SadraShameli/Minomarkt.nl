# Checklist: Privacy

**Purpose**: Is personal data of customers shown, kept and removed as it should be? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

The reviewer ticks a line when the documents answer it. A tick says nothing about built code.

## Seeing

- [x] CHK001 Can a customer reach only their own orders, by list, search and number? [T011]
- [x] CHK002 Is it said that codes and addresses never reach a log, Sentry or a measuring service? [plan]
- [x] CHK003 Are account pages kept out of caches and Google?

## Changing

- [x] CHK004 Is consent asked before allergens are kept, and by whom? [FR-003, P11]
- [x] CHK010 Is consent asked for allergens that moved from the old shop, are yes and no equal, and is it clear what happens without an answer? [scenarios 6.7 and 6.8]
- [x] CHK005 Does a refusal by a stop link and a switch in the account change the same record? [T012]
- [x] CHK006 Is it impossible to write free data on a customer through Medusa's own address? [plan]

## Copy and removal

- [x] CHK007 Is a request confirmed by mail before anything starts? [T016]
- [x] CHK008 Is it said what stays after removal, why, and what an open order does? [scenario 8.2]
- [x] CHK009 Is it clear where P14 stops and P21 starts? [plan, "Where the contracts settle it"]

Gone through on 26 December 2026, item by item, against spec, plan and tasks. The answer was missing or not whole at CHK002; it was written into the documents first, by the same reader, so these deserve a second pair of eyes.
