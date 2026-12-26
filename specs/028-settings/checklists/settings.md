# Checklist: Settings

**Purpose**: Is every setting written down clearly enough to build it without asking? | **Created**: 2026-12-26 | **For**: [spec.md](../spec.md), [plan.md](../plan.md)

A reviewer marks an item when the documents answer it, not when code exists.

- [ ] CHK001 Does every line of "Settings the owner can change" marked P28 stand in a table by its exact name?
- [ ] CHK002 Has every setting a field, a kind, a check and a start value or "same as now"?
- [ ] CHK003 Are lines that are only a heading today marked as page or block?
- [ ] CHK004 Has every line under "Also in use, missing above", and every field of data-model.md "Settings", a page and a task?
- [ ] CHK005 Is it said which settings are rows of another table, and which workflow changes them?
- [ ] CHK006 Is it said what happens to existing bookings, orders and points when a setting changes?
- [ ] CHK007 Is it said which changes count at once and which after a restart?
- [ ] CHK008 Is it said what must happen by itself after saving (webhook secret, bot, search)?
- [ ] CHK009 Is it clear which settings the site may know?
- [ ] CHK010 Are the empty values of today (Bird, Postcode.eu, VAT number) named with their warning?
- [ ] CHK011 Is it said what two owners at once see?
