# Checklist: Access

**Purpose**: Is it written clearly and completely who may do what? | **Created**: 2026-12-26 | **For**: [spec.md](../spec.md), [plan.md](../plan.md)

A reviewer marks an item when the documents answer it, not when code exists.

## People and roles

- [ ] CHK001 Is it said for every channel (dashboard, Telegram, content admin, command line) which check decides, and that it is the same one?
- [ ] CHK002 Is it said when a removal, a change of role and a reset take effect, and for sessions that are already open?
- [ ] CHK003 Is every state of a person covered: invited, no second step, second step not done, on, off, removed, user without a role?
- [ ] CHK004 Is it said what happens with the last owner, and when the only owner loses their phone?

## Addresses

- [ ] CHK005 Has every address of the installed Medusa either a rule or a written "closed"?
- [ ] CHK006 Is it impossible to read from the plan that a replaced address is open before its replacement exists?
- [ ] CHK007 Does the plan name the addresses that Medusa's dashboard needs to start for a staff member?
- [ ] CHK008 Is it said what happens with addresses of plugins and of later updates, also outside `/admin`?
- [ ] CHK009 Is it clear which proof each machine address uses, and which part builds it?

- [ ] CHK017 Is it said how the session of a customer ends before its time, and which addresses use that check?

## Confirmations

- [ ] CHK010 Is it said how long a code works, who may use it, and what ends it?
- [ ] CHK011 Is it said that what was shown is what runs?
- [ ] CHK012 Has every refusal its own log result?

## Limits

- [ ] CHK013 Are all 40 limits there with today's number, period and behaviour without a counter?
- [ ] CHK014 Has every limit a subject and a place where it counts, and a part that places it?
- [ ] CHK015 Is it said which limits count only wrong tries?
- [ ] CHK016 Is it said how the visitor's address is known and when it is not trusted?
