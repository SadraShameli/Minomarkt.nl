# Running the shop

## The current shop

The WordPress shop stays live until the switch. Its deploy, `.github/workflows/deploy-theme.yml`, starts by hand or by a push to `release`. Work on the new shop must never start it, and must never reach the old server.

Two lists in that file take care of this:

- `paths-ignore`: a push that changes only these paths starts no deploy.
- The filters of the step "Deploy theme to server" that start with `H` (hide): these paths are never copied to the server, also when another change starts a deploy. A hidden path that is on the server already is removed there.

### What the new shop uses

| Folder or file in the root | Holds | Starts no deploy | Stays off the server |
| --- | --- | --- | --- |
| `shop/` | The whole new shop | `'shop/**'` | `H /shop/` |
| `specs/` | Specs, plans, contracts and tasks | `'specs/**'` | `H /specs/` |
| `.github/` | `shop-images.yml`, `secret-search.yml`, `shop-release.yml` | `'.github/**'` | `H /.github/` |
| `.agents/` | Skills for the agents | `'.agents/**'` | `H /.agents/` |
| `.claude/` | Settings, the hook and the lock while building | `'.claude/**'` | `H /.claude/` |
| `.specify/` | Templates, scripts and the constitution | `'.specify/**'` | `H /.specify/` |
| `docs/` | Notes in which private figures were removed | `'docs/**'` | `H /docs/` |
| `CLAUDE.md` | The owner's hard rules | `'CLAUDE.md'` | `H /CLAUDE.md` |

### Rules

1. Everything of the new shop stands in `shop/`. Only its workflows stand in `.github/workflows/`.
2. No other file or folder is made in the root, and no other one is changed for the new shop. That also counts for `.gitignore`, `.env.example`, `package.json`, `bun.lockb`, `tsconfig.json`, `README.md` and `tests/`: a change in one of these starts a deploy. The new shop has its own ones in `shop/`.
3. When a new root path is really needed, both lists get it first, in a pull request of its own that changes only `.github/`.
4. A change in a file of the current shop is an emergency change. It gets its own branch from `release`, and the owner's word.

### What a push does

| Push to `release` | What happens |
| --- | --- |
| Only paths of the table | No deploy |
| One other file among them | The whole deploy starts and closes the current shop for some minutes. The paths of the table still stay off the server |
| More than 1,000 commits at once | The deploy always starts, whatever changed. GitHub then does not look at the paths |
| A change so large that GitHub cannot compare it in time | The same: the deploy always starts |
| More than 3,000 changed files | GitHub looks only at the first 3,000. A change of the current shop after those can be missed, and then no deploy starts |
| The button "Run workflow" | The deploy always starts. It does not look at the paths |

The limits are those of [GitHub's documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax), read on 26 December 2026.

### Before a merge to `release`

1. `git fetch origin release`
2. `git show origin/release:.github/workflows/deploy-theme.yml` shows `paths-ignore` with the eight lines of the table. When it does not, the pull request must bring that change of `deploy-theme.yml` itself, because GitHub reads the workflow from the commit that is pushed. Without it every merge deploys.
3. `git diff --name-only origin/release...HEAD` shows only paths of the table.
4. `git rev-list --count origin/release..HEAD` stays under 1,000.

When one of these is not so, the merge is a deploy of the current shop and needs the owner's word. The merge of the whole new shop comes only after the start by a push was taken out of `deploy-theme.yml`, on the evening of the switch.
