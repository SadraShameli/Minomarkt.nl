# Design and Access Checklist: P15 Search

**Purpose**: Can a builder make the current search from these documents, usable by everyone?
**Created**: 2026-12-26
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md)

**Note**: These questions judge the documents, not the code. The reviewer ticks them.

- [x] CHK001 Does every screen name its shadcn part, and every own component its reason? [C5]
- [x] CHK002 Are all keys described: arrows, Enter with and without a marked result, Escape? [SC-013]
- [x] CHK003 Is it said what a screen reader hears when results change and when there are none? [SC-013]
- [x] CHK004 Are the states empty, waiting, found, not found and failed described for panel and page? [FR-005]
- [x] CHK005 Is the phone with an open keyboard described? [C11]
- [x] CHK006 Is every movement still under reduced motion, also the typed words and the magnifier? [SC-013]
- [x] CHK007 Does the page work without scripts? [FR-005]
- [x] CHK008 Is it clear when the search script is loaded, so other pages stay fast? [SC-005]

Gone through on 26 December 2026, item by item, against spec, plan and tasks. The answer was missing or not whole at CHK002, CHK003; it was written into the documents first, by the same reader, so these deserve a second pair of eyes.
