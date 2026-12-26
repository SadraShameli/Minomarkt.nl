# Checklist: Addresses

**Purpose**: checks whether the spec and plan of P25 are complete and clear. It does not test the program.
**Part**: [spec.md](../spec.md) | [plan.md](../plan.md)

## Complete

- [x] CHK001 Is there an answer for every kind of old address: pages, dishes, packages, categories, tags, terms, articles, topics, photos, feeds, sitemaps, numbers? [plan, "Fixed table", "Old photos"]
- [x] CHK002 Does each kind of thing that can be renamed redirect by itself? [spec, 4]
- [x] CHK003 Are the filter addresses, QR addresses and the change-password address of FR-059 named? [spec, 8 and 11]
- [x] CHK004 Is said which part answers addresses with a key in old messages? [spec, last section]
- [x] CHK005 Is described where the list for SC-008 comes from, and who hands over what is not public? [plan, "The list for SC-008"]

## Clear

- [x] CHK006 Is "one step" true with a missing slash, capitals and two renames together? [spec, 2 and 3; plan, "Why the lookup is in the proxy"]
- [x] CHK007 Is the order fixed when a page and a redirect have the same address? [plan, "Redirects point to a thing"]
- [x] CHK008 Is said how long a rename or a new page takes to work? [spec, 4; plan, "The address book"]
- [x] CHK009 Is a machine address never redirected? [plan, the four answers; tasks, T003]

## Faults and privacy

- [x] CHK010 Can a fault at Medusa or Payload give a wrong 404? No [spec, edge cases]
- [x] CHK011 Can someone fill the list of unknown addresses? No [plan, "Unknown addresses"]
- [x] CHK012 Is nothing stored or put in git that could be a key or a person? [plan, both places]
- [x] CHK013 Does machine-addresses.md have all addresses of this plan? [plan, "Where the contracts settle it"]
