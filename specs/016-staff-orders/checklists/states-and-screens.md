# Checklist P16: States, Two People and Screens

**Purpose**: checks whether the spec and plan are complete and clear about order states and the screens. It does not check code.
**Feature**: [spec.md](../spec.md) | **For**: a reviewer who did not write this part

## States

- [ ] CHK001 Are all nine states in the table, each with the buttons of both roles?
- [ ] CHK002 Does the table offer no step that `ORDER_STEPS` in money-rules.md does not have, and leave none out?
- [ ] CHK003 Is it clear from when "not picked up" can be pressed? [FR-033]
- [ ] CHK004 Is it clear in which states an order can be delayed, moved or changed, and why not in the others? [FR-034, FR-049]

- [ ] CHK016 Does staff see the allergens of every line of an order, also when nobody checked them? [FR-003, P11]

## Two people

- [ ] CHK005 Is there an answer for each pair of actions that can meet: the same step, step and cancel, delay, move, refund, change, several at once?
- [ ] CHK006 Does the second person always read what happened, by whom and when?
- [ ] CHK007 Can a double press never move an order by 30 minutes or refund twice?
- [ ] CHK008 Is it stated within how many seconds other screens follow, and what happens without the live connection?

## Screens

- [ ] CHK009 Are the groups and filters of the current shop all there?
- [ ] CHK010 Can an order be found by each item that FR-046 names?
- [ ] CHK011 Does the order page hold everything FR-046 names, and is it clear which part delivers messages and prints?
- [ ] CHK012 Is it clear which customers must still be told after a day is closed? [Story 6, scenario 3]
- [ ] CHK013 Is there a text for an empty list, waiting, no connection and an expired confirmation?
- [ ] CHK014 Are only Medusa's components named, and no red anywhere? [C25, C27]
- [ ] CHK015 Can every screen be used with a keyboard and a screen reader?
