# The Six Designs Next to Today's (P24-T026)

**Purpose**: the owner says of every screen and page whether it is right. | **Feature**: [../spec.md](../spec.md)

**Compared on 26 December 2026**: the public page Menu TV of the live shop with the new page that every file is made from. Both had the same menu, the same photos and the owner's own settings of that day.

**How**: every word was measured on both sides: its place, size, weight and colour. Every photo and drawing: its place and size. Then both pictures were laid over each other.

**Result**: all 19 screens and pages are the same, light and dark. No word is more than 0.04 pixels away from today's place.

The pictures are not in this repository. The lead has them, one per screen and per look: today on the left, new in the middle, and on the right what differs.

## Screens and pages

Write "goed" or a remark in the last two columns.

| Design | Screen or page | Picture | Light and dark | On the screen | On paper |
| --- | --- | --- | --- | --- | --- |
| TV · Klassiek | 1 | `classic-1` | Same | goed | None, TV |
| TV · Klassiek | 2 | `classic-2` | Same | goed | None, TV |
| TV · Klassiek | 3 | `classic-3` | Same | goed | None, TV |
| TV · Klassiek | 4 | `classic-4` | Same | goed | None, TV |
| TV · Crème | Speciale pizza's | `creme-1` | Same after repair 1 and 2 | goed | None, TV |
| TV · Crème | Pizza's | `creme-2` | Same after repair 1 and 2 | goed | None, TV |
| TV · Crème | Scherm 3 | `creme-3` | Same after repair 1 | goed | None, TV |
| TV · Crème | Scherm 4 | `creme-4` | Same after repair 1 | goed | None, TV |
| TV · Crème | Scherm 5 | `creme-5` | Same after repair 1 | goed | None, TV |
| Tri-fold A4 | Buitenkant | `trifold-1` | Same | goed | |
| Tri-fold A4 | Binnenkant | `trifold-2` | Same | goed | |
| Tafelmenu A5 | Schotels | `table-1` | Same | goed | |
| Tafelmenu A5 | Kapsalon | `table-2` | Same | goed | |
| Grill-menu A4 | Voorkant | `grillmenu-1` | Same | goed | |
| Grill-menu A4 | Achterkant | `grillmenu-2` | Same | goed | |
| Menukaart A4 | Voorkant | `menucard-1` | Same | goed | |
| Menukaart A4 | Pizza's | `menucard-2` | Same | goed | |
| Menukaart A4 | Grill en kapsalon | `menucard-3` | Same | goed | |
| Menukaart A4 | Achterkant | `menucard-4` | Same | goed | |

## Screens the owner does not use now

These only show with other settings. They were switched on in a copy of both sides and compared in the same way.

| Design | Screen or page | Picture | Light and dark |
| --- | --- | --- | --- |
| TV · Klassiek | With allergens, normal letters, no background, 5 screens | `classic-1` | Same |
| TV · Crème | Speciale pizza's with the dark panel | `creme-1` | Same |
| TV · Crème | Grill | `creme-4` | Same after repair 3 |
| TV · Crème | Snacks | `creme-5` | Same after repair 3 |
| TV · Crème | Extra screen | `creme-6` | Same |
| Tri-fold A4 | Extra page | `trifold-3` | Same |
| Grill-menu A4 | Extra page | `grillmenu-3` | Same |
| Menukaart A4 | Extra page | `menucard-5` | Same |

## Paper

Measured in the new PDF files, light and dark. Today's sizes are the ones in the code of the current shop.

| Design | Today | New file | Pages |
| --- | --- | --- | --- |
| Tri-fold A4 | 297 x 210 mm | 297.0 x 210.2 mm | 2 |
| Tafelmenu A5 | 148 x 210 mm | 148.2 x 210.2 mm | 2 |
| Grill-menu A4 | 210 x 297 mm | 210.2 x 297.0 mm | 2 |
| Menukaart A4 | 210 x 297 mm | 210.2 x 297.0 mm | 4 |

The browser rounds paper up by at most 0.2 mm.

## What was repaired

1. Crème, every screen: the line of the title was too tall, so the title and everything below it stood lower.
2. Crème, large names: the columns with prices were 5 pixels too wide.
3. Crème, grill and snacks: there was too much space under the line below a title, so the letters became 1% smaller.

## What differs on purpose

1. PDF files hold letters instead of a picture, so they stay sharp and the text can be searched.
2. Files are made on the server, so they also come out right on an old phone.

## Still to do

- [ ] The owner looked at every screen and page.
- [ ] One print of each kind was held in the hand and measured with a ruler: tri-fold (also folded), table menu, grill menu, menu card.
- [ ] One TV file of Klassiek and of Crème was seen on the TV in the shop.
- [ ] The files were made once by the render service itself. This comparison used Chrome on a Mac. There, the edges of the letters of Klassiek are smoothed a little differently than today, with the same place, size and colour.
- [ ] The menu came through the new shop itself. This comparison used the live menu, put into the new shape by hand.
