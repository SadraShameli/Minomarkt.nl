# Amounts, Coupons and Limits Checklist: P12 Cart

**Purpose**: Are the documents complete and clear about everything that changes the total?
**Created**: 2026-12-26
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md)

**Note**: These questions judge the documents, not the code. The reviewer ticks them.

- [x] CHK001 Is it clear that no amount is calculated in the browser? [FR-008]
- [x] CHK002 Is every line of the overview named, also deposit, package discount and VAT per rate? [FR-008, FR-009]
- [x] CHK003 Does each limit say what counts, also dishes in packages, and what the customer reads? [FR-011]
- [x] CHK004 Are all ways to go over a limit covered: adding, changing, undo, joining, ordering again? [FR-011]
- [x] CHK005 Does every coupon condition have a code and a text? [FR-014]
- [x] CHK006 Is it clear what is checked in the cart and what only when the order is placed? [FR-014]
- [x] CHK007 Are all moments of the welcome offer covered: remembered, applied, below the minimum, back above it, removed by hand, own coupon first? [FR-012, FR-014]
- [x] CHK008 Is it clear that points are not held before the order is placed? [FR-020]
- [x] CHK009 Does an undo bring back the coupons that fell away? [FR-010]
- [x] CHK010 Is it described what happens with old carts after a price, stock or package change? [FR-010]

Gone through on 26 December 2026, item by item, against spec, plan and tasks. The answer was missing or not whole at CHK003, CHK005; it was written into the documents first, by the same reader, so these deserve a second pair of eyes.
