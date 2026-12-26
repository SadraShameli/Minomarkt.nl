'use client';

import Link from 'next/link';

import { PageBar } from '~/components/frame/page-bar';
import { Button } from '~/components/ui/button';

import { useOrderActions } from '../order-actions';

export function CartLinkBar() {
    const { countOf } = useOrderActions();
    const count = countOf();

    return count === 0 ? null : (
        <PageBar
            aria-label="Winkelmandje"
            className="max-[1000px]:hidden in-[body:has([data-messages])]:invisible in-[body:has([data-messages])]:opacity-0"
            role="navigation"
        >
            <Button
                className="gap-space-12"
                nativeButton={false}
                render={<Link href="/cart/" prefetch={false} />}
                size="bar"
                variant="dark"
            >
                Winkelmandje bekijken
                <span className="min-w-size-30 rounded-pill bg-white px-2 text-center text-16 leading-(--spacing-size-30) font-bold text-primary-950 tabular-nums">
                    {count}
                </span>
            </Button>
        </PageBar>
    );
}
