# Checklist: Private Page

**Purpose**: Does every order have a text and a next step, and does nobody else see it? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

The reviewer ticks a line when the documents answer it. A tick says nothing about built code.

## Complete

- [x] CHK001 Has each of the nine order states at least one row? [spec "What the customer sees per state"]
- [x] CHK002 Are paid, waiting, failed, cancelled, refunded and paid too late all there? [FR-018]
- [x] CHK003 Is each outcome of M3 visible or deliberately not: double, late, other amount, cancelled order, replaced attempt? [money-rules.md]
- [x] CHK004 Are a difference after a change, a part refund, a full refund after pickup and a chargeback shown next to the state? [M7, M8, M13]
- [x] CHK005 Is cash described from received to not picked up? [rows 11, 14, 15, 18]

## Clear

- [x] CHK006 Is it clear which row wins when several fit?
- [x] CHK007 Is "can do" always decided by the server? [plan "State of an order"]
- [x] CHK008 Do the account and the private page use the same function? [P14 spec]
- [x] CHK009 Is it clear who may cancel, and until when? [spec "What the buttons do"]

## Private

- [x] CHK010 Are a wrong key, an unknown number and another customer answered in the same way? [scenario 4.2]
- [x] CHK011 Is it said that no measuring service, referrer, cache or Google sees the address? [scenario 4.6]
- [x] CHK012 Does `OrderView` leave out everything about staff? [plan]
- [x] CHK013 Do links in old mails and with old words in the address work? [spec "The pay page"]

Gone through on 26 December 2026, item by item, against spec, plan and tasks. The answer was missing or not whole at CHK006; it was written into the documents first, by the same reader, so these deserve a second pair of eyes.
