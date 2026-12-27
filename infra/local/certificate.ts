import { X509Certificate } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { chmod, copyFile, readFile } from 'node:fs/promises';
import path from 'node:path';

import { keptFolder } from './kept.ts';

const DAY = 24 * 60 * 60 * 1000;
const NAMES = ['localhost', '127.0.0.1', '::1'];

interface Certificate {
    readonly cert: string;
    readonly key: string;
}

function files(): { cert: string; key: string; authority: string } {
    const folder = keptFolder('certificate');
    return {
        cert: path.join(folder, 'certificate.pem'),
        key: path.join(folder, 'key.pem'),
        authority: path.join(folder, 'authority.pem'),
    };
}

function isUsable(paths: ReturnType<typeof files>): boolean {
    if (!Object.values(paths).every((path) => existsSync(path))) {
        return false;
    }
    const { validTo } = new X509Certificate(readFileSync(paths.cert));
    return Date.parse(validTo) - Date.now() > DAY;
}

async function run(command: readonly string[]): Promise<string> {
    const program = Bun.spawn([...command], { stdout: 'pipe', stderr: 'pipe' });
    const [output, problem, code] = await Promise.all([
        new Response(program.stdout).text(),
        new Response(program.stderr).text(),
        program.exited,
    ]);
    if (code !== 0) {
        throw new Error(`${command[0]} stopte met een fout: ${problem.trim()}`);
    }
    return output.trim();
}

async function makeWithMkcert(
    mkcert: string,
    paths: ReturnType<typeof files>,
): Promise<void> {
    await run([
        mkcert,
        '-cert-file',
        paths.cert,
        '-key-file',
        paths.key,
        ...NAMES,
    ]);
    const folder = await run([mkcert, '-CAROOT']);
    await copyFile(path.join(folder, 'rootCA.pem'), paths.authority);
}

async function makeOwn(
    openssl: string,
    paths: ReturnType<typeof files>,
): Promise<void> {
    await run([
        openssl,
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '365',
        '-subj',
        '/CN=localhost',
        '-addext',
        'subjectAltName=DNS:localhost,IP:127.0.0.1,IP:::1',
        '-addext',
        'extendedKeyUsage=serverAuth',
        '-keyout',
        paths.key,
        '-out',
        paths.cert,
    ]);
    await copyFile(paths.cert, paths.authority);
}

export async function prepareCertificate(): Promise<Certificate> {
    const paths = files();
    if (!isUsable(paths)) {
        const mkcert = Bun.which('mkcert');
        const openssl = Bun.which('openssl');
        if (mkcert) {
            await makeWithMkcert(mkcert, paths);
        } else if (openssl) {
            await makeOwn(openssl, paths);
        } else {
            throw new Error(
                'Installeer mkcert of openssl: zonder een van beide is er geen https.',
            );
        }
        await chmod(paths.key, 0o600);
    }
    return {
        cert: await readFile(paths.cert, 'utf8'),
        key: await readFile(paths.key, 'utf8'),
    };
}

export async function readAuthority(): Promise<string> {
    return readFile(files().authority, 'utf8');
}
