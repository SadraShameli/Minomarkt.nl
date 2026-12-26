# Design and Access Checklist: P15 Search

**Purpose**: Can a builder make the current search from these documents, usable by everyone?
**Created**: 2026-12-26
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md)

**Note**: These questions judge the documents, not the code. The reviewer ticks them.

- [ ] CHK001 Does every screen name its shadcn part, and every own component its reason? [C5]
- [ ] CHK002 Are all keys described: arrows, Enter with and without a marked result, Escape? [SC-013]
- [ ] CHK003 Is it said what a screen reader hears when results change and when there are none? [SC-013]
- [ ] CHK004 Are the states empty, waiting, found, not found and failed described for panel and page? [FR-005]
- [ ] CHK005 Is the phone with an open keyboard described? [C11]
- [ ] CHK006 Is every movement still under reduced motion, also the typed words and the magnifier? [SC-013]
- [ ] CHK007 Does the page work without scripts? [FR-005]
- [ ] CHK008 Is it clear when the search script is loaded, so other pages stay fast? [SC-005]
