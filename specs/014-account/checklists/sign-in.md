# Checklist: Signing In

**Purpose**: Is every way to sign in complete, clear and safe? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

The reviewer ticks a line when the documents answer it. A tick says nothing about built code.

## Complete

- [ ] CHK001 Is it said for every way what Medusa does and what is ours, with the reason? [plan, first table]
- [ ] CHK002 Are password, link, Google, connecting, disconnecting and resetting all there? [FR-028]
- [ ] CHK003 Has a customer with only an old password, only Google or only a link a way to each of the others? [stories 1 and 2]
- [ ] CHK004 Is there a text for a link that is used, too old, unknown, or opened while signed in? [spec "After a link"]
- [ ] CHK005 Are all links of old messages in the table? [spec "Links in old messages"]

## Clear

- [ ] CHK006 Are the times of each link given: 15 minutes, 1 hour, 7 days, 24 hours?
- [ ] CHK007 Is it clear what "signed out everywhere" means for a token that still has time? [plan "Staying signed in"]
- [ ] CHK008 Is it clear which address counts between asking and confirming a new one? [story 3]
- [ ] CHK009 Is the rule for a Google address with an unconfirmed account clear? [scenario 1.8]

## Safe

- [ ] CHK010 Can nobody learn from text, time or mail whether an address has an account? [scenario 1.3]
- [ ] CHK011 Does opening a link change nothing until a button is pressed? [plan "Privacy and safety"]
- [ ] CHK012 Can a sign-in that began in another browser not be finished here? [scenario 1.9]
- [ ] CHK013 Does each limit of the inventory for accounts have a place, a text and an answer when the counter fails? [plan "Limits and faults"]
- [ ] CHK014 Are Medusa's own sign-in addresses for customers closed? [plan, "One door for all ways"]
- [ ] CHK015 Is a failed second step of a workflow undone, so no account is left without a way in? [plan "Workflows"]
