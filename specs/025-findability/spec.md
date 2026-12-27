# P25 Being Found

This file repeats no rule. Where it is shorter than the overall spec, the overall spec counts.

## What it does

**For visitors:** every address of the shop opens its page at once. A former address does not exist: not of the old shop, and not after a rename (C88). A shared link shows a title, a text and a photo.

**For Google and AI services:** titles, descriptions, structured data, sitemap, robots file, news feed and a text summary, always from the current content.

**For the owner:** beside every field for an address stands that links to the old one stop working after a change.

## Scenarios

### Addresses

1. **Given** an address in the sitemap, **When** it is opened, **Then** it gives the page itself, without a redirect.
2. **Given** an address without its slash, in capitals or with double slashes, **When** it is opened, **Then** one step leads to the right one, with everything behind the question mark.
3. **Given** a category, dish, package, page, article or term that gets another address, **When** the owner saves, **Then** the new address opens within one minute and the old one answers 404, in every language.
4. **Given** an address that does not exist, **When** it is opened, **Then** the answer is a real 404.
5. **Given** `/.well-known/change-password`, **When** a password program opens it, **Then** it comes at the page where the customer changes the password.

### Google and sharing

6. **Given** any public page, **When** its source is read, **Then** it has one title, one description, one fixed address (canonical), and a title, text and photo for social media.
7. **Given** a page of which the owner filled in the search title or description, **When** it is opened, **Then** exactly that text is used.
8. **Given** a dish without own search texts, **When** it is opened, **Then** title and description are made by the rules of today.
9. **Given** search results, an allergen, ingredient or diet page, a page with a password, or a preview, **When** a search engine reads it, **Then** it is told not to keep it.
10. **Given** the sitemap, **When** it is read, **Then** it has all public pages, articles, packages, dishes, categories and tags with their date and photos, and no cart, checkout, account, search, term, draft or closed page.
11. **Given** a dish that is sold out, off, or a preorder that is closed, **When** Google reads it, **Then** the structured data says so.
12. **Given** any type of page, **When** Google's check runs, **Then** the structured data has no error, and it says nothing that the visitor cannot see.
13. **Given** the news feed, **When** a reader opens it, **Then** it has the published articles, newest first, with title, address, date, summary and photo.
14. **Given** `/llms.txt`, **When** it is read, **Then** it has the practical facts, the menu, the categories and the articles of this moment.
15. **Given** a test version of the shop, **When** a search engine finds it, **Then** nothing of it is kept.

## Edge cases

- A page of Payload and a dish get the same address: P06 refuses it, because fixed addresses such as `/gerecht/` are taken.
- Someone sends thousands of invented addresses: nothing is stored, and the list of addresses is asked again at most once a second.
- Medusa or Payload gives no answer: known addresses keep working from memory. Nothing gives a 404 because of a fault.
- A dish has no photo: its own social picture is left out and the standard one of the shop is used.
- The feed holds the articles.
- The shop's name, address or hours change: titles, structured data and `/llms.txt` follow by themselves.

## Own code, and why

| Own code                  | Searched                                                                                                 | Why not ready                                                 |
| ------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Lookup in the proxy       | Next.js guide "Managing redirects at scale"; Payload's website template, which redirects inside the page | The guide expects a fixed file; the template decides too late |
| Structured data           | next-seo (refused)                                                                                       | The nodes describe this shop                                  |
