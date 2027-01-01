'use client';

import { createContext, type ReactNode, useContext } from 'react';

import { unbroken } from '~/lib/unbroken';

export interface SearchNotice {
    readonly text?: string;
    readonly title: string;
}

const NoticeContext = createContext<SearchNotice | null>(null);

export { NoticeContext as NoticePlace };

export function Notice({ drawing }: { readonly drawing: ReactNode }) {
    const notice = useContext(NoticeContext);
    if (notice === null) {
        return null;
    }
    const { text, title } = notice;

    return (
        <div className="mb-[33px] grid justify-items-center text-center desktop:mb-16">
            {drawing}
            <h2 className="mt-space-20-24 text-[calc(clamp(34px,4vw,56px)*var(--title-scale))] leading-none font-extrabold tracking-[-0.03em] text-balance">
                {unbroken(title)}
            </h2>
            {text !== undefined && (
                <p className="mt-space-12-14 max-w-[34em] text-balance">
                    {unbroken(text)}
                </p>
            )}
        </div>
    );
}
