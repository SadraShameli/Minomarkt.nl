import { PageLink } from '@minomarkt/web/src/content/utilities/page-link-list';

import { siteAddress } from '../pages/content.ts';
import { expect, ownName, test } from './content-test.ts';

const AT_ONCE_MS = 5000;

test(
    'a change is on the site at the next visit',
    async ({ content, newVisitor }) => {
        const [before, after] = [ownName('Oude kop'), ownName('Nieuwe kop')];
        const { address, id } = await content.make('pages', {
            _status: 'published',
            title: before,
        });
        const visitor = await newVisitor();
        const path = siteAddress(`/${String(address)}/`);
        const readTitle = async () => {
            await visitor.goto(path);
            return visitor.getByRole('heading', { level: 1 }).innerText();
        };
        await expect.poll(readTitle, { timeout: AT_ONCE_MS }).toBe(before);
        await content.change('pages', id, {
            _status: 'published',
            title: after,
        });
        await expect.poll(readTitle, { timeout: AT_ONCE_MS }).toBe(after);
    },
);

test('a page that goes offline or is deleted is gone at the next visit', async ({
    content,
    newVisitor,
}) => {
    const visitor = await newVisitor();
    for (const leave of ['offline', 'deleted']) {
        const { address, id } = await content.make('pages', {
            _status: 'published',
            title: ownName('Tijdelijk'),
        });
        const status = async () =>
            (
                await visitor.request.get(siteAddress(`/${String(address)}/`))
            ).status();
        await expect.poll(status, { timeout: AT_ONCE_MS }).toBe(200);
        await (leave === 'offline'
            ? content.change('pages', id, { _status: 'draft' })
            : content.ask('DELETE', `/pages/${id}`));
        await expect.poll(status, { timeout: AT_ONCE_MS }).toBe(404);
    }
});

test('a page of one visitor holds nothing of another', async ({
    context,
    newVisitor,
    page,
    pages,
}) => {
    const { address } = await pages.chosen(PageLink.About);
    const mark = ownName('sessie').replace(' ', '-');
    await context.addCookies([
        {
            httpOnly: true,
            name: '__Host-mino_customer',
            secure: true,
            url: siteAddress('/'),
            value: mark,
        },
    ]);
    await page.goto(address);
    const other = await newVisitor();
    const answer = await other.goto(siteAddress(address));
    expect(await answer?.text()).not.toContain(mark);
    expect(answer?.headers()['set-cookie']).toBeUndefined();
});
