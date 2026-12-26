# Events Checklist: P26

**Purpose**: Does every event of today have one moment, one set of details and one part that calls it? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

A reviewer ticks a question only when the documents answer it. A tick says nothing about the building.

## In the browser

- [ ] CHK001 Do all 23 events have a moment, details, consent and the part that calls them? [Plan, Events in the browser]
- [ ] CHK002 Is "once" defined per event: per load, per list, per attempt or per change? [Plan]
- [ ] CHK003 Are the values of every detail with a fixed list written down? [Plan]
- [ ] CHK004 Does each new refusal of the shop lead to one reason of today? [Plan]
- [ ] CHK005 Is a package one item everywhere, with the same id? [FR-060]
- [ ] CHK006 Is price defined: with VAT, after which discount, for one piece? [Plan]
- [ ] CHK007 Is it clear what starts again at a new page without a full load? [Plan, Page views]
- [ ] CHK008 Are the events that stop at a full load carried over the load? [Plan]

## Orders

- [ ] CHK009 Is "placed" one moment for paying online and in the shop? [Plan, Events from the server]
- [ ] CHK010 Is it said what a refund, a change and a very late pickup do? [Spec, Edge cases]
- [ ] CHK011 Are orders entered by staff left out, in both events? [Spec 5.6]
- [ ] CHK012 Is the time of the event kept when it is sent again? [Plan]
- [ ] CHK013 Is Algolia's order event tied to an own yes and not to that of Google Analytics? [Plan, Algolia]

## Comparison

- [ ] CHK014 Is SC-011 defined with numerator, denominator, periods and limit? [Spec]
- [ ] CHK015 Is it named which differences with today are on purpose? [Plan, Difference with today]
- [ ] CHK016 Is it named what only the live container can show? [Plan, Not proven]
