import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import sharp from 'sharp';

import { environment } from '~/environment';
import { readSettings } from '~/server/shop';

const WIDTH = 300;
const NOT_FOUND = 404;
const UNAVAILABLE = 503;

export async function GET(): Promise<Response> {
    const settings = await readSettings();
    if (isProblem(settings)) {
        return new Response(null, { status: UNAVAILABLE });
    }
    const { logo } = settings.company;
    if (logo === null) {
        return new Response(null, { status: NOT_FOUND });
    }
    const file = await readFile(
        join(
            environment.PHOTOS_FOLDER,
            basename(decodeURIComponent(logo.address)),
        ),
    );
    const png = await sharp(file).resize({ width: WIDTH }).png().toBuffer();
    return new Response(new Uint8Array(png), {
        headers: {
            'cache-control': 'public, max-age=86400',
            'content-type': 'image/png',
        },
    });
}
