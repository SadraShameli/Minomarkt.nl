import { randomUUID } from 'node:crypto';

import { test as base } from '../fixtures/shop.ts';
import { ContentAdmin } from '../pages/content.ts';

interface ContentFixtures {
    content: ContentAdmin;
}

export const test = base.extend<ContentFixtures>({
    content: async ({ ownerPage }, use) => {
        const content = new ContentAdmin(ownerPage);
        await content.signIn();
        await use(content);
        await content.removeMade();
    },
});

export function ownName(name: string): string {
    return `${name} ${randomUUID().slice(0, 8)}`;
}

export { expect } from '../fixtures/shop.ts';
