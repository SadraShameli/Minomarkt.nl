# Checklist P16: Money on the Screen

**Purpose**: checks whether the spec and plan are complete and clear about money. It does not check code.
**Feature**: [spec.md](../spec.md) | **For**: a reviewer who did not write this part

## Refunds

- [x] CHK001 Is it stated for lines, a free amount and everything what the owner sees before confirming, with VAT, points, stock and deposit? [FR-047]
- [x] CHK002 Is it clear where each figure in the preview comes from, and that the browser calculates none? [Plan, "Reading"]
- [x] CHK003 Is every refund state named with its words and what the person can do? [FR-048]
- [x] CHK004 Is the difference between "refused", "no answer" and "waits an hour" clear on the screen? [M6, M7]
- [x] CHK005 Is it described what happens to an order with an online payment and a later difference paid in the shop? [M7]
- [x] CHK006 Is it clear when a refund cancels the order and when it does not? [FR-047, order states]
- [x] CHK007 Is a refund by hand impossible to mistake for one through Mollie?
- [x] CHK008 Is the question about stock asked only when it means something, and never answered by itself? [M19]

## Changing and entering

- [x] CHK009 Is the amount to pay or give back one clear sentence for each case: paid, cash, waiting for payment? [FR-049, M13]
- [x] CHK010 Is it said which prices count for old and for added dishes? [FR-024]
- [x] CHK011 Is it said what happens to coupon, points and package? [M13]
- [x] CHK012 Is it certain that a preview holds no place, coupon, points or stock?
- [x] CHK013 Is there exactly one way from an entered order to a normal order? [workflows.md, `enter-order`]

## Cash

- [x] CHK014 Does staff see the amount to collect before handing over, also after a change or an online payment? [FR-021, FR-026]
