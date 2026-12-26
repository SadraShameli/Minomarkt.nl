# Newsletter and Privacy Checklist: P22

**Purpose**: Can nobody get a newsletter without saying yes, and does personal data stay where it belongs? | **Created**: 2026-12-26 | **Feature**: [spec.md](../spec.md)

A reviewer ticks a question only when the documents answer it. A tick says nothing about the building.

## Consent

- [x] CHK001 Is there no way onto the list without a click in the mail or an address that was confirmed before? [Spec 5.1, 5.7]
- [x] CHK002 Does someone who unsubscribed at Brevo have to confirm again? [Spec 5.7]
- [x] CHK003 Is the moment of consent stored, and removed at every way of stopping? [Plan, Newsletter]
- [x] CHK004 Does the answer to a signup hide who is on the list? [Spec 5.2]
- [x] CHK005 Does stopping count in the shop at once, also when Brevo is silent? [Spec 5.8]

## States

- [x] CHK006 Does every state have its ways in and out? [Plan, Newsletter]
- [x] CHK007 Are number of attempts, waiting times and both daily limits numbers and not words? [Plan, Newsletter]
- [x] CHK008 Is a crash between the request and the signup covered? [Plan, Limits and faults]
- [x] CHK009 Is a changed list or key covered for signups that wait? [Spec, Edge cases]
- [x] CHK010 Do links from old mails have an end or an explanation? [Plan, Newsletter]

## Personal data

- [x] CHK011 Is it fixed what goes to Brevo after a pickup, and for whom not? [Spec 5.10]
- [x] CHK012 Can a request without an email address be found and erased? [Spec, Edge cases]
- [x] CHK013 Are answers, addresses and numbers kept out of logs, Sentry and events? [Plan, Personal data]
- [x] CHK014 Is the period of one year tied to closing and to last touched? [C20]
- [x] CHK015 Is nothing sent to Brevo outside the live shop? [FR-086]

Gone through on 26 December 2026, item by item, against spec, plan and tasks. Every answer stood there already.
