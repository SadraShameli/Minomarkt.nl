# Checklist: Signing In

**Purpose**: Is every way to sign in complete, clear and safe? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

The reviewer ticks a line when the documents answer it. A tick says nothing about built code.

## Complete

- [x] CHK001 Is it said for every way what Medusa does and what is ours, with the reason? [plan, first table]
- [x] CHK002 Are password, link, Google, connecting, disconnecting and resetting all there? [FR-028]
- [x] CHK003 Has a customer with only an old password, only Google or only a link a way to each of the others? [stories 1 and 2]
- [x] CHK004 Is there a text for a link that is used, too old, unknown, or opened while signed in? [spec "After a link"]
- [x] CHK005 Are all links of old messages in the table? [spec "Links in old messages"]

## Clear

- [x] CHK006 Are the times of each link given: 15 minutes, 1 hour, 7 days, 24 hours?
- [x] CHK007 Is it clear what "signed out everywhere" means for a token that still has time? [plan "Staying signed in"]
- [x] CHK008 Is it clear which address counts between asking and confirming a new one? [story 3]
- [x] CHK009 Is the rule for a Google address with an unconfirmed account clear? [scenario 1.8]

## Safe

- [x] CHK010 Can nobody learn from text, time or mail whether an address has an account? [scenario 1.3]
- [x] CHK011 Does opening a link change nothing until a button is pressed? [plan "Privacy and safety"]
- [x] CHK012 Can a sign-in that began in another browser not be finished here? [scenario 1.9]
- [x] CHK013 Does each limit of the inventory for accounts have a place, a text and an answer when the counter fails? [plan "Limits and faults"]
- [x] CHK014 Are Medusa's own sign-in addresses for customers closed? [plan, "One door for all ways"]
- [x] CHK015 Is a failed second step of a workflow undone, so no account is left without a way in? [plan "Workflows"]

Gone through on 26 December 2026, item by item, against spec, plan and tasks. The answer was missing or not whole at CHK004; it was written into the documents first, by the same reader, so these deserve a second pair of eyes.
