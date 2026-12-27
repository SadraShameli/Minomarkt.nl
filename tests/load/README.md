# Load tests

`shop.js` is the base. Each part puts its own script next to it, `<name>.js` or `<name>.ts`, with only its own steps:

```js
import { forEachPerson, optionsFor } from './shop.js';

export { setup } from './shop.js';

export const options = optionsFor();

export default forEachPerson((shop, person) => {
    const menu = shop.read('menu', '/menu').json();
    shop.send('new cart', '/cart', { body: {}, expected: [200, 201] });
});
```

## What the base does

| Part                                                  | Does                                                                                                                                                                                                                                      |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `forEachPerson(steps)`                                | 50 people start at the same moment. Each one has an own address, because the shop counts attempts per visitor                                                                                                                             |
| `shop.read`, `shop.send`                              | Ask an address under `/store/shop` with the keys of the site. The first text is the name in the result. `expected` lists the answers that are right: a refusal, such as the last place that is gone, is an answer too, so name its number |
| `optionsFor({ people, rounds, longest, thresholds })` | Other numbers, and own limits such as `{ http_req_duration: ['p(95)<320'] }`                                                                                                                                                              |

## When a run is red

One of these is enough, and k6 then ends with code 99:

- an answer that was not expected;
- a server error, or no answer;
- a person who did not finish every round, also when nobody started;
- an own limit that was passed.

What k6 cannot see, such as a lost order or a time that is too full, is counted afterwards in the database. P02's `check-after.ts` does that.

## Before a run

Needed: k6 1.0 or newer. It is one program without Node.js, and it reads `.ts` files itself. The shop runs with `bun run local`; the base refuses the mode `live`.

`bun run test:load tests/load/<name>.js` gives k6 the settings of `.env.local`. Nothing else runs on the computer at that moment.
