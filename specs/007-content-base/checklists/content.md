# Checklist: Content and Fields

**Purpose**: checks whether the spec and plan of P06 are complete and clear. It does not test the program.
**Part**: [spec.md](../spec.md) | [plan.md](../plan.md)

## Complete

- [x] CHK001 Has every kind of content in the inventory's "Fields per kind of content" that belongs to P06 a collection with all its fields? [plan, "Collections and fields"]
- [x] CHK002 Is said for each global which part makes it? [plan, second table there]
- [x] CHK003 Are drafts, planning, versions, passwords and SVG of the line "All content" each named with a scenario? [spec, 9 and 15 to 18]
- [x] CHK004 Is copying and reordering of FR-055 covered for every list that has an order today? [spec, 20]
- [x] CHK005 Is said what happens to fields that are left out, with proof that nothing uses them? [plan, "Featured"]
- [x] CHK006 Does each record keep its old number (FR-074)? [plan, `oldId`]
- [x] CHK007 Is it clear which words of FR-055 other parts build? [spec, below the lines]

## Clear

- [x] CHK008 Is "within one minute" given as a number with a safety net? [spec, 21]
- [x] CHK009 Is the difference between a draft, a planned page and a page with a password visible in what a visitor gets? [spec, 15, 16, 18]
- [x] CHK010 Is described what a block does with a dish that no longer exists, for the visitor and for the owner? [spec, 19]
- [x] CHK011 Can two parts add a block at the same time without the same file? [plan, first decision]

## Consistent

- [x] CHK012 Are the cache names the same as in content.md, with one place in the code? [plan, "Reading"]
- [x] CHK013 Is there one owner for each value, with Medusa's ids and never a copy of a name or price? [plan, "Choosing dishes in Payload"]
- [x] CHK014 Has every point that another part or the lead must give its place in a contract? [plan, last section]

## The built part next to its lines (P06-T026)

Read in the code on 26 December 2026. "Open" names what is not there yet and who has it.

### Fields per kind of content

| Line of the inventory | Field there | Field in Payload | State |
| --- | --- | --- | --- |
| Menu item | Tekst overzichtslink | `menus.items.overviewText` | Built |
| Menu item | Link onderaan submenu | `menus.items.children.atBottom` | Built |
| Menu item | Pakketten in submenu | `menus.items.showPackages` | Built |
| Menu item | Menusecties in submenu | `menus.items.showMenuSections` | Built |
| Menu item | A picture | `menus.items.photo`, also below an item | Built |
| Menu item | Three menus | `menus.place`: main, footer, legal, one of each | Built |
| Quote | Name, role, text, photo | `quotes.name`, `role`, `text`, `photo` | Built |
| Partner logo | Picture, link | `logos.picture`, `link`; also `name` | Built |
| Question | Question, answer, group | `questions.question`, `answer`, `group` | Built |
| Article | Title, text, photo, topic | `articles.title`, `text`, `photo`, `topic`; also `address`, `summary`, `date` | Built |
| All content | Drafts | `VERSIONS_WITH_DRAFTS`: pages, articles, questions, quotes, logos, menu designs | Built |
| All content | Planned publishing | `schedulePublish` there; the clock starts at the health check | Built |
| All content | Earlier versions | The last 50, also of menus and globals | Built |
| All content | A page behind a password | `pages.password`, `openPage`, `readOpenedPage` | Built |
| All content | Logos and drawings as SVG, cleaned on upload | `hooks/clean-svg.ts`, then Payload's own check | Built |
| Not named there | Search title and description | `meta.title`, `meta.description` of pages and articles | Built |

### Photos

| Line | Where | State |
| --- | --- | --- |
| Photos (367 files) | `media` with folders in folders; `oldAddress` and `oldId` for the move | Built; the files move with P30 |
| Smaller copies of new photos | `next/image` at the first visit; `content:photos make` asks them beforehand | Built |
| FR-070: type and size | `PHOTO_KINDS`, 20 MB, both refused in Dutch | Built |
| FR-070: checked on content | `hooks/check-photo.ts` reads the file itself | Built |
| FR-070: no location data | Every photo is written again as WebP | Built |
| FR-070: another person's order | Not of this part: the key of the private page | P13 |

### FR-055, word for word

| Words | Screen | Part | State |
| --- | --- | --- | --- |
| Edit, preview, publish and restore **pages, articles** | Payload, with the preview next to the form | P06 | Built |
| ... **questions** | Payload, with drafts and versions | P06 | Built, but the preview is the form itself: a draft question does not show in the preview of a page |
| ... **menus** | Payload, with versions; a change goes live at once | P06 | Built without a preview |
| ... **photos** | Payload shows the photo itself | P06 | **Open: no earlier version.** A replaced file is gone, except in the backup |
| ... **dishes** | Medusa's page of a dish; addresses for saving, versions and preview are there | P10 | Open: the widgets, P10-T017 to T019 |
| ... **packages** | Page "Pakketten" | P10 | Open: the page, P10-T024 |
| ... **opening hours** | Dashboard, Instellingen, Winkel | P28 | Built |
| Change every setting in the inventory | Dashboard, Instellingen, Winkel | P28 | Built |
| Approve and answer reviews | Dashboard, Beoordelingen | P21 | Built |
| Manage redirects | Payload, Doorverwijzingen | P06; by themselves P25 | Built |
| See addresses that were not found | Payload, Onbekende adressen, with a button for a redirect | P06; filled by P25 | Built |
| Copy items | Payload's "Dupliceren": pages, articles, questions, quotes, logos, topics, groups, designs, and rows of a menu | P06 | Built |
| Copy dishes and packages | List of dishes | P10 | Open: P10-T020, T024 |
| Reorder items | Dragging: pages, topics, questions, groups, quotes, logos, designs, menu items. Articles go by date | P06 | Built |
| Reorder dishes and packages | List of dishes | P10 | Open: P10-T020 |
| Replace a photo everywhere | A new file under the same photo; `replace-photo` at Medusa | P06 | Built |
| Keep photos in folders | Payload, Mappen | P06 | Built |
| Import and export dishes | List of dishes | P10 | Open: P10-T015, T020 |
