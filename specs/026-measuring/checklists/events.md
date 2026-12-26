# Events Checklist: P26

**Purpose**: Does every event of today have one moment, one set of details and one part that calls it? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

A reviewer ticks a question only when the documents answer it. A tick says nothing about the building.

## In the browser

- [x] CHK001 Do all 23 events have a moment, details, consent and the part that calls them? [Plan, Events in the browser]
- [x] CHK002 Is "once" defined per event: per load, per list, per attempt or per change? [Plan]
- [x] CHK003 Are the values of every detail with a fixed list written down? [Plan]
- [x] CHK004 Does each new refusal of the shop lead to one reason of today? [Plan]
- [x] CHK005 Is a package one item everywhere, with the same id? [FR-060]
- [x] CHK006 Is price defined: with VAT, after which discount, for one piece? [Plan]
- [x] CHK007 Is it clear what starts again at a new page without a full load? [Plan, Page views]
- [x] CHK008 Are the events that stop at a full load carried over the load? [Plan]

## Orders

- [x] CHK009 Is "placed" one moment for paying online and in the shop? [Plan, Events from the server]
- [x] CHK010 Is it said what a refund, a change and a very late pickup do? [Spec, Edge cases]
- [x] CHK011 Are orders entered by staff left out, in both events? [Spec 5.6]
- [x] CHK012 Is the time of the event kept when it is sent again? [Plan]
- [x] CHK013 Is Algolia's order event tied to an own yes and not to that of Google Analytics? [Plan, Algolia]

## Comparison

- [x] CHK014 Is SC-011 defined with numerator, denominator, periods and limit? [Spec]
- [x] CHK015 Is it named which differences with today are on purpose? [Plan, Difference with today]
- [x] CHK016 Is it named what only the live container can show? [Plan, Not proven]

Gone through on 26 December 2026, item by item, against spec, plan and tasks. The answer was missing or not whole at CHK003, CHK006; it was written into the documents first, by the same reader, so these deserve a second pair of eyes.
