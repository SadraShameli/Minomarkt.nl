# Spec P23: Pages

**Roadmap**: [../001-nextjs-shop/roadmap.md](../001-nextjs-shop/roadmap.md) | **Overall spec**: [../001-nextjs-shop/spec.md](../001-nextjs-shop/spec.md) | **Plan**: [plan.md](plan.md) | **Tasks**: [tasks.md](tasks.md)

## What this part does

For customers: the home page, the shop, catering, about us, contact, the menu page around the menu card, the articles, the legal texts, plain pages, the page behind a password and the error pages, with the content and look of today.

For the owner: 13 page blocks to fill in, the texts of the 404 page, and the choice which page is the shop, contact, catering and so on.

## Lines this part must finish

From [coverage.md](../001-nextjs-shop/coverage.md):

- `FR-057`, `SC-007`, live value `Pages`
- `Shop, company, opening hours, services and pages`: `404 Error Title`, `404 Error Description`, `Pages`, `Product Overview Page`, `Menupagina`, `Winkelpagina`, `Pagina Over ons`, `Contactpagina`, `Cateringpagina`, `Kennisbank pagina`, `Cookiebeleid`
- Page blocks: `Accordion`, `Company details`, `Counter`, `Hero header compact`, `Image grid`, `Knowledge base`, `Latest articles`, `Ordering facts`, `Photo gallery`, `Shop hero`, `Slider quote`, `Split content`, `Split icon`
- `Anchor of every block`
- `WhatsApp as a way to contact, in the footer and on Contact`
- `In articles: dish names become links by themselves, up to 4 matching dishes below, a catering invitation on the chosen article`

FR-057 also names the menu book and the six menu designs. Their screens are made by P11 and P24; this part looks after the whole and finishes the line when all pages of the table in the plan are approved.

## Scenarios

### 1. Home page

1. **Given** a phone, **When** the home page opens, **Then** the first favourite dish shows with name, text, price, photo and "Bestellen", without waiting for a script.
2. **Given** the dishes are on screen, **When** the visitor scrolls, **Then** the next dish of the group follows, and after the last one the shop comes from behind with round corners.
3. **Given** a category is chosen, **When** its dishes appear, **Then** at most 6 dishes with a photo show, a screen reader hears the name and "1 van 6", and the browser stays at the same place.
4. **Given** the visitor swipes, uses the arrows, the dots or the keyboard, **When** the dish changes, **Then** the scroll place changes along, so scrolling on goes to the right dish.
5. **Given** reduced motion or no scripts, **When** the page is read, **Then** the first six favourites and all parts below stand under each other in the normal way. Without scripts the other categories are links to their own pages.
6. **Given** the shop closes in the evening, **When** the page is open, **Then** the title of the shop part changes by itself.

### 2. The shop, about us and contact

1. **Given** the page "Winkel", **When** a department is clicked, **Then** it opens with its text and link, the other ones fold, and the focus stands on its name.
2. **Given** "Over ons" with exactly three photos, **When** it is shown, **Then** they stand as a collage; with another number they are a sliding row.
3. **Given** Contact, **When** it opens, **Then** phone, WhatsApp, email and route are four large links with a drawing. A channel that is not filled in the settings is left out.
4. **Given** Contact on a phone, **When** WhatsApp is tapped, **Then** WhatsApp opens with the shop's number.
5. **Given** the visitor has not allowed the map, **When** a part with a map is shown, **Then** the map's own question stands there (P26) and address and route work without it.

### 3. Catering

1. **Given** the opening of Catering, **When** date and number of people are filled and "Catering aanvragen" is clicked, **Then** the page goes to the request form and both are filled there.
2. **Given** the owner wrote three sentences at the form, **When** the page is shown, **Then** sentences 1 and 2 become the first two steps of "Zo werkt het", with a phone and a chat drawing; step 3 is made by the shop, with a bag: "Je haalt je bestelling op bij `<winkel>`, `<straat>` in `<plaats>`."; and sentence 3 stands as the text at the form. With another number all sentences stand as normal text.
3. **Given** a dish with advice whose dish no longer exists, **When** the page is shown, **Then** that dish is left out.
4. **Given** the visitor scrolls, **When** the form is not in view, **Then** the bar shows "Catering aanvragen" and "Bel ons" in place of the order bar.

### 4. Articles

1. **Given** Kennisbank, **When** a topic is chosen or a word is typed, **Then** the list, the number and the address change, and the back button gives the former list.
2. **Given** an article with a bullet list that names a dish of two or more words, **When** it is shown, **Then** that name is a link to the dish. Numbered lists, headings and names that are links already stay as they are.
3. **Given** an article that links to dishes or categories, **When** its end is reached, **Then** up to 4 dishes show with price and order button: first the linked dishes, then the best sold ones of the linked categories in turn.
4. **Given** the article chosen on the catering form, **When** its end is reached, **Then** "Eten voor een groep?" leads to the request form, without dishes.
5. **Given** an article with three or more headings, **When** it is read, **Then** the contents list follows the reading and a line on top shows how far one is.
6. **Given** an article that was changed on another day than it was published, **When** it opens, **Then** "Bijgewerkt op" shows with the date.

### 5. Owner

1. **Given** a new page with any of the blocks, **When** it is published, **Then** each block has a good look without help of a developer, also a block that has no place in that page's own design.
2. **Given** another page is chosen as "Contactpagina", **When** it is saved, **Then** that page gets the design of Contact, and all links to Contact go there.
3. **Given** a changed text, photo or order of blocks, **When** the owner looks at the preview, **Then** the page beside the form shows it.
4. **Given** the 404 title and text are changed, **When** an unknown address is opened, **Then** the new texts show.

### 6. Pages that are not there or are closed

1. **Given** an unknown address, **When** it is opened, **Then** the answer is 404 with the sliced dish between two fours, a search field and the categories.
2. **Given** the dish on the 404 page, **When** a slice is taken with mouse, finger or keyboard, **Then** the rest is said out loud ("Nog 5 punten pizza"), and after the last one the next dish rolls in: pizza, Turkse pizza, baklava.
3. **Given** a page behind a password, **When** a wrong word is sent, **Then** the sign says "Dit wachtwoord klopt niet. Probeer het opnieuw." and nothing of the page is in the answer.
4. **Given** a part of a page breaks, **When** the visitor sees it, **Then** they read one sentence in Dutch with "Opnieuw proberen" and the phone number, and the frame still works.

## Edge cases

| Case | What happens |
| --- | --- |
| A block without its needed content (no questions, no quotes, no photos) | The part is left out, also its title |
| Home page misses a needed block | The page shows its blocks in the plain way and the error goes to Sentry |
| A favourite dish is off, gone or has no photo | It is skipped. No favourites left: that group is left out |
| Two blocks of the same kind on a page | The first one takes its place in the design, the next ones stand below in order |
| A block on the home page that its design does not use | Not shown, as today; the owner reads so in the preview |
| A category that may not show on the home page | It is not in the row; several kinds of pizza are one button |
| No row about Google in the figures | The stars and number on the home page are left out |
| A quote without text, or with emoji | Skipped; emoji are not shown on the home page |
| Fewer dish photos chosen than asked | The menu opening shows what is chosen; none: no photos |
| A page number that is too high | The last page |
| A topic without articles | Not offered. Its old address goes to the articles with that topic chosen, which shows the empty state |
| The search service gives no answer | Kennisbank says so and keeps topics and pages working |
| Company data or hours missing | That line is left out |
| A page is unpublished | 404, and its links in menus are left out |
| A long title | Letters get smaller until the longest word fits (P05) |

## Out of this part

Dishes, order page, menu card and packages (P11), cart and welcome page (P12), checkout (P13), account (P14), search page (P15), forms (P22), menu board and designs (P24), titles for Google, structured data, sitemap and news feed (P25), cookies, map and measuring (P26), the texts of the two legal pages (P29), and all other texts, which the move brings (P30).
