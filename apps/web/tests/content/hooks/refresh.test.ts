import { captureError } from '@minomarkt/observability/logger';
import type { Config, PayloadRequest } from 'payload';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as z from 'zod';

import {
    NO_REFRESH,
    refreshAfterChange,
    refreshAfterDelete,
    refreshAfterGlobal,
} from '~/content/hooks/refresh';
import { refresh } from '~/content/plugins/refresh';

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/environment', () => ({
    environment: {
        SITE_KEY: 'invented-key-of-this-test-only-1',
        SITE_URL: 'http://site.example.test',
    },
}));

const Sent = z.object({
    all: z.unknown().optional(),
    names: z.unknown().optional(),
});

const ask =
    vi.fn<(address: string, options: { readonly body: string }) => unknown>();
let sessions: Record<string, object>;

function requestOf(context: object = {}): PayloadRequest {
    return {
        context,
        payload: { db: { sessions } },
        transactionID: 't',
    } as unknown as PayloadRequest;
}

function change(
    slug: string,
    doc: object,
    previousDoc?: object,
    req = requestOf(),
): unknown {
    return refreshAfterChange({
        collection: { slug },
        doc: { id: 1, ...doc },
        previousDoc,
        req,
    } as unknown as Parameters<typeof refreshAfterChange>[0]);
}

function sent(): z.infer<typeof Sent> {
    return Sent.parse(JSON.parse(ask.mock.calls[0]?.[1].body ?? ''));
}

function names(): unknown {
    return sent().names;
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    sessions = {};
    vi.mocked(captureError).mockClear();
    ask.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', ask);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('the hook', () => {
    it.each([
        ['pages', ['content', 'page:1']],
        ['menus', ['content', 'menus']],
        ['quotes', ['content']],
    ])('refreshes after a change of %s', async (slug, wanted) => {
        void change(slug, { _status: 'published' });
        await vi.waitFor(() => expect(ask).toHaveBeenCalledOnce());
        expect(names()).toEqual(wanted);
    });

    it('empties everything when an old file is gone', async () => {
        void change(
            'media',
            { filename: 'pizza-2.webp' },
            { filename: 'pizza.webp' },
        );
        await vi.waitFor(() => expect(ask).toHaveBeenCalledOnce());
        expect(sent()).toEqual({ all: true });
    });

    it.each([
        ['another description', { filename: 'pizza.webp' }],
        ['a first file', {}],
    ])('only makes the content old after %s', async (_, before) => {
        void change('media', { filename: 'pizza.webp' }, before);
        await vi.waitFor(() => expect(ask).toHaveBeenCalledOnce());
        expect(sent()).toEqual({ names: ['content'] });
    });

    it('refreshes when a page goes offline or is deleted', async () => {
        void change('pages', { _status: 'draft' }, { _status: 'published' });
        await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
        void refreshAfterDelete({
            collection: { slug: 'pages' },
            id: 1,
            req: requestOf(),
        } as unknown as Parameters<typeof refreshAfterDelete>[0]);
        await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
    });

    it('refreshes after a global', async () => {
        void refreshAfterGlobal({
            req: requestOf(),
        } as unknown as Parameters<typeof refreshAfterGlobal>[0]);
        await vi.waitFor(() => expect(ask).toHaveBeenCalledOnce());
        expect(names()).toEqual(['content', 'site']);
    });

    it('is quiet for a draft and when it is asked to be', async () => {
        void change('pages', { _status: 'draft' });
        void change('pages', { _status: 'draft' }, { _status: 'draft' });
        void change('quotes', {}, undefined, requestOf(NO_REFRESH));
        await new Promise((resolve) => setTimeout(resolve, 80));
        expect(ask).not.toHaveBeenCalled();
    });

    it('waits until the change is stored', async () => {
        sessions = { t: {} };
        void change('quotes', {});
        await new Promise((resolve) => setTimeout(resolve, 80));
        expect(ask).not.toHaveBeenCalled();
        delete sessions.t;
        await vi.waitFor(() => expect(ask).toHaveBeenCalledOnce());
    });

    it('gives no error to the person who saves', async () => {
        ask.mockRejectedValue(new Error('Away'));
        expect(change('quotes', {})).toBeUndefined();
        await vi.waitFor(() => expect(captureError).toHaveBeenCalledOnce());
    });
});

it('stands behind the own hooks of everything that the site shows', async () => {
    const own = vi.fn();
    const { collections, globals } = await refresh({
        collections: [
            { fields: [], hooks: { afterChange: [own] }, slug: 'pages' },
            { fields: [], slug: 'users' },
        ],
        globals: [{ fields: [], slug: 'site' }],
    } as unknown as Config);
    expect(collections?.[0]?.hooks?.afterChange).toEqual([
        own,
        refreshAfterChange,
    ]);
    expect(collections?.[1]?.hooks).toBeUndefined();
    expect(globals?.[0]?.hooks?.afterChange).toEqual([refreshAfterGlobal]);
});
