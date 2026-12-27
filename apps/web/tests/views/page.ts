import type { ContentBlock } from '~/server/content-view';
import type { OpenPage } from '~/server/content/pages';

export function openPage(changes: Partial<OpenPage> = {}): OpenPage {
    return {
        address: '/ons-verhaal/',
        blocks: [],
        id: '1',
        isOutOfGoogle: false,
        needsPassword: false,
        photo: null,
        searchDescription: '',
        searchTitle: '',
        text: null,
        title: 'Voorbeeld',
        titleLanguages: [],
        updatedAt: '2027-01-09T12:00:00.000Z',
        ...changes,
    };
}

export function blockOf(
    blockType: string,
    values: Readonly<Record<string, unknown>> = {},
): ContentBlock {
    return { blockType, id: blockType, ...values };
}

export function textOf(...paragraphs: string[]) {
    return {
        root: {
            children: paragraphs.map((text) => ({
                children: [{ text, type: 'text' }],
                type: 'paragraph',
            })),
            type: 'root',
        },
    };
}

export const NO_SEARCH = Promise.resolve({});
