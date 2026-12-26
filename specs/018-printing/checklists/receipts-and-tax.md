# Checklist P18: Receipts and Tax

**Purpose**: checks whether the spec and plan are complete and clear about receipts. It does not check code.
**Feature**: [spec.md](../spec.md) | **For**: a reviewer who did not write this part

## Content

- [ ] CHK001 Is every item of FR-054 on every kind of receipt, also on the text printer that knows few fields?
- [ ] CHK002 Do all amounts come from the saved rows, and is it ruled out that a receipt calculates? [data-model.md, `amount_row`]
- [ ] CHK003 Are deposit and each discount their own line? [FR-009, FR-054]
- [ ] CHK004 Is it clear what a refund receipt refers to, also when there is an invoice?
- [ ] CHK005 Is it said what an old order shows? [FR-024]
- [ ] CHK006 Is the case without the shop's VAT number described for a kitchen print, a download and an invoice?

## Numbers and keeping

- [ ] CHK007 Is it clear when each kind is made and which number it gets?
- [ ] CHK008 Is a gap or a double number ruled out, also when two are made at once or writing fails?
- [ ] CHK009 Is it clear what happens to the first receipt when the order changes? [FR-050]
- [ ] CHK010 Is it clear which later changes make no new receipt, such as a delay?
- [ ] CHK011 Are the bookkeeper's open answers named, and does the plan work with each of them? [Overall plan, "What only the owner can give"]

## Privacy

- [ ] CHK012 Is it stated who sees name and phone on which receipt?
- [ ] CHK013 Is it described what stays after erasing a person, and after 90 days? [FR-050, FR-071]
- [ ] CHK014 Is it ruled out that a receipt is cached, indexed or opened without a role?
- [ ] CHK015 Are all example names, numbers and amounts invented, with no real VAT number? [C27]
