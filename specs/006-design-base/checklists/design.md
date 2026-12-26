# Checklist P05: Design and Movement

**Purpose**: Is the spec of the design base complete and clear enough to build the same look? | **Feature**: [../spec.md](../spec.md)

An item is ticked by a reviewer who did not write this part. A tick means the text is good, not that the code exists.

## Complete

- [ ] CHK001 Does every colour, size, corner, shadow and screen of `assets/styles/abstracts` have a place in the theme, or a reason why it is not taken over? [plan, Theme]
- [ ] CHK002 Is every shadcn part listed by name, and is each one that is left out given with its reason? [plan, From shadcn]
- [ ] CHK003 Does each of the 69 drawings and 38 movements stand in exactly one task? [plan, Drawings; tasks T012, T016 to T018]
- [ ] CHK004 Does each of the 19 entrance effects have its movement, time and step? [plan, Movement on pages]
- [ ] CHK005 Does every part in `views/components` that more than one roadmap part uses have an owner here? [plan, Page parts]
- [ ] CHK006 Are all states of the header, order bar, messages and footer written down, also empty and broken ones? [spec, Edge cases; plan, Limits and faults]
- [ ] CHK007 Does each footer field have a task for the admin and a task for the page? [tasks, Lines and their tasks]

## Clear

- [ ] CHK008 Can "the same look" be judged: which widths, which pages, by whom? [spec, story 1]
- [ ] CHK009 Is it clear for each own part what was looked at first and why it did not fit? [plan, Own code, and why]
- [ ] CHK010 Are the rules when the order bar hides given as numbers and not as feeling? [plan, Frame]
- [ ] CHK011 Is it clear who fills each place in the frame, and what shows while it is empty? [plan, Places for other parts]
- [ ] CHK012 Are all differences from today on the owner's list? [plan, Differences for the owner's list]

## Fits with the rest

- [ ] CHK013 Is red absent everywhere, also in shadcn's own names? [plan, Theme]
- [ ] CHK014 Does no task read Medusa or Payload except T028 and T029? [tasks]
- [ ] CHK015 Do the names here equal the names P11, P12, P14, P15, P22, P23, P24 and P26 use for the same parts?
