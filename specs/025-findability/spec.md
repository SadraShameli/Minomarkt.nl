# P25 Being Found

This file repeats no rule. Where it is shorter than the overall spec, the overall spec counts.

## What it does

**For visitors:** every address of the shop opens its page at once, and one that staff renamed goes there in one step. Nothing leads from an address of the old shop (C88). A shared link shows a title, a text and a photo.

**For Google and AI services:** titles, descriptions, structured data, sitemap, robots file, news feed and a text summary, always from the current content.

**For the owner:** a renamed page, article, dish, package, category or term redirects by itself. Addresses that were not found stand in a list, with one button to make a redirect.

## Scenarios

### Addresses

1. **Given** an address in the sitemap, **When** it is opened, **Then** it gives the page itself, without a redirect.
2. **Given** a renamed address without a slash at the end that also has a redirect, **When** it is opened, **Then** there is still one step and not two.
3. **Given** a page that was renamed twice, **When** the first address is opened, **Then** it goes to the newest address in one step.
4. **Given** a category, dish, package, article or term that gets another address, **When** the owner saves, **Then** the old address redirects within one minute, without anyone making a redirect.
5. **Given** a redirect from an address, **When** a new page is published on that address, **Then** the page is shown and the redirect is off.
6. **Given** a redirect to a page that is a draft or gone, **When** it is opened, **Then** the visitor gets the error page and not a redirect to nothing.
7. **Given** a redirect that would lead back to itself, **When** the owner saves it, **Then** it is refused.
8. **Given** an address with a question mark part, such as `utm_` parts or an old filter, **When** it redirects, **Then** that part is kept.
9. **Given** an address that does not exist, **When** it is opened, **Then** the answer is a real 404, and the owner sees the address in the list with the number of times.
10. **Given** an address that attackers try, such as a folder of another program, **When** it is opened, **Then** the visitor gets the error page and the owner's list of unknown addresses does not name it.
11. **Given** `/.well-known/change-password`, **When** a password program opens it, **Then** it comes at the page where the customer changes the password.

### Google and sharing

12. **Given** any public page, **When** its source is read, **Then** it has one title, one description, one fixed address (canonical), and a title, text and photo for social media.
13. **Given** a page of which the owner filled in the search title or description, **When** it is opened, **Then** exactly that text is used.
14. **Given** a dish without own search texts, **When** it is opened, **Then** title and description are made by the rules of today.
15. **Given** search results, an allergen, ingredient or diet page, a page with a password, or a preview, **When** a search engine reads it, **Then** it is told not to keep it.
16. **Given** the sitemap, **When** it is read, **Then** it has all public pages, articles, packages, dishes, categories and tags with their date and photos, and no cart, checkout, account, search, term, draft or closed page.
17. **Given** a dish that is sold out, off, or a preorder that is closed, **When** Google reads it, **Then** the structured data says so.
18. **Given** any type of page, **When** Google's check runs, **Then** the structured data has no error, and it says nothing that the visitor cannot see.
19. **Given** the news feed, **When** a reader opens it, **Then** it has the published articles, newest first, with title, address, date, summary and photo.
20. **Given** `/llms.txt`, **When** it is read, **Then** it has the practical facts, the menu, the categories and the articles of this moment.
21. **Given** a test version of the shop, **When** a search engine finds it, **Then** nothing of it is kept.

## Edge cases

- Capitals, encoded letters and double slashes in a renamed address: they find the same page, still in one step.
- The owner made a redirect from an address, and a page is renamed away from it: the redirect made by a person wins.
- A page of Payload and a dish get the same address: P06 refuses it, because fixed addresses such as `/gerecht/` are taken.
- Someone sends thousands of invented addresses: the list stays small, and the shop stays fast.
- An unknown address holds a key or an email address after the question mark: that part is never stored.
- Medusa or Payload gives no answer: known addresses keep working from memory. Nothing gives a 404 because of a fault.
- A dish has no photo: its own social picture is left out and the standard one of the shop is used.
- The feed holds the articles.
- The shop's name, address or hours change: titles, structured data and `/llms.txt` follow by themselves.

## Own code, and why

| Own code                  | Searched                                                                                                 | Why not ready                                                 |
| ------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Lookup in the proxy       | Next.js guide "Managing redirects at scale"; Payload's website template, which redirects inside the page | The guide expects a fixed file; the template decides too late |
| Redirect after a rename   | "payload redirect rename", "medusa handle redirect": nothing established                                 |                                                               |
| List of unknown addresses | "payload 404 log": nothing                                                                               |                                                               |
| Structured data           | next-seo (refused)                                                                                       | The nodes describe this shop                                  |
