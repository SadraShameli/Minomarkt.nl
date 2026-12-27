# Search for secrets

This repository is public. gitleaks looks at every push, on this computer before it leaves and on GitHub after it. It names the file, the line and the kind, never the value.

| File                                  | What it is                                                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `gitleaks.toml`                       | The rules, on top of gitleaks' own rules for keys, and the exceptions                                         |
| `pre-push`                            | The search. It looks only at the commits that `origin` does not have yet, or with `--all-files` at every file |
| `install.ts`                          | Puts both in the git folder that all branches and worktrees share                                             |
| `.github/workflows/secret-search.yml` | The same search on GitHub                                                                                     |

## Install

```bash
brew install gitleaks
bun shop/infra/secrets/install.ts
```

Install again after every change of `gitleaks.toml` or `pre-push`: a push uses the installed copy. The installer stops when another `pre-push` hook is already there.

## Search all files

```bash
bash shop/infra/secrets/pre-push --all-files
```

It looks at every file of the last commit, plugins too, in about a minute, and ends with an error when it finds something. Files that are not committed yet do not count. Run it after a change of the rules and before going live.

## The private list

Real private values, such as names of servers and people, never stand in `gitleaks.toml`. They come from `SHOP_PRIVATE_WORDS`, one per line, large and small letters alike. The installer keeps the list in the shared git folder, readable only by you. On GitHub it is the repository secret with the same name. Without the list the search says so and uses the other rules.

```bash
SHOP_PRIVATE_WORDS="$(cat path/outside/the/repository.txt)" bun shop/infra/secrets/install.ts
```

## What each rule catches

Every example is invented.

| Rule                      | Example                                                                 |
| ------------------------- | ----------------------------------------------------------------------- |
| gitleaks' own rules       | A key of Mollie, Google, GitHub or Sentry, or a private key             |
| `private-network-address` | `100.101.102.103`                                                       |
| `private-network-name`    | `kassa.invented-name.ts.net`                                            |
| `internet-address`        | `45.67.89.123`                                                          |
| `internet-address-v6`     | `2a02:1234:5678::9`                                                     |
| `ssh-target`              | `ssh beheer@server.invented-name.nl`                                    |
| `ssh-host`                | The line `HostName server.invented-name.nl`                             |
| `dutch-phone-number`      | `06 98 76 54 32`                                                        |
| `email-address`           | `jan@invented-name.nl`                                                  |
| `export-file`             | A file called `shop.sql.gz`, `klanten.xlsx` or `orders-2026-12-26.json` |
| `database-export`         | `COPY public.customer (id, email) FROM stdin;` as a line                |
| `order-list`              | `ordernummer;naam;telefoon` as the first line of a table                |
| `turnover`                | `omzet december: € 1.234`                                               |
| `private-word`            | Every word of the private list                                          |

## Invented values that may be used

- Email: everything at `example.test`.
- Mobile phone: `06 12345678` and `06 00000000` to `06 00000099`, in every way of writing.
- Fixed line: `020 000 0000` to `020 000 9999`, in every way of writing. No number of Amsterdam starts with a zero after `020`.
- Keys: words that say so, such as `invented-key-of-this-test-only-1`.
- Internet addresses: `192.0.2.x`, `198.51.100.x`, `203.0.113.x` and `2001:db8::x`.

## When a push is refused

1. A real key: replace it at its service first.
2. Take the value out of the commit that holds it. A new commit on top still publishes the old one.
3. Not private after all: add an exception to `gitleaks.toml`, for one rule and as narrow as possible, with its reason in `description` and in the pull request. Then install again.

## Named exceptions in the current shop

These four places have been public for years, and the current shop is frozen until the new one replaces it. Each exception counts for one kind of value in one file, so anything else there is still found.

| Place                                    | What it is                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------------- |
| `composer.json`, line 8                  | Email address of the maker, as Composer asks for it                               |
| `docs/google-access.md`, lines 14 and 64 | Name of the account that programs use at Google. It opens nothing without its key |
| `docs/seo/google-presence.md`, line 35   | WhatsApp number that the shop itself shows on Google                              |

In the new shop only `apps/medusa/tests/api/limits/visitor.test.ts` has one: it tests how the address that a computer gives itself is shortened, so that form has to stand there.

## What it does not see

- Texts inside pictures, also SVG files, and inside PDF, Word and Excel files. Excel files are refused by their name.
- `gitleaks.toml` itself, `node_modules`, and the other paths in gitleaks' own list of exceptions.
- Messages of commits and names of branches.
- An internet address in the same line as a drawing, and phone numbers written with a loose digit.
