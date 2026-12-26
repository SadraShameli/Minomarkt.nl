# Forms and Handling Checklist: P22

**Purpose**: Are the forms, the spam check and the work of staff described completely and without two meanings? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

A reviewer ticks a question only when the documents answer it. A tick says nothing about the building.

## Forms

- [x] CHK001 Is every field of the three forms named with label, kind, longest length and whether it is required? [Plan, The three forms]
- [x] CHK002 Is there a Dutch text for every mistake a visitor can make, also for too long? [Plan, The three forms]
- [x] CHK003 Is it said what happens with typed answers after a mistake, a fault and a limit? [Spec 1]
- [x] CHK004 Is the way without scripts described for each form? [Spec 1.8, 2.4]
- [x] CHK005 Is "from tomorrow" tied to one time zone? [Spec, Edge cases]
- [x] CHK006 Are the fields of old requests that nobody asks any more still shown? [FR-056]

## Spam and repeats

- [x] CHK007 Does every combination of trap, proof, start and link lead to exactly one box? [Plan, Judge]
- [x] CHK008 Is it clear what the sender reads in each box, so a spammer learns nothing? [Spec 2]
- [x] CHK009 Is a proof that is used twice covered, also when Redis is silent? [Plan, Limits and faults]
- [x] CHK010 Is "the same request" defined per form, with its period and its key? [Plan, Repeated]
- [x] CHK011 Is it said for each repeat which mails and alerts stay away? [Spec 3]

## Staff

- [x] CHK012 Is each action tied to the boxes in which it is possible, one at a time and in bulk? [Plan, Handling]
- [x] CHK013 Is the role and the confirmation of each action the one of the inventory? [Staff actions]
- [x] CHK014 Is it clear what counts as unread, and where the number stands? [Plan, The page]
- [x] CHK015 Is it described what happens when two people change one request? [Spec 4.7]
- [x] CHK016 Do dashboard, Telegram and command use one workflow and one way to read? [C14]
- [x] CHK017 Are empty pages and faults of the page described? [Plan, The page]

Gone through on 26 December 2026, item by item, against spec, plan and tasks. The answer was missing or not whole at CHK003, CHK008; it was written into the documents first, by the same reader, so these deserve a second pair of eyes.
