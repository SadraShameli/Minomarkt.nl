import { readFile } from 'node:fs/promises';
import path from 'node:path';

const LETTERS = '../../packages/theme/fonts/gabarito-latin.woff2';

export const dynamic = 'force-static';

export async function GET(): Promise<Response> {
    const letters = await readFile(path.join(process.cwd(), LETTERS));
    return new Response(new Uint8Array(letters), {
        headers: {
            'access-control-allow-origin': '*',
            'cache-control': 'public, max-age=31536000',
            'content-type': 'font/woff2',
        },
    });
}
