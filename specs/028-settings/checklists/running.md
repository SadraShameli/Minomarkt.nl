# Checklist: Status and Commands

**Purpose**: Is it written clearly how somebody sees and repairs a fault? | **Created**: 2026-12-26 | **For**: [spec.md](../spec.md), [plan.md](../plan.md)

- [x] CHK001 Is it said when a job is "late", also for a job that never ran? [plan "The status page"; the tests of the status page cover a job that never ran]
- [x] CHK002 Is every job, chat, printer and outside service on the page, with the source of its state? [plan "The status page"]
- [x] CHK003 Is it said what the page does when a service or table does not answer? [plan "The status page", "Faults"]
- [x] CHK004 Is urgent shown in words and an icon, without red? [plan "The status page"]
- [x] CHK005 Is it said what emptying the caches keeps? [plan "Empty the caches"]
- [x] CHK006 Is it said when a restart is needed, what it stops, and who may do it? [plan "Empty the caches", `restart`; "Error reports"]
- [x] CHK007 Has every old command a new one, or a reason why its work is gone? [plan "The commands", with "Not taken over"]
- [x] CHK008 Can every command that sends or changes run with `test`, and is it said how this is forced? [plan "The commands", `test`, last row]
- [x] CHK009 Is it said on which part each command waits? [tasks.md, "Waits for" of T032 to T037]
- [x] CHK010 Is it said what customers see and can still do while ordering is off? [spec story 2; plan "Stop and restart"]
