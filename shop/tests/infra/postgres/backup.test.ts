import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PretendServer, type Result } from './programs.ts';

const DAY = 86_400;
const NOW = 100 * DAY;
const SUNDAY = 7;
const WEDNESDAY = 3;

let server: PretendServer;

function pretend(weekday: number, newestWholeCopy: number): void {
    server.write('date', `case "$*" in *%u) echo ${weekday} ;; *%s) echo ${NOW} ;; esac`);
    server.write('psql', `cat >/dev/null\necho ${newestWholeCopy}`);
}

function save(): Result {
    return server.run('backup.sh', [], { COPIES_FOLDER: server.folder });
}

beforeEach(() => {
    server = new PretendServer({
        flock: 'while [ "$1" != "$COPIES_FOLDER/lock" ]; do shift; done\nshift\nexec bash "$@"',
        gosu: 'shift\nexec "$@"',
        pgbackrest: '',
    });
});

afterEach(() => {
    server.remove();
});

describe('backup.sh', () => {
    it.each([
        ['the first copy', WEDNESDAY, 0, 'full'],
        ['a normal night', WEDNESDAY, NOW - 3 * DAY, 'incr'],
        ['Sunday', SUNDAY, NOW - 7 * DAY + 60, 'full'],
        ['a release later on Sunday', SUNDAY, NOW - DAY / 2, 'incr'],
        ['a Sunday that was missed', WEDNESDAY, NOW - 7 * DAY, 'full'],
    ])('chooses the kind for %s', (_, weekday, newest, kind) => {
        pretend(weekday, newest);
        expect(save().status).toBe(0);
        expect(server.calls().filter((call) => call.startsWith('pgbackrest'))).toEqual([
            'pgbackrest stanza-create',
            'pgbackrest check',
            `pgbackrest --type=${kind} backup`,
        ]);
    });

    it('fails when the second server does not answer', () => {
        pretend(WEDNESDAY, NOW - DAY);
        server.write('pgbackrest', 'exit 103');
        expect(save().status).toBe(103);
        expect(server.calls().some((call) => call.endsWith('backup'))).toBe(false);
    });

    it('tells that another copy is running', () => {
        server.write('flock', 'exit 75');
        expect(save().status).toBe(75);
        expect(server.calls().some((call) => call.startsWith('pgbackrest'))).toBe(false);
    });
});
