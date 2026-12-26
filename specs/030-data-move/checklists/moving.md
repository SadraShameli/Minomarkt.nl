# Checklist: Moving the Data

**Purpose**: Is the move described so completely that nothing can be forgotten or go wrong silently? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

The reviewer ticks a line when the documents answer it. A tick says nothing about a run.

## Complete

- [x] CHK001 Is each of the 19 lines under "Data that moves" in a task, by its exact name? [tasks.md; check-part finds every line]
- [x] CHK002 Does each of the 18 rows of data-move.md have an export, a writer and a comparison? [T004 to T022]
- [x] CHK003 Does every old order state have one new state? [plan "Order states"]
- [x] CHK004 Is it said what may be left out, and that it is counted? [spec "Edge cases"]
- [x] CHK005 Is every table and field that the old code keeps found in the plan's table? [plan "What moves"; T002, line added: an unknown table or field stops the run]

## Money and points

- [x] CHK006 Is it clear that amounts are taken over and never calculated again? [plan "Money"]
- [x] CHK007 Is "equal" exact: to the cent, per order, per VAT rate? [plan "The comparison"]
- [x] CHK008 Is it said what happens with an old order that does not add up by itself? [T013]
- [x] CHK009 Can the move cause a payment or refund, by the text? [T014]

## People

- [x] CHK010 Do refusals keep working without a known address? [plan "Refusals"]
- [x] CHK011 Is it said that saved allergens move with an empty time of consent, keep warning, and who asks the customer? [plan "Saved allergens"; T011]
- [x] CHK012 Is it said where private data may stand, and when it is deleted? [plan "Limits and faults", T035]
- [x] CHK013 Is this folder free of names, addresses, counts of customers and amounts? [read; check-part shows none]

## Evening and way back

- [x] CHK014 Does each step have a person who decides and a sign that it is right? [T025]
- [x] CHK015 Is it impossible that both shops send, print or take payments? [plan "The evening"]
- [x] CHK016 Can the old deploy open the old shop by accident? [T032]
- [x] CHK017 Is the last moment to go back without loss fixed by a measured time? [T028]
- [x] CHK018 Do both rehearsals include the way back with orders made in the new shop? [T027, T028]
- [x] CHK019 Is every step on live data, the server or address records marked with the owner's word? (C27) [tasks.md, T026 to T035; switch-plan.md]
- [x] CHK020 Is it said what is taken over from the prepared shop, with which keys, and what is lost? [plan "The prepared shop"]
- [x] CHK021 Does each of the 24 steps of switch-plan.md have a longest time, a check and what to do when it fails, and do the times fit before 12:00? [switch-plan.md, T025]
- [x] CHK022 Is it said who changes `test` to `live`, when, and what is cleaned afterwards? [switch-plan.md, steps 12 to 14]
- [x] CHK023 Does the way back name erased people, prices, availability, closed days, signups and reviews, and what it does not take along? [plan "Way back", T023]
