# Checklist: Access, Uploads and Privacy

**Purpose**: checks whether the spec and plan of P06 are complete and clear. It does not test the program.
**Part**: [spec.md](../spec.md) | [plan.md](../plan.md)

## Sign-in

- [x] CHK001 Is there one staff account, with the second step, and no password in Payload? [plan, "Sign-in"]
- [x] CHK002 Is said how long each code and cookie lives, and what makes it end earlier? [plan, table of six steps]
- [x] CHK003 Is a removed person or changed role noticed at the next click? [spec, 3]
- [x] CHK004 Is described what staff who are no owner see? [spec, 4]
- [x] CHK005 Is a request from another website refused, also with a valid cookie? [spec, 6]
- [x] CHK006 Is it clear what happens when Medusa gives no answer? [spec, edge cases; plan, limits]

## Rights

- [x] CHK007 Is for every kind of user said what they may read, also through Payload's own `/api`? [plan, "Who may do what"]
- [x] CHK008 Is explained why files are open and the list of files is not? [plan, below that table]
- [x] CHK009 Is the planned job limited to publishing? [plan, same place]

## Uploads

- [x] CHK010 Are the allowed kinds, the size in MB and the number of pixels given? [plan, "Photos"]
- [x] CHK011 Is the content checked and not only the name? [spec, 8]
- [x] CHK012 Is hidden location data removed for every allowed kind that can hold it? [plan, "Kinds"]
- [x] CHK013 Is said what is cleaned and what is refused in an SVG? [spec, 9]
- [x] CHK014 Can the server be made to fetch an address that someone types? No [plan, `pasteURL`]

## Privacy

- [x] CHK015 Has every kind of data here a period? [plan, "Clean-up"]
- [x] CHK016 Is said that unknown addresses are stored without what stands after the question mark, because that can be a private link? [025-findability/plan.md, "Unknown addresses"]
- [x] CHK017 Is the start data invented? [tasks, T023]
