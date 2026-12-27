import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import cli from '~/cli/index';

const STARTED_BY_MEDUSA = ['bun', 'medusa', 'exec', './src/cli/index.ts', '--'];
const { argv } = process;

beforeEach(() => {
    process.exitCode = 0;
});

afterEach(() => {
    process.argv = argv;
    process.exitCode = 0;
    vi.restoreAllMocks();
});

it('stops at an unknown flag of a command, without its value', async () => {
    const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    process.argv = [
        ...STARTED_BY_MEDUSA,
        'jobs',
        'run',
        '--name',
        'clean-up',
        '--confrim=secret',
    ];
    await cli();
    const output = write.mock.calls.map(([text]) => String(text)).join('');
    expect(process.exitCode).toBe(1);
    expect(output).toContain('Unknown flag --confrim for "cli jobs run"');
    expect(output).toContain('--confirm');
    expect(output).not.toContain('secret');
});
