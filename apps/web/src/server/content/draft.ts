import 'server-only';

import * as z from 'zod';

import { routes } from '~/lib/routes';
import { RECORD_FIELDS, recordFrom } from '~/server/content-parts';
import { openDrafts } from '~/server/drafts';

import { articleOfDraft, type ArticleView } from './article';
import { type OpenPage, pageOfDraft, readPage } from './pages';
import { openPayload, wordsOfVisitor } from './read';

const DraftQuestion = z.object({
    collection: z.enum(['articles', 'menus', 'pages', 'questions']),
    id: z.coerce.number().int().positive(),
});

export type Draft =
    { readonly article: ArticleView } | { readonly page: OpenPage };

function pageAround(question: unknown): OpenPage {
    const record = recordFrom('questions', question);
    return {
        address: '',
        blocks: [
            {
                blockType: 'accordion',
                button: null,
                chooseQuestions: true,
                groups: [],
                id: 'vraag',
                items: [],
                photo: null,
                questions: record === null ? [] : [record],
                text: '',
                title: '',
                useQuestions: true,
            },
        ],
        id: 'vraag',
        isOutOfGoogle: false,
        needsPassword: false,
        photo: null,
        searchDescription: '',
        searchTitle: '',
        text: null,
        title: 'Vraag',
        titleLanguages: [],
        updatedAt: '',
    };
}

export async function readDraft(
    collection: string,
    id: string,
): Promise<Draft | null> {
    const wanted = DraftQuestion.safeParse({ collection, id });
    if (!wanted.success || !(await openDrafts())) {
        return null;
    }
    const payload = await openPayload();
    const found = await payload.findByID({
        ...(await wordsOfVisitor()),
        collection: wanted.data.collection,
        depth: 1,
        disableErrors: true,
        draft: true,
        id: wanted.data.id,
        populate: RECORD_FIELDS,
    });
    if (!found) {
        return null;
    }
    switch (wanted.data.collection) {
        case 'articles': {
            return { article: await articleOfDraft(found) };
        }
        case 'menus': {
            const home = await readPage(routes.home);
            return home?.needsPassword === false ? { page: home } : null;
        }
        case 'pages': {
            return { page: await pageOfDraft(found) };
        }
        case 'questions': {
            return { page: pageAround(found) };
        }
    }
}
