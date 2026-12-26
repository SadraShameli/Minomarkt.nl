import type { Page } from '@playwright/test';

import { refusalOf, siteAddress } from '../pages/content.ts';
import { expect, ownName, test } from './content-test.ts';
import {
    CAMERA,
    drawPhoto,
    likeFromPhone,
    madeAsLargeAs,
    seePhoto,
} from './own-photos.ts';

const COLOURS = { bottom: 'blue', top: 'green' } as const;
const SMALL = { height: 200, width: 400 } as const;
const JPEG = 'image/jpeg';

const WRONG_KIND = 'Dit bestand kan niet worden gebruikt.';
const TOO_LARGE = 'Een bestand mag hoogstens 20 MB zijn.';

async function countPhotos(page: Page, name: string): Promise<number> {
    const query = new URLSearchParams({
        'where[filename][contains]': name,
    });
    const answer = await page.request.get(
        siteAddress(`/api/media/count?${query}`),
        { headers: { 'sec-fetch-site': 'same-origin' } },
    );
    const { totalDocs } = (await answer.json()) as { totalDocs: number };
    return totalDocs;
}

test('a photo of a phone stands upright and tells no place', async ({
    content,
}) => {
    const { page } = content;
    const photo = likeFromPhone(await drawPhoto(page, SMALL, COLOURS));
    expect(photo.includes(CAMERA)).toBe(true);
    const made = await content.addPhoto({
        buffer: photo,
        mimeType: JPEG,
        name: `${ownName('telefoon').replace(' ', '-')}.jpg`,
    });
    expect(made).toMatchObject({ height: 400, width: 200 });
    const stored = await page.request.get(siteAddress(String(made.url)));
    const bytes = await stored.body();
    expect(bytes.includes(CAMERA)).toBe(false);
    expect(bytes.includes('EXIF')).toBe(false);
});

for (const mebibytes of [12, 19]) {
    test(`a photo of ${mebibytes} MB comes back whole`, async ({
        content,
    }) => {
        test.setTimeout(120_000);
        const { page } = content;
        const photo = await drawPhoto(
            page,
            { height: 1500, width: 1000 },
            COLOURS,
        );
        const made = await content.addPhoto({
            buffer: madeAsLargeAs(photo, mebibytes),
            mimeType: JPEG,
            name: `${ownName('groot').replace(' ', '-')}.jpg`,
        });
        await expect(
            seePhoto(page, siteAddress(String(made.url))),
        ).resolves.toEqual({ ...COLOURS, height: 1500, width: 1000 });
    });
}

test('what is no photo, or too large, is refused in Dutch', async ({
    content,
}) => {
    test.setTimeout(120_000);
    const { page } = content;
    const photo = await drawPhoto(page, SMALL, COLOURS);
    const name = ownName('fout').replace(' ', '-');
    const wrong = [
        [Buffer.from('Dit is een brief.'), JPEG, 'jpg', 400, WRONG_KIND],
        [Buffer.from('%PDF-1.7'), 'application/pdf', 'pdf', 400, WRONG_KIND],
        [madeAsLargeAs(photo, 21), JPEG, 'jpg', 413, TOO_LARGE],
    ] as const;
    for (const [buffer, mimeType, kind, status, reason] of wrong) {
        const answer = await content.sendPhoto(
            { buffer, mimeType, name: `${name}.${kind}` },
            { alternativeText: name },
        );
        expect(answer.status(), kind).toBe(status);
        expect(await refusalOf(answer)).toContain(reason);
    }
    expect(await countPhotos(page, name)).toBe(0);
});

test('a drawing loses its script, and a broken one is refused', async ({
    content,
}) => {
    const drawing = (inside: string) =>
        Buffer.from(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9">${inside}<path d="M0 0h9v9z"/></svg>`,
        );
    const name = ownName('tekening').replace(' ', '-');
    const made = await content.addPhoto({
        buffer: drawing('<script>alert(1)</script>'),
        mimeType: 'image/svg+xml',
        name: `${name}.svg`,
    });
    const stored = await content.page.request.get(
        siteAddress(String(made.url)),
    );
    expect(await stored.text()).not.toContain('script');
    expect(await stored.text()).toContain('<path');
    const broken = await content.sendPhoto(
        {
            buffer: Buffer.from('<svg><path d="M0 0'),
            mimeType: 'image/svg+xml',
            name: `${name}-kapot.svg`,
        },
        { alternativeText: name },
    );
    expect(broken.status()).toBe(400);
});

test('a new file under a photo shows on its page, and a used photo stays', async ({
    content,
    newVisitor,
}) => {
    test.setTimeout(150_000);
    const { page } = content;
    const file = async (colours: { bottom: string; top: string }) => ({
        buffer: await drawPhoto(page, { height: 800, width: 800 }, colours),
        mimeType: JPEG,
        name: `${ownName('wissel').replace(' ', '-')}.jpg`,
    });
    const photo = await content.addPhoto(await file(COLOURS));
    const title = ownName('Pagina met foto');
    const { address } = await content.make('pages', {
        _status: 'published',
        photo: photo.id,
        title,
    });
    const visitor = await newVisitor();
    const shown = visitor.getByRole('img', {
        name: String(photo.alternativeText),
    });
    const topOfPhoto = async () => {
        await visitor.goto(siteAddress(`/${String(address)}/`));
        const source = await shown.evaluate(
            (image: HTMLImageElement) => image.currentSrc,
        );
        return (await seePhoto(visitor, source)).top;
    };
    await expect.poll(topOfPhoto, { timeout: 60_000 }).toBe('green');

    const used = await content.ask('DELETE', `/media/${photo.id}`);
    expect(used.status()).toBe(400);
    expect(await refusalOf(used)).toContain(title);

    const replaced = await content.replacePhoto(
        photo.id,
        await file({ bottom: 'green', top: 'blue' }),
    );
    expect(replaced.status(), await replaced.text()).toBe(200);
    await expect.poll(topOfPhoto, { timeout: 60_000 }).toBe('blue');
});

test('the owner puts the earlier photo back', async ({
    content,
    newVisitor,
}) => {
    test.setTimeout(150_000);
    const { page } = content;
    const file = async (colours: { bottom: string; top: string }) => ({
        buffer: await drawPhoto(page, SMALL, colours),
        mimeType: JPEG,
        name: `${ownName('vorige').replace(' ', '-')}.jpg`,
    });
    const photo = await content.addPhoto(await file(COLOURS));
    const replaced = await content.replacePhoto(
        photo.id,
        await file({ bottom: 'green', top: 'blue' }),
    );
    expect(replaced.status(), await replaced.text()).toBe(200);

    const query = `/earlier-photos?where[photoId][equals]=${photo.id}`;
    const kept = (await (await content.ask('GET', query)).json()) as {
        docs: { url: string }[];
    };
    const [earlier] = kept.docs;
    const visitor = await newVisitor();
    const hidden = await visitor.request.get(siteAddress(earlier?.url ?? ''));
    expect(hidden.status()).toBe(403);
    const name = earlier?.url.split('/').at(-1) ?? '';
    const around = await visitor.request.get(
        siteAddress(`/api/media/file/earlier%2F${name}`),
    );
    expect(around.ok()).toBe(false);

    await content.open(`/collections/media/${photo.id}`);
    await page
        .getByRole('button', { name: 'Vorige foto terugzetten' })
        .click();
    await expect
        .poll(
            async () => {
                const now = await content.find('media', 'id', `${photo.id}`);
                return (await seePhoto(page, siteAddress(String(now.url))))
                    .top;
            },
            { timeout: 60_000 },
        )
        .toBe('green');
});

test('a visitor gets a small AVIF or WebP copy at once', async ({
    content,
    newVisitor,
}) => {
    const photo = await content.addPhoto({
        buffer: await drawPhoto(
            content.page,
            { height: 1500, width: 2000 },
            COLOURS,
        ),
        mimeType: JPEG,
        name: `${ownName('kopie').replace(' ', '-')}.jpg`,
    });
    const visitor = await newVisitor();
    const query = new URLSearchParams({
        q: '75',
        url: new URL(String(photo.url), siteAddress('/')).pathname,
        w: '480',
    });
    for (const kind of ['image/avif', 'image/webp']) {
        const answer = await visitor.request.get(
            siteAddress(`/_next/image?${query}`),
            { headers: { accept: kind } },
        );
        expect(answer.status(), kind).toBe(200);
        expect(answer.headers()['content-type']).toBe(kind);
    }
    await visitor.goto(siteAddress('/'));
    const seen = await seePhoto(visitor, siteAddress(`/_next/image?${query}`));
    expect(seen.width).toBe(480);
});
