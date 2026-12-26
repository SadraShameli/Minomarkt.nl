# Checklist: Tax

**Purpose**: Can the owner trust the figures for the VAT return? | **Created**: 2026-12-26 | **Spec**: [spec.md](../spec.md)

- [x] CHK001 Is `amount_row` the only source of every amount in the tax report?
- [x] CHK002 Is the tax day fixed per row, so a closed quarter never changes?
- [x] CHK003 Is each kind of row in exactly one block, with its sign?
- [x] CHK004 Is said how a changed rate, a deposit, a refund of an earlier period and a reversed sale are shown?
- [x] CHK005 Is the check of FR-052 made in a second, separate way?
- [x] CHK006 Is said what the page and the file do when the check fails?
- [x] CHK007 Is the comparison with Mollie clear for payments, refunds, chargebacks and payments that went back by themselves?
- [x] CHK008 Is SC-012 possible with what this part delivers?
- [x] CHK009 Are the bookkeeper's three open answers named where they change something?
- [x] CHK010 Are the files free of names, phone numbers and addresses?
- [x] CHK011 Is it said who may change a percentage, from which day, and that earlier orders keep their VAT?
