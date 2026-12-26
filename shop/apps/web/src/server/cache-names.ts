import type { Id } from '@minomarkt/shared/shapes/basics';

export const CacheName = {
    Menu: 'menu',
    Settings: 'settings',
    Hours: 'hours',
    Content: 'content',
    Menus: 'menus',
    Site: 'site',
    Redirects: 'redirects',
} as const;

export type CacheName = (typeof CacheName)[keyof typeof CacheName];

export function dishCacheName(id: Id): string {
    return `dish:${id}`;
}

export function packageCacheName(id: Id): string {
    return `package:${id}`;
}

export function categoryCacheName(id: Id): string {
    return `category:${id}`;
}

export function pageCacheName(id: Id): string {
    return `page:${id}`;
}

const ONE_RECORD = /^(?:category|dish|package|page):.+$/;

export function isCacheName(text: string): boolean {
    return (
        Object.values(CacheName).some((name) => name === text) ||
        ONE_RECORD.test(text)
    );
}
