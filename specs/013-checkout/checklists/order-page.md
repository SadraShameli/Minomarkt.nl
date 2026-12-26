# Checklist: Private Page

**Purpose**: Does every order have a text and a next step, and does nobody else see it? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

The reviewer ticks a line when the documents answer it. A tick says nothing about built code.

## Complete

- [ ] CHK001 Has each of the nine order states at least one row? [spec "What the customer sees per state"]
- [ ] CHK002 Are paid, waiting, failed, cancelled, refunded and paid too late all there? [FR-018]
- [ ] CHK003 Is each outcome of M3 visible or deliberately not: double, late, other amount, cancelled order, replaced attempt? [money-rules.md]
- [ ] CHK004 Are a difference after a change, a part refund, a full refund after pickup and a chargeback shown next to the state? [M7, M8, M13]
- [ ] CHK005 Is cash described from received to not picked up? [rows 11, 14, 15, 18]

## Clear

- [ ] CHK006 Is it clear which row wins when several fit?
- [ ] CHK007 Is "can do" always decided by the server? [plan "State of an order"]
- [ ] CHK008 Do the account and the private page use the same function? [P14 spec]
- [ ] CHK009 Is it clear who may cancel, and until when? [spec "What the buttons do"]

## Private

- [ ] CHK010 Are a wrong key, an unknown number and another customer answered in the same way? [scenario 4.2]
- [ ] CHK011 Is it said that no measuring service, referrer, cache or Google sees the address? [scenario 4.6]
- [ ] CHK012 Does `OrderView` leave out everything about staff? [plan]
- [ ] CHK013 Do links in old mails and with old words in the address work? [spec "The pay page"]
