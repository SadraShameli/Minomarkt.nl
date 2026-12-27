import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { forNobody } from '@minomarkt/observability/caller';
import { captureError } from '@minomarkt/observability/logger';
import { cacheLife } from 'next/cache';

const LETTERS_FOLDER = 'src/fonts';

async function readLetters(file: string): Promise<string> {
    'use cache';
    cacheLife('max');
    try {
        const letters = await readFile(
            path.join(process.cwd(), LETTERS_FOLDER, file),
        );
        return letters.toString('base64');
    } catch (error) {
        forNobody(() => captureError(error, { tag: 'mail-letters' }));
        throw error;
    }
}

export async function answerWithLetters(file: string): Promise<Response> {
    const letters = Buffer.from(await readLetters(file), 'base64');
    return new Response(new Uint8Array(letters), {
        headers: {
            'access-control-allow-origin': '*',
            'cache-control': 'public, max-age=31536000',
            'content-type': 'font/woff2',
        },
    });
}
