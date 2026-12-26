# Checklist: Staff, Log and Privacy

**Purpose**: Is it written clearly who may do and see what on these pages? | **Created**: 2026-12-26 | **For**: [spec.md](../spec.md), [plan.md](../plan.md)

- [x] CHK001 Has every page and address one role, and is the exception for staff on "Status" named? [admin-api.md "Pages in Medusa's dashboard"; plan "The status page"]
- [x] CHK002 Is each step in the life of a staff member described: invited, accepted, expired, changed, off, removed? [plan "Staff"; spec "Edge cases"]
- [x] CHK003 Is it said what stays of a removed person, and why? [plan "Staff", Remove]
- [x] CHK004 Is it said that Medusa's own buttons for inviting and removing cannot go around our rules? [admin-api.md "Closed unless on the list"; plan "Files", `api/admin/invites/`]
- [x] CHK005 Does the log offer a filter for each result and for views of personal data? [plan "The log page"]
- [x] CHK006 Is it said that no page, address or command changes a log line? [plan "The log page"; spec story 4]
- [x] CHK007 Is it said which commands need a named person, and that the role counts there too? [plan "The commands", `person=`]
- [x] CHK008 Is it said for every key what the page, the log and the versions show? [plan "How a settings page works"; 004 plan "Settings"]
- [x] CHK009 Is it said that sending personal data to Sentry is off, and what switching it on means? [plan "Error reports"]
- [x] CHK010 Do these files hold no real address, number, name, key or coupon code? [read; check-part shows none]
