import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PretendServer, type Result } from './programs.ts';

const COPY_IN_LIST = `printf '%s' '[{"backup":[{"label":"invented"}]}]'`;
const RESTORE = `
case "$*" in
    *info*) ${COPY_IN_LIST} ;;
    *restore*) printf 'copy' >"$PGDATA/PG_VERSION" ;;
esac`;
const BROKEN_RESTORE = `
case "$*" in
    *info*) ${COPY_IN_LIST} ;;
    *restore*) printf 'half' >"$PGDATA/half"; exit 1 ;;
esac`;

let server: PretendServer;
let data: string;
let restores: string;

function start(settings: Readonly<Record<string, string>> = {}): Result {
    return server.run('start.sh', ['postgres'], {
        COPIES_FOLDER: join(server.folder, 'copies'),
        COPIES_KEY: Buffer.from('invented key').toString('base64'),
        COPIES_KNOWN_HOSTS: 'copies.example.test invented',
        MEDUSA_DATABASE_PASSWORD: 'invented',
        MONITOR_DATABASE_PASSWORD: 'invented',
        PAYLOAD_DATABASE_PASSWORD: 'invented',
        PGBACKREST_REPO1_CIPHER_PASS: 'invented',
        PGBACKREST_REPO1_PATH: '/invented',
        PGBACKREST_REPO1_SFTP_HOST: 'copies.example.test',
        PGBACKREST_REPO1_SFTP_HOST_USER: 'invented',
        PGDATA: data,
        POSTGRES_PASSWORD: 'invented',
        RESTIC_PASSWORD: 'invented',
        RESTIC_REPOSITORY: '/invented',
        ...settings,
    });
}

function fillDisk(): void {
    mkdirSync(data, { recursive: true });
    writeFileSync(join(data, 'PG_VERSION'), 'live');
}

function version(): string {
    return readFileSync(join(data, 'PG_VERSION'), 'utf8');
}

function restoreCount(): number {
    return server.calls().filter((call) => /^pgbackrest .*restore$/.test(call)).length;
}

function hasStarted(): boolean {
    return server.calls().includes('docker-entrypoint.sh postgres');
}

function replacedFolders(): readonly string[] {
    return readdirSync(restores).filter((name) => name.startsWith('replaced-'));
}

beforeEach(() => {
    server = new PretendServer({
        'chown': '',
        'df': 'printf "Avail\\n%s\\n" 9000000000000',
        'du': 'printf "1000\\t%s\\n" "$3"',
        'docker-entrypoint.sh': '',
        'gosu': 'shift\nexec "$@"',
        'pgbackrest': RESTORE,
        'psql': 'cat >/dev/null\necho t',
    });
    data = join(server.folder, 'disk/18/docker');
    restores = join(server.folder, 'disk/restores');
    mkdirSync(join(server.folder, 'disk'));
});

afterEach(() => {
    server.remove();
});

describe('start.sh', () => {
    it('leaves the data alone without a wish', () => {
        fillDisk();
        expect(start().status).toBe(0);
        expect(version()).toBe('live');
        expect(server.calls().some((call) => call.startsWith('pgbackrest'))).toBe(false);
        expect(hasStarted()).toBe(true);
    });

    it('names a missing setting and does not start', () => {
        const result = start({ RESTIC_PASSWORD: '' });
        expect(result.status).toBe(1);
        expect(result.errors).toContain('RESTIC_PASSWORD');
        expect(hasStarted()).toBe(false);
    });

    it('puts the newest copy back on an empty disk', () => {
        expect(start({ RESTORE_ID: 'first' }).status).toBe(0);
        expect(version()).toBe('copy');
        expect(server.calls()).toContain('pgbackrest restore');
        expect(hasStarted()).toBe(true);
    });

    it('puts a moment back', () => {
        start({ RESTORE_ID: 'first', RESTORE_TO: '2027-01-09 21:30:00+01' });
        expect(server.calls()).toContain(
            'pgbackrest --type=time --target=2027-01-09 21:30:00+01 --target-action=promote restore',
        );
    });

    it('does nothing the second time with the same id', () => {
        start({ RESTORE_ID: 'first' });
        writeFileSync(join(data, 'PG_VERSION'), 'new orders');
        const again = start({ RESTORE_ID: 'first', RESTORE_REPLACES_DATA: 'yes' });
        expect(again.status).toBe(0);
        expect(version()).toBe('new orders');
        expect(restoreCount()).toBe(1);
    });

    it('refuses to replace data without the clear word', () => {
        fillDisk();
        const result = start({ RESTORE_ID: 'first' });
        expect(result.status).toBe(1);
        expect(result.errors).toContain('RESTORE_REPLACES_DATA');
        expect(version()).toBe('live');
        expect(restoreCount()).toBe(0);
        expect(hasStarted()).toBe(false);
    });

    it('moves the old data aside and keeps it', () => {
        fillDisk();
        expect(start({ RESTORE_ID: 'first', RESTORE_REPLACES_DATA: 'yes' }).status).toBe(0);
        expect(version()).toBe('copy');
        const [replaced = ''] = replacedFolders();
        expect(readFileSync(join(restores, replaced, 'PG_VERSION'), 'utf8')).toBe('live');
    });

    it('changes nothing when no copy can be read', () => {
        fillDisk();
        server.write('pgbackrest', `printf '%s' '[{"backup":[]}]'`);
        const result = start({ RESTORE_ID: 'first', RESTORE_REPLACES_DATA: 'yes' });
        expect(result.status).toBe(1);
        expect(version()).toBe('live');
        expect(hasStarted()).toBe(false);
    });

    it('changes nothing when the copy does not fit next to the old files', () => {
        fillDisk();
        server.write('df', 'printf "Avail\\n%s\\n" 2000');
        const result = start({ RESTORE_ID: 'first', RESTORE_REPLACES_DATA: 'yes' });
        expect(result.status).toBe(1);
        expect(result.errors).toContain('no room');
        expect(version()).toBe('live');
        expect(restoreCount()).toBe(0);
    });

    it('is not healthy before the passwords of the settings are set', () => {
        const copies = join(server.folder, 'copies');
        server.write('pg_isready', '');
        const isHealthy = () => server.run('health.sh', [], { COPIES_FOLDER: copies }).status === 0;
        expect(isHealthy()).toBe(false);
        expect(start({ RESTORE_ID: 'first' }).status).toBe(0);
        expect(server.calls().filter((call) => call.startsWith('psql'))).toHaveLength(2);
        expect(isHealthy()).toBe(true);
    });

    it('waits until every change was put back before it sets passwords', () => {
        const asked = join(server.folder, 'asked');
        server.write('sleep', '');
        server.write(
            'psql',
            `cat >/dev/null\n[ -e "${asked}" ] && echo t || echo f\ntouch "${asked}"`,
        );
        expect(start().status).toBe(0);
        expect(server.calls().filter((call) => call.startsWith('psql'))).toHaveLength(3);
    });

    it('goes on after a restore that stopped halfway', () => {
        fillDisk();
        server.write('pgbackrest', BROKEN_RESTORE);
        expect(start({ RESTORE_ID: 'first', RESTORE_REPLACES_DATA: 'yes' }).status).toBe(1);
        expect(hasStarted()).toBe(false);

        expect(start().status).toBe(1);
        expect(hasStarted()).toBe(false);

        server.write('pgbackrest', RESTORE);
        expect(start({ RESTORE_ID: 'first' }).status).toBe(0);
        expect(version()).toBe('copy');
        expect(existsSync(join(data, 'half'))).toBe(false);
        expect(replacedFolders()).toHaveLength(1);
    });

    it.each(['../first', 'first second'])('refuses the id %s', (id) => {
        expect(start({ RESTORE_ID: id }).status).toBe(1);
        expect(restoreCount()).toBe(0);
    });

    it('refuses a moment without a time zone', () => {
        expect(start({ RESTORE_ID: 'first', RESTORE_TO: '2027-01-09 21:30:00' }).status).toBe(1);
        expect(restoreCount()).toBe(0);
    });
});
