import { readFile } from 'node:fs/promises';
import path from 'node:path';

const LETTERS_FOLDER = '../../packages/theme/fonts';

export async function answerWithLetters(file: string): Promise<Response> {
    const letters = await readFile(
        path.join(process.cwd(), LETTERS_FOLDER, file),
    );
    return new Response(new Uint8Array(letters), {
        headers: {
            'access-control-allow-origin': '*',
            'cache-control': 'public, max-age=31536000',
            'content-type': 'font/woff2',
        },
    });
}
