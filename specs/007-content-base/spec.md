# Spec: P06 Content Base

**Overall spec**: [spec.md](../001-nextjs-shop/spec.md) | **Part**: P06 in [roadmap.md](../001-nextjs-shop/roadmap.md) | **Plan**: [plan.md](plan.md) | **Tasks**: [tasks.md](tasks.md)

This file repeats no rule. Where it is shorter than the overall spec, the overall spec counts.

## What it does

**For the owner:** one place, Payload's own admin in Dutch, for pages, articles, questions, quotes, partner logos, menus, photos in folders, the settings of the menu designs, redirects and addresses that were not found. The owner signs in once, at the staff dashboard, and can preview, plan, publish and restore.

**For customers:** pages that come from the cache and are at most one minute behind, with photos in the right size and without hidden location data.

**For other parts:** the only two doors to data for the site, `server/shop.ts` and `server/content.ts`, the one file for a customer's session, `server/session.ts`, the cache names, and folders in which each part adds its own block, global or design without changing a shared file.

## Its lines from coverage.md

| Line | Where it stands there |
| --- | --- |
| FR-055 | Requirements |
| FR-070 | Requirements |
| Photos | Live values |
| Smaller copies of new photos | Background work |
| Menu item | Fields per kind of content |
| Quote, partner logo, question, article | Fields per kind of content |
| All content | Fields per kind of content |

FR-055 also names dishes, packages, their import and export (built in P10), opening hours and settings (P28) and reviews (P21). This part finishes the line: its last task checks that every piece has its screen.

## Scenarios

### Signing in

1. **Given** someone without a session, **When** they open `/admin`, **Then** they go to the staff address, sign in there with the second step, and come back signed in.
2. **Given** a code that was used, is older than 60 seconds, or is opened in another browser, **When** it is sent, **Then** it is refused.
3. **Given** a signed-in owner who is removed or becomes staff, **When** they click anything in Payload, **Then** it is refused at that click.
4. **Given** a member of staff who is not an owner, **When** they open `/admin`, **Then** they read that only the owner can change the content, and see no content.
5. **Given** two owners who use one browser after each other, **When** the second one signs in, **Then** Payload shows the second person.
6. **Given** another website that sends a request with the owner's cookie, **When** it arrives, **Then** it is refused.

### Photos

7. **Given** a photo from a phone with a place in it, **When** it is uploaded, **Then** the stored file has no place, time or camera in it, and stands upright.
8. **Given** a file that is called `.jpg` but is something else, a file of a kind that is not on the list, or one that is too large, **When** it is uploaded, **Then** it is refused with a Dutch reason and nothing is stored. A photo of up to 20 MB is stored whole.
9. **Given** an SVG with a script in it, **When** it is uploaded, **Then** the script is gone. What cannot be cleaned is refused.
10. **Given** a photo that is used on a page, a dish, a category and a package, or as the logo or the photo of the business in the settings, **When** the owner puts a new file under it, **Then** all of them show the new photo within one minute.
11. **Given** folders in folders, **When** the owner moves a folder into itself or into a folder below it, **Then** it is refused.
12. **Given** a folder with photos or folders in it, **When** the owner deletes it, **Then** it is refused with the number of things in it.
13. **Given** a photo that is still used, **When** the owner deletes it, **Then** they read where it is used and it stays.
14. **Given** a new photo, **When** the first visitor opens the page, **Then** a fitting AVIF or WebP copy is made at that moment. No job is needed.

### Pages

15. **Given** a changed page, **When** the owner saves a draft, **Then** visitors see the old page and the owner sees the draft next to the form.
16. **Given** a planned page, **When** its time comes, **Then** it is live within two minutes, also when nobody opened Payload since the last start.
17. **Given** an earlier version, **When** the owner restores it, **Then** the page is as it was then, and the version of before the restore is still there.
18. **Given** a page with a password, **When** a visitor opens it, **Then** they see the title and a password field, and nothing of the content is in the answer.
19. **Given** a block with a dish that no longer exists, **When** a visitor opens the page, **Then** that dish is left out. The owner sees a note at the block and on the first screen of Payload.
20. **Given** pages, questions, quotes, logos and menu items, **When** the owner copies one or drags it to another place, **Then** the site follows that order.

### Reading and refreshing

21. **Given** a changed dish, setting or page, **When** the message to the site is lost, **Then** the site still shows the change within 60 seconds.
22. **Given** Medusa gives no answer, **When** a visitor opens a cached page, **Then** the page is shown from the cache.
23. **Given** a visitor with a cart or account, **When** a page comes from the cache, **Then** nothing of that visitor is stored in the cache.

## Edge cases

- Two owners change the same page: Payload shows that someone else is busy and offers to take over. That is its own function.
- A page gets an address that another page, an article list or a fixed page of the shop has (for example `cart`): refused with the name of the page that has it.
- An address with a slash, capitals, spaces or accents: cleaned like today. A slash stays possible, because a page may stand under another one today.
- A planned page is planned by someone who has left since: it still goes live, because it was allowed when it was planned.
- The staff address or Medusa is down: nobody can sign in to Payload. Visitors notice nothing.
- An old upload that is not on the list of kinds (for example a video or a PDF): the data move (P30) reports it by name, and the lead asks before it is left out.
- Many wrong passwords for a page with a password: the limit on attempts answers.
- The disk with photos is full: the upload fails with a clear message, and the page keeps its old photo.

## What this part leaves to others

The 26 blocks and their fields, each by its own part; what the pages look like (P23); titles, redirects that make themselves and the sitemap (P25); the choice of a photo in the dashboard (P10); search over pages (P15).
