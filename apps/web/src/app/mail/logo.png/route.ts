import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { connection } from 'next/server';
import sharp from 'sharp';

import { environment } from '~/environment';
import { CacheName } from '~/server/cache-names';
import { keep } from '~/server/keep';
import { readSettings } from '~/server/shop';

const WIDTH = 300;
const DAY_IN_SECONDS = 86_400;
const NOT_FOUND = 404;
const UNAVAILABLE = 503;

async function drawLogo(address: string): Promise<string> {
    const file = await readFile(
        path.join(
            environment.MEDIA_FOLDER,
            path.basename(decodeURIComponent(address)),
        ),
    );
    const png = await sharp(file).resize({ width: WIDTH }).png().toBuffer();
    return png.toString('base64');
}

export async function GET(): Promise<Response> {
    await connection();
    const settings = await readSettings();
    if (isProblem(settings)) {
        return new Response(null, { status: UNAVAILABLE });
    }
    const { logo } = settings.company;
    if (logo === null) {
        return new Response(null, { status: NOT_FOUND });
    }
    const png = await keep(
        {
            name: ['logo of the mails', logo.address],
            seconds: DAY_IN_SECONDS,
            tags: [CacheName.Content],
        },
        () => drawLogo(logo.address),
    );
    return new Response(new Uint8Array(Buffer.from(png, 'base64')), {
        headers: {
            'cache-control': `public, max-age=${DAY_IN_SECONDS}`,
            'content-type': 'image/png',
        },
    });
}
