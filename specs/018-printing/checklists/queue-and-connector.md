# Checklist P18: Queue and Connector

**Purpose**: checks whether the spec and plan are complete and clear about printing once. It does not check code.
**Feature**: [spec.md](../spec.md) | **For**: a reviewer who did not write this part

## Once

- [x] CHK001 Is there an answer for each moment at which connector, printer, shop or database can stop? [Story 2, scenario 8]
- [x] CHK002 Is "surely not printed" always kept apart from "perhaps printed"?
- [x] CHK003 Is it certain that nothing returns to the queue without a person? [Plan, "The queue"]
- [x] CHK004 Is one first job per order guaranteed by the database and not only by the code?
- [x] CHK005 Is it said how an order still gets a receipt when its event was lost?
- [x] CHK006 Are two people, two connectors and a repeated request each described?

## Changed orders

- [x] CHK007 Is it exact from which moment a change stops a receipt? [FR-043]
- [x] CHK008 Is it clear which changes count and which do not, such as a kitchen step?
- [x] CHK009 Does staff see at once that a receipt was stopped, and what to do?

## The connector

- [x] CHK010 Does the plan name every address, header, limit and answer that the connector's code expects? [machine-addresses.md]
- [x] CHK011 Is everything named that the connector demands of the stylesheet: address, kind, first rule, nothing from outside, and which step makes that file from Tailwind?
- [x] CHK012 Is it clear what must stay the same so that a paired computer keeps working? [FR-043]
- [x] CHK013 Is it written what happens to the start command, and when it must be changed?
- [x] CHK014 Is the key shown once, stored only as a hash, and absent from logs? [FR-069]
- [x] CHK015 Can a station see or change a job of another station in any way?

## The page

- [x] CHK016 Does each item of the inventory's line "Printing" have a place on the page?
- [x] CHK017 Is there a role for each button and address, the same as in admin-api.md?
- [x] CHK018 Is it clear that a preview, test or browser print changes no job?
