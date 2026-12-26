# Checklist: Privacy and Secrets

**Purpose**: Is it written clearly what is stored, who sees it and what never leaves? | **Created**: 2026-12-26 | **For**: [spec.md](../spec.md), [plan.md](../plan.md)

- [x] CHK001 Is it said which fields the action log may hold, and how other fields are kept out? [plan "Action log"; T003]
- [x] CHK002 Is it said which reading counts as a view of personal data, and how often it is written? [plan "Action log"]
- [x] CHK003 Is the period of the log, and who may remove rows after it, named? [plan "Action log"; data-model.md "How long data stays"]
- [x] CHK004 Is it said that a counter keeps no address, email or phone number in readable form? [plan "How it counts"]
- [x] CHK005 Is it said for each key where it is encrypted, with which main key, and what a page shows of it? [plan "Settings", Keys; 028 plan "How a settings page works"]
- [x] CHK006 Is it said what happens when a key cannot be read, without losing or replacing it? [plan "Settings", "Faults"; 028 spec "Edge cases"]
- [x] CHK007 Is the list of settings that the site may know a fixed choice, closed for new fields? [plan "Settings"; store-api.md "Settings for the site"]
- [x] CHK008 Are versions and log rows of settings free of keys? [plan "Settings", Saving]
- [x] CHK009 Do these files hold no real address, name, key, server or customer data? [read; check-part shows none]
