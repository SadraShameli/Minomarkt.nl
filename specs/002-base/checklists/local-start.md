# Checklist: Local Start and Images

**Purpose**: Is what P01 asks for complete, clear and safe? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

The reviewer ticks a line when the documents answer it. A tick says nothing about built code.

## Complete

- [ ] CHK001 Is every command of quickstart.md made by exactly one task? [plan "Files", tasks T001, T014 to T016, T021]
- [ ] CHK002 Does the invented data name every state that other parts need to see? [T011]
- [ ] CHK003 Is it said who writes the start data of a table that P01 does not own? [plan "Start data"]
- [ ] CHK004 Is every file that several parts touch given an owner after P01? [plan "Files"]
- [ ] CHK005 Does the list of flows match the 14 flows of quickstart.md? [T018]

## Clear

- [ ] CHK006 Can each "done when" be judged without running a test, lint, type check or build?
- [ ] CHK007 Is it clear what happens when a setting, port or program is missing? [spec "Edge cases"]
- [ ] CHK008 Is the difference between the pretend Mollie and Mollie's test mode clear? [plan "Own code"]

## Safe

- [ ] CHK009 Is `test` the answer when no mode is given, for every channel in the table? [plan "Three modes"]
- [ ] CHK010 Is it impossible by the text to load start data or use the pretend Mollie in the live shop? [T005, T012]
- [ ] CHK011 Is it said that no secret, address or real data may be in an image, a log or the data lists? [T011, T022, T023]
- [ ] CHK012 Is Node.js ruled out in every image, script and guide? (C26)
- [ ] CHK013 Is the final round locked until the lead opens it? (C6) [T021]

## Fits the rest

- [ ] CHK014 Does every version match research.md, section 5?
- [ ] CHK015 Does the image of the final round go live unchanged? [plan "Nothing about a place in the image"]
- [ ] CHK016 Is there a reason for every piece of own code, with what was searched? (C2, C4)
