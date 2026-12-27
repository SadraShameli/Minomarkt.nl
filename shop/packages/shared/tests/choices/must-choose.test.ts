import { expect, it } from 'vitest';

import { mustChoose } from '@minomarkt/shared/choices/must-choose';

it.each([
    [[], false],
    [[false, false], false],
    [[false, true], true],
])('with groups that are required %o it is %o', (groups, expected) => {
    expect(
        mustChoose({ choiceGroups: groups.map((required) => ({ required })) }),
    ).toBe(expected);
});
