# Speed and Safety Checklist: P12 Cart

**Purpose**: Do the documents make the cart fast, private and safe when things go wrong?
**Created**: 2026-12-26
**Feature**: [spec.md](../spec.md), [plan.md](../plan.md)

**Note**: These questions judge the documents, not the code. The reviewer ticks them.

- [ ] CHK001 Is the limit of SC-004 a number, with what is measured and with how many lines? [SC-004]
- [ ] CHK002 Is it one call per change? [SC-004]
- [ ] CHK003 Is it clear which answer wins when several are under way? [FR-010]
- [ ] CHK004 Is the way to the checkout described while a change is still running? [FR-010]
- [ ] CHK005 Is it excluded that someone reads or changes another person's cart? [FR-070]
- [ ] CHK006 Do both cookies say what they hold and how long they live? [FR-010, FR-061]
- [ ] CHK007 Are two tabs, two devices and signing out covered? [FR-010]
- [ ] CHK008 Are the limits on attempts named with their numbers? [FR-067]
- [ ] CHK009 Is it described what the customer sees when the server gives no answer or answers late? [Edge cases]
- [ ] CHK010 Does joining cover all ways to sign in and all conflicts: limits, coupons, equal lines? [FR-010]
