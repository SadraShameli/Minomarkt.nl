# Checklist P04: Sending Once and Trying Again

**Purpose**: checks whether the spec and plan are complete and clear about sending. It does not check code.
**Feature**: [spec.md](../spec.md) | **For**: a reviewer who did not write this part

## Once

- [x] CHK001 Is it stated for every moment of a crash what happens to the message? [Spec, 1; Plan, "Sending"]
- [x] CHK002 Does every kind of message have exactly one form of key in the contract? [events-and-messages.md, the table of keys and "Every message"]
- [x] CHK003 Is the time that Lettermint and Bird keep a key longer than the last moment we use it, or is the exception written down? [Plan, "Sending"]
- [x] CHK004 Is it clear who takes a row when two workers run? [Plan, "Sending"]
- [x] CHK005 Is the case "accepted, but no answer" described for mail, SMS and Telegram? [plan "What the sources show", "Sending"; for Telegram T006, line added]

## Trying again

- [x] CHK006 Are the times the same as in the contract? [plan "Sending"; events-and-messages.md "Trying again"]
- [x] CHK007 Is there an outcome for every answer that the services document? [plan "Sending", the table of answers; T003, T004]
- [x] CHK008 Is it clear when a message is no longer useful, and who decides that? [plan "Sending", `isStillUseful`]
- [x] CHK009 Is an endless chain of alerts ruled out? [plan "Sending", last line]
- [x] CHK010 Can staff always see that a message did not go out, also when there was no address? [plan "`queueMessage`", `no_address`; 028 plan "The status page"]

## Jobs and live

- [x] CHK011 Are both clock changes, a missed turn and two workers described? [plan "Jobs"; spec 5]
- [x] CHK012 Is the order of the jobs after the switch taken from switch-plan.md and not written again? [plan "Jobs"; T007]
- [x] CHK013 Is there a way without the live connection that still meets the 10 seconds? [plan "Live"; spec 4]
