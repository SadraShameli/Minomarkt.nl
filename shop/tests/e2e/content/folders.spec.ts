import { refusalOf } from '../pages/content.ts';
import { expect, ownName, test } from './content-test.ts';

const FOLDERS = 'payload-folders';
const BELOW_ITSELF = 'Een map kan niet in zichzelf staan';

test('a folder never goes into itself or below itself', async ({
    content,
}) => {
    const top = await content.make(FOLDERS, { name: ownName('Boven') });
    const middle = await content.make(FOLDERS, {
        folder: top.id,
        name: ownName('Midden'),
    });
    const bottom = await content.make(FOLDERS, {
        folder: middle.id,
        name: ownName('Onder'),
    });
    for (const { id } of [top, middle, bottom]) {
        const answer = await content.ask('PATCH', `/${FOLDERS}/${top.id}`, {
            folder: id,
        });
        expect(answer.status()).toBe(400);
        expect(await refusalOf(answer)).toContain(BELOW_ITSELF);
    }
    const moved = await content.change(FOLDERS, bottom.id, {
        folder: top.id,
    });
    expect(moved.id).toBe(bottom.id);
});

test('a folder with something in it stays, and says how much', async ({
    content,
}) => {
    const full = await content.make(FOLDERS, { name: ownName('Vol') });
    await content.make(FOLDERS, { folder: full.id, name: ownName('Erin') });
    const photo = await content.addPhoto({
        buffer: Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M0 0h9v9z"/></svg>',
        ),
        mimeType: 'image/svg+xml',
        name: `${ownName('erin').replace(' ', '-')}.svg`,
    });
    await content.change('media', photo.id, { folder: full.id });
    const answer = await content.ask('DELETE', `/${FOLDERS}/${full.id}`);
    expect(answer.status()).toBe(400);
    expect(await refusalOf(answer)).toContain(
        'In deze map zitten nog 1 foto en 1 map.',
    );
});
