# Checklist P16: Access and Privacy

**Purpose**: checks whether the spec and plan are complete and clear about who may do and see what. It does not check code.
**Feature**: [spec.md](../spec.md) | **For**: a reviewer who did not write this part

- [ ] CHK001 Does every button in "Buttons per state" have a role, and is it the same as in the inventory and admin-api.md?
- [ ] CHK002 Are refund, entering and changing for the owner only, on the server and not only on the screen? [C19]
- [ ] CHK003 Does every address of this part stand in admin-api.md or in the list "Reported to the lead"?
- [ ] CHK004 Is it clear what Medusa's own cancel and refund addresses do? [M11]
- [ ] CHK005 Does every action that cannot be undone ask for a confirmation that works once and ends? [FR-040]
- [ ] CHK006 Is it stated that refused actions are recorded too? [FR-042]
- [ ] CHK007 Is it clear which screens show personal data and that looking at them is recorded? [FR-042]
- [ ] CHK008 Does the action log stay free of names, phone numbers and note texts? [data-model.md, `action_log`]
- [ ] CHK009 Is it described how an order looks after personal data was erased? [FR-050]
- [ ] CHK010 Is it ruled out that a staff note reaches the customer?
- [ ] CHK011 Do the tests use invented people only? [C27]
