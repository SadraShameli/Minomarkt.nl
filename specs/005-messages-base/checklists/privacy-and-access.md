# Checklist P04: Privacy and Access

**Purpose**: checks whether the spec and plan are complete and clear about personal data and access. It does not check code.
**Feature**: [spec.md](../spec.md) | **For**: a reviewer who did not write this part

- [x] CHK001 Is it stated what is saved of each message, where, and for how long? [Plan, "Personal data"]
- [x] CHK002 Are links that sign someone in never readable in a table, log or error report? [plan "What the sources show", "Personal data", "Providers"; 029 plan "Error reports"]
- [x] CHK003 Is erasing a person complete for our table, Medusa's table and the services? [plan "Personal data"; T010; 021 plan "Erasing"]
- [x] CHK004 Is every open address of this part in machine-addresses.md or admin-api.md? [both; T008, T011]
- [x] CHK005 Is it clear what proves that a report from Lettermint is genuine, and what happens without proof? [FR-068]
- [x] CHK006 Is it described how the live connection ends for a removed person? [FR-041]
- [x] CHK007 Is it ruled out that a test system reaches a real person? [FR-086]
- [x] CHK008 Is it clear who may release a blocked address, and is that recorded? [admin-api.md, `customer.correct`; every staff action writes the log]
- [x] CHK009 Is Bird, Lettermint and Telegram named for the privacy text with purpose, period and country? [FR-072, owner: its own part]
