'use client';

import { useRender } from '@base-ui/react/use-render';
import Link from 'next/link';
import type { ReactElement } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { buttonVariants } from '~/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from '~/components/ui/empty';
import { unbroken } from '~/lib/unbroken';

import { useList } from './list';

export interface ListEmptyProps {
    readonly clearLabel?: string;
    readonly heading?: ReactElement;
    readonly text: string;
    readonly title: string;
    readonly url: string;
}

function Heading({
    children,
    render,
}: {
    readonly children: string;
    readonly render: ReactElement;
}) {
    return useRender({ defaultTagName: 'h3', props: { children }, render });
}

export function ListEmpty({
    clearLabel = 'Wis filters',
    heading = <h3 />,
    text,
    title,
    url,
}: ListEmptyProps) {
    const { clear } = useList();

    return (
        <Enter
            className="in-data-[tone=light]:bg-white in-data-[tone=sand]:bg-white"
            data-bar-rival=""
            effect={EntranceEffect.Card}
            render={<Empty />}
        >
            <EmptyHeader>
                <EmptyTitle>
                    <Heading render={heading}>{unbroken(title)}</Heading>
                </EmptyTitle>
                <EmptyDescription>{unbroken(text)}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
                <Link
                    className={buttonVariants({ variant: 'dark' })}
                    href={url}
                    onNavigate={(event) => {
                        event.preventDefault();
                        clear(url);
                    }}
                    prefetch={false}
                    scroll={false}
                >
                    {clearLabel}
                </Link>
            </EmptyContent>
        </Enter>
    );
}
