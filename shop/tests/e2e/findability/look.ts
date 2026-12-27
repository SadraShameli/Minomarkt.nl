import type { APIRequestContext, APIResponse } from '@playwright/test';
import { z } from 'zod';

import { readSetting } from '../fixtures/settings.ts';
import { expect } from '../fixtures/shop.ts';

export const ONE_PROJECT = 'computer chromium';
export const LONGEST_FOLLOWING = { timeout: 60_000 } as const;

const RECORDS =
    /<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs;

const Graph = z.object({
    '@context': z.literal('https://schema.org'),
    '@graph': z.array(z.looseObject({ '@type': z.string() })),
});

export type RecordOfPage = z.infer<typeof Graph>['@graph'][number];

export interface Step {
    readonly goesTo: string | null;
    readonly status: number;
}

export function onSite(address: string): string {
    return `${new URL(readSetting('SITE_ADDRESS')).origin}${address}`;
}

export function ownAddressOf(address: string): string {
    return onSite(address === '/' ? '' : address);
}

export async function openOnce(
    request: APIRequestContext,
    url: string,
): Promise<Step> {
    const answer = await request.get(url, { maxRedirects: 0 });
    const { location } = answer.headers();
    if (location === undefined) {
        return { goesTo: null, status: answer.status() };
    }
    const { hash, pathname, search } = new URL(location, url);
    return { goesTo: `${pathname}${search}${hash}`, status: answer.status() };
}

export async function expectOneStep(
    request: APIRequestContext,
    from: string,
    to: string,
): Promise<void> {
    expect(await openOnce(request, onSite(from)), from).toEqual({
        goesTo: to,
        status: 308,
    });
    expect(await openOnce(request, onSite(to)), to).toEqual({
        goesTo: null,
        status: 200,
    });
}

export async function recordsIn(answer: APIResponse): Promise<RecordOfPage[]> {
    return [...(await answer.text()).matchAll(RECORDS)].flatMap(
        ([, json = '']) => Graph.parse(JSON.parse(json))['@graph'],
    );
}
