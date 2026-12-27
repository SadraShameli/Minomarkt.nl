import type { APIResponse, Page } from '@playwright/test';

import { siteAddress } from '../pages/content.ts';
import { expect, ownName, test } from './content-test.ts';
import { drawPhoto } from './own-photos.ts';

const COLLECTIONS = [
    'articles',
    'logos',
    'media',
    'menu-designs',
    'menus',
    'pages',
    'payload-folders',
    'question-groups',
    'questions',
    'quotes',
    'redirects',
    'search',
    'topics',
    'unknown-addresses',
    'users',
] as const;

const HIDDEN_COLLECTIONS = [
    'payload-jobs',
    'payload-locked-documents',
    'payload-preferences',
] as const;

const GLOBALS = ['footer', 'packages-page', 'page-links', 'site'] as const;

const CLOSED: readonly number[] = [401, 403, 404];

const CHANGES = [
    ['POST', (slug: string) => `/${slug}`],
    ['PATCH', (slug: string) => `/${slug}/1`],
    ['DELETE', (slug: string) => `/${slug}/1`],
    ['POST', (slug: string) => `/${slug}/1/duplicate`],
] as const;

function askWithoutSession(
    page: Page,
    method: string,
    path: string,
): Promise<APIResponse> {
    return page.request.fetch(siteAddress(`/api${path}`), {
        data: method === 'GET' ? undefined : { title: 'Van buiten' },
        headers: { origin: siteAddress('/').replace(/\/$/, '') },
        method,
    });
}

async function readsNothing(page: Page): Promise<void> {
    const paths = [
        ...COLLECTIONS.flatMap((slug) => [
            `/${slug}`,
            `/${slug}/1`,
            `/${slug}/versions`,
        ]),
        ...HIDDEN_COLLECTIONS.map((slug) => `/${slug}`),
        ...GLOBALS.map((slug) => `/globals/${slug}`),
    ];
    for (const path of paths) {
        const answer = await askWithoutSession(page, 'GET', path);
        expect(CLOSED, `GET ${path}`).toContain(answer.status());
    }
}

async function changesNothing(page: Page): Promise<void> {
    const changes = [
        ...COLLECTIONS.flatMap((slug) =>
            CHANGES.map(([method, pathOf]) => [method, pathOf(slug)] as const),
        ),
        ...GLOBALS.map((slug) => ['POST', `/globals/${slug}`] as const),
    ];
    for (const [method, path] of changes) {
        const answer = await askWithoutSession(page, method, path);
        expect(CLOSED, `${method} ${path}`).toContain(answer.status());
    }
}

test('a visitor reads no list, record or version', async ({ page }) => {
    await readsNothing(page);
});

test('a visitor changes nothing', async ({ page }) => {
    await changesNothing(page);
});

test('staff read no list, record or version', async ({ staffPage }) => {
    await readsNothing(staffPage);
});

test('staff change nothing', async ({ staffPage }) => {
    await changesNothing(staffPage);
});

test('the owner reads every list', async ({ content }) => {
    for (const slug of COLLECTIONS) {
        const answer = await content.ask('GET', `/${slug}`);
        expect(answer.status(), slug).toBe(200);
    }
    for (const slug of GLOBALS) {
        const answer = await content.ask('GET', `/globals/${slug}`);
        expect(answer.status(), slug).toBe(200);
    }
});

test('nobody adds or changes a person or an unknown address', async ({
    content,
}) => {
    for (const slug of ['users', 'unknown-addresses']) {
        expect((await content.ask('POST', `/${slug}`, {})).status()).toBe(403);
        expect((await content.ask('PATCH', `/${slug}/1`, {})).status()).toBe(
            403,
        );
    }
    expect((await content.ask('DELETE', '/users/1')).status()).toBe(403);
});

test('one photo by its name is open to everyone', async ({
    content,
    newVisitor,
}) => {
    const photo = await content.addPhoto({
        buffer: await drawPhoto(
            content.page,
            { height: 20, width: 40 },
            { bottom: 'blue', top: 'green' },
        ),
        mimeType: 'image/jpeg',
        name: `${ownName('foto').replace(' ', '-')}.jpg`,
    });
    const visitor = await newVisitor();
    const answer = await visitor.request.get(siteAddress(String(photo.url)));
    expect(answer.status()).toBe(200);
    expect(answer.headers()['content-type']).toBe('image/webp');
});

test("another website cannot use the owner's cookie", async ({ content }) => {
    const title = ownName('Van een andere site');
    const sent: readonly Record<string, string>[] = [
        { origin: 'https://other.example.test' },
        { 'sec-fetch-site': 'cross-site' },
        {},
    ];
    for (const headers of sent) {
        const answer = await content.page.request.post(
            siteAddress('/api/pages'),
            { data: { _status: 'published', title }, headers },
        );
        expect(answer.status(), JSON.stringify(headers)).toBe(403);
    }
});

test('GraphQL is closed, also for the owner', async ({ content }) => {
    const answer = await content.ask('POST', '/graphql', {
        query: '{ Pages { docs { title } } }',
    });
    expect(answer.ok()).toBe(false);
});
