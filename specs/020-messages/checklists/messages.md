# Checklist P20: Every Message

**Purpose**: checks whether the spec and plan are complete and clear about each message. It does not check code.
**Feature**: [spec.md](../spec.md) | **For**: a reviewer who did not write this part

## Complete

- [x] CHK001 Does every mail of the inventory's chapter "Every email" have a row with its exact name? [Plan, tables A to G]
- [x] CHK002 Does every mail that today's code sends, but the inventory misses, have a row?
- [x] CHK003 Does each row say on or off today, start value, receiver, moment, conditions, key and content?
- [x] CHK004 Is there a reason and a replacement for each mail that ends with WordPress?
- [x] CHK005 Is each "Not known" given a start value with which nothing disappears?
- [x] CHK006 Does every message that the requirements ask for, but today does not exist, have a row? [FR-017, FR-026, FR-062]

## Clear

- [x] CHK014 Has every value of `AlertKind` a mail kind and a start value equal to the contract?
- [x] CHK007 Is the moment the name of a workflow, job or event from the contracts, and not a description?
- [x] CHK008 Is it impossible that two mails say the same thing to one person at one moment, or is that today's behaviour?
- [x] CHK009 Is it clear which part queues each message? [Plan, "Who queues what"]
- [x] CHK010 Do the times in the texts equal the times of the links in FR-028?
- [x] CHK011 Is it stated which messages staff can send again in which state?
- [x] CHK012 Is the order of the checks for a review request fixed? [FR-063]
- [x] CHK013 Can the owner switch each message, and is it said what stops working? [FR-062]
