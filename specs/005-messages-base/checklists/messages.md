# Checklist P04: Sending Once and Trying Again

**Purpose**: checks whether the spec and plan are complete and clear about sending. It does not check code.
**Feature**: [spec.md](../spec.md) | **For**: a reviewer who did not write this part

## Once

- [ ] CHK001 Is it stated for every moment of a crash what happens to the message? [Spec, 1; Plan, "Sending"]
- [ ] CHK002 Does every kind of message have exactly one form of key in the contract?
- [ ] CHK003 Is the time that Lettermint and Bird keep a key longer than the last moment we use it, or is the exception written down? [Plan, "Sending"]
- [ ] CHK004 Is it clear who takes a row when two workers run? [Plan, "Sending"]
- [ ] CHK005 Is the case "accepted, but no answer" described for mail, SMS and Telegram?

## Trying again

- [ ] CHK006 Are the times the same as in the contract?
- [ ] CHK007 Is there an outcome for every answer that the services document?
- [ ] CHK008 Is it clear when a message is no longer useful, and who decides that?
- [ ] CHK009 Is an endless chain of alerts ruled out?
- [ ] CHK010 Can staff always see that a message did not go out, also when there was no address?

## Jobs and live

- [ ] CHK011 Are both clock changes, a missed turn and two workers described?
- [ ] CHK012 Is the order of the jobs after the switch taken from switch-plan.md and not written again?
- [ ] CHK013 Is there a way without the live connection that still meets the 10 seconds?
