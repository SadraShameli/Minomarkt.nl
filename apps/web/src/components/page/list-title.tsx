'use client';

import { useEffect, useRef } from 'react';

import { PAGE_IN_WORDS } from './page-in-words';

interface ListTitleProps {
    readonly name?: string | undefined;
    readonly page: number;
    readonly words: string;
}

function endOf(page: number, words: string): string {
    return page > 1
        ? ` | ${words.replace(PAGE_IN_WORDS, String(page))}`
        : '';
}

export function ListTitle({ name, page, words }: ListTitleProps) {
    const shown = useRef({ name, page });

    useEffect(() => {
        const before = shown.current;
        if (before.name === name && before.page === page) {
            return;
        }
        const { title } = document;
        const end = endOf(before.page, words);
        const own = title.endsWith(end)
            ? title.slice(0, title.length - end.length)
            : title;
        document.title = `${name ?? own}${endOf(page, words)}`;
        shown.current = { name, page };
    }, [name, page, words]);

    return null;
}
