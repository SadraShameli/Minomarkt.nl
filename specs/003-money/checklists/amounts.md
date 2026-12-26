# Checklist: Amounts and VAT

Questions about the text, not about the code. Tick only after reading the named place.

- [x] CHK001 Is there exactly one place that calculates an amount, and one that divides cents? [plan "Amounts"]
- [x] CHK002 Is the rounding named for every step: down, half down, half up, up? [plan A4 to A11]
- [x] CHK003 Is it clear who gets the last cent, also when two dishes cost the same? [plan A4, `divideAmount`]
- [x] CHK004 Is the order of two discounts of the same kind fixed, and is it stored where the calculation can read it? [plan A2, "Cart notes"]
- [x] CHK005 Is it clear what happens when a package saving does not fit on its line, or not on its rate? [plan A7, A8]
- [x] CHK006 Has each deposit mode a rule for discount, points, VAT and refund? [plan A9; carts 88 to 95, 108]
- [x] CHK016 Does every cart name every rule it needs, and are the amounts kept apart from builder A? [carts.md, cart-amounts.md, T018]
- [x] CHK017 Is it said what a new percentage does to an order that moves, and that the total stays the same? [plan R4, path 40; T052]
- [x] CHK018 Can a row ever get a tax day in a period that is over? The text must exclude it. [data-model.md "Tax day"; paths 13 and 41]
- [x] CHK019 Does the ledger equal paid minus back plus open after every step of every path? [plan "Every path, step by step"]
- [x] CHK007 Do the parts of several refunds always add up to the order, per rate? [plan R1 and R2; carts 105 to 107]
- [x] CHK008 Is it clear which saved amounts a receipt, report and refund read, and that Medusa's totals are not one of them? [plan "Amounts"]
- [x] CHK009 Is the day that decides the VAT rate a setting, with today's rule until the bookkeeper answers? [T004, T025; cart 112]
- [x] CHK010 Is it certain that a new rate never changes an earlier order? [T025; scenario 26]
- [x] CHK011 Does every rule A1 to A12 have a cart that fails without it? [carts.md] [A10 and A11: carts 53 to 67]
- [x] CHK012 Are the expected amounts made without the new code? [carts.md "How the expected amounts are made"]
- [x] CHK013 Is every known difference with the current shop written down for the owner? [carts 84 and 85; SC-002] [differences.md]
- [x] CHK014 Is the minimum of a coupon described with VAT, before discounts, without deposit? [T023; carts 27 to 29]
- [x] CHK015 Is it clear what a free order earns and which state it gets? [scenario 27; cart 67]
