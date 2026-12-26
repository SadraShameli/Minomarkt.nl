# Checklist: Ordering and Paying

**Purpose**: Is every step, refusal and text of the checkout written down? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

The reviewer ticks a line when the documents answer it. A tick says nothing about built code.

## Complete

- [x] CHK001 Has every field a rule, a text when it is wrong and an answer to "what survives a reload"? [spec "Fields"]
- [x] CHK002 Has every `ShopProblem` code of Ordering, Pickup and Payment a text and a place? [spec "Refusals when ordering"]
- [x] CHK003 Is each way to pay of the live values there, and each one that is off built too? [C1, FR-021]
- [x] CHK004 Are the seller's name, address, contact, Chamber of Commerce and VAT number, the total, the ways to pay and the cooling-off text all shown before ordering? [FR-022]
- [x] CHK019 Is the text on the cooling-off period right for only fresh food, only sealed drinks or packaged goods, and both together? [spec "The cooling-off period"]
- [x] CHK005 Is it said what the customer sees without a VAT number, and why that never goes live? [spec "The last button"]
- [x] CHK006 Is the notice of the review request there with a way to refuse, and not for somebody without an address? [C21]

## Clear

- [x] CHK007 Does each button text say that ordering means paying, except when nothing is due? [FR-022]
- [x] CHK008 Is it clear when the box for collecting is emptied? [spec "Fields"]
- [x] CHK009 Are the numbers in the examples right for the live settings: 13:45 at 13:10, 20:15 as last moment? [scenarios 2.1 and 5.2]
- [x] CHK010 Is it clear which copy of a typed text wins after a reload? [plan "Keeping what is typed"]

## Money and faults

- [x] CHK011 Is it impossible by the text that two presses, two tabs or a lost answer give two orders or two payments? [plan "Ordering"]
- [x] CHK012 Is the amount of the browser only compared, never used? [plan "Privacy and safety"]
- [x] CHK013 Is it said what happens to a card token when Mollie gives no answer? [plan "Card token"]
- [x] CHK014 Has each outside service that can fail an answer: Medusa, Redis, Mollie, its script, mail? [plan "Limits and faults"]
- [x] CHK015 Does the limit on tries leave out typing mistakes, as today? [plan "Limits and faults"]

## Pickup times

- [x] CHK016 Do the list and the check at ordering use one function? [plan "What is used first"]
- [x] CHK017 Are full times, no times, preorder days, closed days and both changes of the clock written down? [story 2, edge cases]
- [x] CHK018 Is the number of days the same as in the shop's texts? [FR-019]

Gone through on 26 December 2026, item by item, against spec, plan and tasks. The answer was missing or not whole at CHK001, CHK002; it was written into the documents first, by the same reader, so these deserve a second pair of eyes.
