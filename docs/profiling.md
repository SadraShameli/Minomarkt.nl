# What is slow

Two steps: which page, then which function. Both on a local shop, never on the live one. What was slow in the live shop stands in its [Grafana](../specs/033-telemetry/spec.md).

## Which page

```sh
bun run profile
```

Asks the running shop for one page of every kind in its sitemap, and for the cart, checkout, account and search, each ten times with a cart of its own. The slowest stands first.

| Column              | Is                                                                                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `cache`             | What Next.js says of the page: `HIT` or `STALE` from memory, `MISS` made and kept, `in parts` a start from memory and the rest made, `-` made for this visit |
| `coldFirst`, `cold` | The first time, in a browser: until the first and until the last byte, in milliseconds                                                                       |
| `first`             | After that: until the first byte, the middle of all times                                                                                                    |
| `median`, `p95`     | Until the last byte: the middle one, and the slowest of 20                                                                                                   |
| `coldLCP`, `LCP`    | Until the largest part of the page stands on the screen of a phone, with a processor four times as slow as this one: the first time, and the middle of five  |
| `kB`                | Size of the page before it is packed                                                                                                                         |

| Option               | Does                                              |
| -------------------- | ------------------------------------------------- |
| `--all`              | Every page of the sitemap instead of one per kind |
| `--only=/pakketten/` | Only addresses with this text                     |
| `--rounds=50`        | How often each page is asked                      |
| `--together=10`      | How many visitors ask at the same moment          |

`bun run dev` makes every page slower than it is for customers. Only a built site (`bun run build`, then `bun run --cwd=apps/web start`) gives times that count.

**Comparing two versions.** Start each built site afresh, on the same data, and ask nothing of it before: `coldFirst`, `cold` and `coldLCP` are only true for the first run after a start. The command asks whatever runs at `SITE_ADDRESS`, so one checkout can measure both.

How many orders the shop can take at once is another question: `tests/load`, in [testing.md](testing.md).

## Which function

Bun has a profiler. Put this in front of the command that starts a program:

```sh
BUN_OPTIONS="--cpu-prof-md --cpu-prof --cpu-prof-dir=$PWD/.local/profile" bun run dev:web
```

Run `bun run profile`, then stop the program with Ctrl+C: it writes its profile when it ends. The `.md` file names the slowest functions; the `.cpuprofile` file opens in the Performance panel of Chrome. `dev:medusa` works the same way, and `--heap-prof-md` shows what fills the memory.
