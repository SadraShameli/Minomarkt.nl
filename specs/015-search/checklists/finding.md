# Finding Checklist: P15 Search

**Purpose**: Do the documents say exactly what is found, in which order, and what happens when a search fails?
**Created**: 2026-12-26
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md)

**Note**: These questions judge the documents, not the code. The reviewer ticks them.

- [x] CHK001 Are dishes, packages, articles and pages all named as things that can be found? [FR-005]
- [x] CHK002 Can "as the current search does" be checked, with words and what they must find? [FR-005]
- [x] CHK003 Are the words without a spelling guess named, and why? [FR-005]
- [x] CHK004 Is the order of results exact, with the place of the sales rank in it? [Best-seller order]
- [x] CHK005 Is it said which orders count for the 90 days? [Best-seller order]
- [x] CHK006 Is it clear when the own search takes over, in seconds, and when it stops again? [Algolia is down]
- [x] CHK007 Are the known differences between both searches allowed only when written down? [Algolia is down]
- [x] CHK008 Is every way a record can change or disappear covered, also through a category or a package? [Search refresh]
- [x] CHK009 Is it impossible that a rebuild empties the list, also when Medusa, the site or Algolia gives no answer halfway? [Search refresh; plan, "What `seed` gives"]
- [x] CHK012 Is it clear who knows the name of the list in use, and what an open page does after a rebuild? [plan, "Name of the list"]
- [x] CHK010 Is it excluded that the old and the new shop write to the same list? [FR-078]
- [x] CHK011 Is it clear that price and availability come from the shop? [FR-008]

Gone through on 26 December 2026, item by item, against spec, plan and tasks. The answer was missing or not whole at CHK003; it was written into the documents first, by the same reader, so these deserve a second pair of eyes.
