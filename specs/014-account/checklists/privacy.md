# Checklist: Privacy

**Purpose**: Is personal data of customers shown, kept and removed as it should be? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

The reviewer ticks a line when the documents answer it. A tick says nothing about built code.

## Seeing

- [ ] CHK001 Can a customer reach only their own orders, by list, search and number? [T011]
- [ ] CHK002 Is it said that codes and addresses never reach a log, Sentry or a measuring service? [plan]
- [ ] CHK003 Are account pages kept out of caches and Google?

## Changing

- [ ] CHK004 Is consent asked before allergens are kept, and by whom? [FR-003, P11]
- [ ] CHK010 Is consent asked for allergens that moved from the old shop, are yes and no equal, and is it clear what happens without an answer? [scenarios 6.7 and 6.8]
- [ ] CHK005 Does a refusal by a stop link and a switch in the account change the same record? [T012]
- [ ] CHK006 Is it impossible to write free data on a customer through Medusa's own address? [plan]

## Copy and removal

- [ ] CHK007 Is a request confirmed by mail before anything starts? [T016]
- [ ] CHK008 Is it said what stays after removal, why, and what an open order does? [scenario 8.2]
- [ ] CHK009 Is it clear where P14 stops and P21 starts? [plan, "Where the contracts settle it"]
