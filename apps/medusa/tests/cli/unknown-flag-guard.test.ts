import { expect, it } from 'vitest';

import { main } from '~/cli/index';
import { findUnknownFlag } from '~/cli/unknown-flag-guard';

it.each([
    [['jobs', 'run', '--name', 'clean-up', '--confrim'], '--confrim'],
    [['jobs', '--name', 'clean-up', 'run'], '--name'],
    [['--person', 'owner@example.test', 'refresh'], '--person'],
    [['refresh', 'confirm'], 'confirm'],
    [['jobs', 'run', '--name'], '--name'],
    [['points', 'correct', '--points', '-50'], '--points'],
    [['pickup', 'move', '--full=yes'], '--full'],
])('refuses %j', async (rawArgs, fault) => {
    expect(await findUnknownFlag(rawArgs, main)).toContain(fault);
});

it.each([
    [['points', 'correct', '--points=-50', '--dry-run']],
    [['availability', 'off', 'pizza', 'zon', '--confirm']],
    [['jobs', 'run', '--help']],
    [['--version']],
    [['jobs']],
    [['invented', '--flag']],
])('leaves %j to citty', async (rawArgs) => {
    expect(await findUnknownFlag(rawArgs, main)).toBeNull();
});
