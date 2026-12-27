import { mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PretendServer, type Result } from './programs.ts';

const EARLIER_COPY = 'case "$1" in snapshots) echo \'[{"id":"invented"}]\' ;; esac';

let server: PretendServer;
let photos: string;

function run(...words: readonly string[]): Result {
    return server.run('photos.sh', words, {
        COPIES_FOLDER: server.folder,
        PHOTOS_FOLDER: photos,
    });
}

function resticCalls(): readonly string[] {
    return server.calls().filter((call) => call.startsWith('restic'));
}

function setHour(hour: string): void {
    server.write('date', `echo ${hour}`);
}

beforeEach(() => {
    server = new PretendServer({
        flock: 'while [ "$1" != "$COPIES_FOLDER/lock" ]; do shift; done\nshift\nexec bash "$@"',
        mountpoint: '',
        restic: EARLIER_COPY,
    });
    setHour('12');
    photos = join(server.folder, 'photos');
    mkdirSync(photos);
    writeFileSync(join(photos, 'invented.jpg'), 'invented');
});

afterEach(() => {
    server.remove();
});

describe('photos.sh save', () => {
    it('saves without removing during the day', () => {
        expect(run('save').status).toBe(0);
        expect(resticCalls()).toContain('restic backup .');
        expect(resticCalls().some((call) => call.startsWith('restic forget'))).toBe(false);
    });

    it('removes old copies once a day', () => {
        setHour('03');
        expect(run('save').status).toBe(0);
        expect(resticCalls().slice(-3)).toEqual([
            'restic backup .',
            'restic forget --keep-within 30d --prune --max-unused 0',
            'restic check',
        ]);
    });

    it.each([1, 3])('removes nothing after a copy that ended with %s', (status) => {
        setHour('03');
        server.write('restic', `[ "$1" != backup ] || exit ${status}`);
        expect(run('save').status).toBe(status);
        expect(resticCalls().some((call) => call.startsWith('restic forget'))).toBe(false);
    });

    it('makes the store the first time', () => {
        server.write('restic', '[ "$1" != cat ] || exit 10');
        expect(run('save').status).toBe(0);
        expect(resticCalls()).toContain('restic init');
    });

    it('never makes a store after a wrong passphrase', () => {
        server.write('restic', '[ "$1" != cat ] || exit 12');
        expect(run('save').status).toBe(12);
        expect(resticCalls()).toEqual(['restic cat config']);
    });

    it('refuses an empty disk when an earlier copy has photos', () => {
        photos = join(server.folder, 'empty');
        mkdirSync(photos);
        expect(run('save').status).toBe(1);
        expect(resticCalls()).not.toContain('restic backup .');
    });

    it('ends well on a new place without a photo or a copy', () => {
        photos = join(server.folder, 'empty');
        mkdirSync(photos);
        server.write('restic', 'case "$1" in snapshots) echo "[]" ;; esac');
        expect(run('save').status).toBe(0);
        expect(resticCalls()).not.toContain('restic backup .');
    });

    it('refuses a disk that is not there', () => {
        server.write('mountpoint', 'exit 1');
        expect(run('save').status).toBe(1);
        expect(resticCalls()).toEqual([]);
    });
});

describe('photos.sh put-back', () => {
    it('puts the newest copy back in its own place', () => {
        expect(run('put-back').status).toBe(0);
        expect(resticCalls()).toEqual([`restic restore latest --target ${photos}`]);
    });
});

describe('photos.sh try-out', () => {
    const LONG_AGO = new Date('2027-01-01T00:00:00.000Z');
    let scratch: string;

    function giveBack(name: string, content: string): void {
        server.write(
            'restic',
            `case "$1" in
    snapshots) echo '[{"id":"invented"}]' ;;
    restore) mkdir -p "$4" && printf '%s' '${content}' >"$4/${name}" ;;
esac`,
        );
    }

    beforeEach(() => {
        scratch = join(server.folder, 'scratch');
        utimesSync(join(photos, 'invented.jpg'), LONG_AGO, LONG_AGO);
    });

    it('is good when the copy holds the same photos', () => {
        giveBack('invented.jpg', 'invented');
        expect(run('try-out', scratch).status).toBe(0);
        expect(resticCalls()).toContain(`restic restore latest --target ${scratch}`);
    });

    it.each([
        ['another content', 'invented.jpg', 'different'],
        ['another name', 'other.jpg', 'invented'],
    ])('fails on %s', (_, name, content) => {
        giveBack(name, content);
        const result = run('try-out', scratch);
        expect(result.status).toBe(1);
        expect(result.errors).toContain('1 photos');
    });

    it('does not ask for a photo that is newer than the copy', () => {
        giveBack('invented.jpg', 'invented');
        writeFileSync(join(photos, 'new.jpg'), 'new');
        expect(run('try-out', scratch).status).toBe(0);
    });
});

describe('photos.sh', () => {
    it('does nothing without a word', () => {
        expect(run().status).toBe(1);
        expect(resticCalls()).toEqual([]);
    });
});
