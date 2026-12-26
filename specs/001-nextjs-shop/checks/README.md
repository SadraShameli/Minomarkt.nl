# The check of every line (L017)

Every line of [coverage.md](../coverage.md) next to the code that does it. Nobody checks an own part.

## How to check a line

1. Read the whole line in its source: [spec.md](../spec.md) for a requirement, [inventory.md](../inventory.md) for the rest. What the line says in the current shop's code (`src/`, `views/`, `assets/`) decides, except where [differences.md](../differences.md) or [owner-constraints.md](../owner-constraints.md) says otherwise.
2. Find the code in `shop/` that does it, and follow it from its start (page, address, button, command, job) to its end. A type, a text or a test alone is not proof. Something that nothing calls is open.
3. Write one row: the line, the main file, and one of: `built`, `different on purpose` with the place where that is written, or `open` with what is missing.

## What to do with an open line

- Small and certain: repair it yourself, one commit per line with a test (written, not run), and write `built` with the commit.
- Large, or in a file another agent is changing: leave it `open` and describe exactly what is missing. The lead gives it out.
- Never call a line built because its task is ticked.

Each reader writes one file here, `coverage-<letter>.md`, and changes no other reader's file. Starting a shop needs a turn (`turn.sh`, see building.md); most lines can be judged by reading.
