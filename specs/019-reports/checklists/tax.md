# Checklist: Tax

**Purpose**: Can the owner trust the figures for the VAT return? | **Created**: 2026-12-26 | **Spec**: [spec.md](../spec.md)

- [ ] CHK001 Is `amount_row` the only source of every amount in the tax report?
- [ ] CHK002 Is the tax day fixed per row, so a closed quarter never changes?
- [ ] CHK003 Is each kind of row in exactly one block, with its sign?
- [ ] CHK004 Is said how a changed rate, a deposit, a refund of an earlier period and a reversed sale are shown?
- [ ] CHK005 Is the check of FR-052 made in a second, separate way?
- [ ] CHK006 Is said what the page and the file do when the check fails?
- [ ] CHK007 Is the comparison with Mollie clear for payments, refunds, chargebacks and payments that went back by themselves?
- [ ] CHK008 Is SC-012 possible with what this part delivers?
- [ ] CHK009 Are the bookkeeper's three open answers named where they change something?
- [ ] CHK010 Are the files free of names, phone numbers and addresses?
- [ ] CHK011 Is it said who may change a percentage, from which day, and that earlier orders keep their VAT?
