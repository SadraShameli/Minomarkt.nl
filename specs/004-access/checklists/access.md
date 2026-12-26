# Checklist: Access

**Purpose**: Is it written clearly and completely who may do what? | **Created**: 2026-12-26 | **For**: [spec.md](../spec.md), [plan.md](../plan.md)

A reviewer marks an item when the documents answer it, not when code exists.

## People and roles

- [x] CHK001 Is it said for every channel (dashboard, Telegram, content admin, command line) which check decides, and that it is the same one? [plan "One check for every channel"; 028 plan "The commands"]
- [x] CHK002 Is it said when a removal, a change of role and a reset take effect, and for sessions that are already open? [spec story 1; plan "One check for every channel", `sessions_valid_after`]
- [x] CHK003 Is every state of a person covered: invited, no second step, second step not done, on, off, removed, user without a role? [plan, the seven steps; T004; 028 plan "Staff"]
- [x] CHK004 Is it said what happens with the last owner, and when the only owner loses their phone? [spec "Edge cases"; T018]

## Addresses

- [x] CHK005 Has every address of the installed Medusa either a rule or a written "closed"? [plan "Open addresses"; T006]
- [x] CHK006 Is it impossible to read from the plan that a replaced address is open before its replacement exists? [plan "Open addresses": it opens with its replacement in one merge]
- [x] CHK007 Does the plan name the addresses that Medusa's dashboard needs to start for a staff member? [plan, row "Setting up", and `/admin/stores`]
- [x] CHK008 Is it said what happens with addresses of plugins and of later updates, also outside `/admin`? [plan, row "Everything else"; T006, T007]
- [x] CHK009 Is it clear which proof each machine address uses, and which part builds it? [machine-addresses.md "Addresses for machines"]

- [x] CHK017 Is it said how the session of a customer ends before its time, and which addresses use that check? [plan "Customers"; T027, T007]

## Confirmations

- [x] CHK010 Is it said how long a code works, who may use it, and what ends it? [plan "Confirmations"]
- [x] CHK011 Is it said that what was shown is what runs? [plan "Confirmations"]
- [x] CHK012 Has every refusal its own log result? [plan "Action log"; T012]

## Limits

- [x] CHK013 Are all 40 limits there with today's number, period and behaviour without a counter? [plan "The 40 limits"]
- [x] CHK014 Has every limit a subject and a place where it counts, and a part that places it? [plan "The 40 limits"; T010, T011]
- [x] CHK015 Is it said which limits count only wrong tries? [plan "The 40 limits"; T010]
- [x] CHK016 Is it said how the visitor's address is known and when it is not trusted? [plan "The 40 limits"; T009]
