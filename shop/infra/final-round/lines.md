# Lines for the Final Round

What only a run can prove, one row per line from the reports of the agents. The lead adds them. The round shows each row as a step for a person, and `bun run final-round --done line-<number> "what you saw"` ticks it. A number is used once and never again. Write no `|` in a text: the round then refuses to start.

| Number | From | Do | Must come out |
| --- | --- | --- | --- |
| 1 | P28 | Start the round with `FINAL_ROUND_MACHINES=mac` and look at the memory during the first shop | One run at a time, the process tree below 7 GB, and at least a quarter of the memory free |
| 2 | P28 | Start the round with `FINAL_ROUND_MACHINES=pc,mac` | The code stands on the PC, its results and logs come back in `.local/final-round`, and nothing went to the server |
| 3 | P28 | Stop the round with Ctrl+C while a shop runs, on both machines | No program and no container of the round is left |
| 4 | P28 | Look at the step `images` on the Mac | Both images are built within the memory of the builder, for the processor of the Mac |
| 5 | P28 | During `speed`, look with `docker inspect` whether a container was ended for its memory (`OOMKilled`) | None. The limits here are lower than on the server, so an ended container says that a limit in `image.yaml` or `compose.yaml` is too low, not that the live shop is too small |
| 6 | P28 | On the PC, pay with the pretend Mollie in the shop of the round | The containers reach the pretend Mollie and Telegram through the bridge, and the order is paid |
