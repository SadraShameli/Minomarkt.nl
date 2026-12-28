'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { Button } from '~/components/ui/button';
import { CopyState, useCopy } from '~/lib/use-copy';

const LABELS = {
    [CopyState.Copied]: 'copied',
    [CopyState.Ready]: 'copy',
    [CopyState.Selected]: 'selected',
} as const satisfies Readonly<Record<CopyState, string>>;

export function KeepLink({ address }: { readonly address: string }) {
    const shown = useRef<HTMLParagraphElement>(null);
    const { copy, state } = useCopy(address, shown);
    const t = useTranslations('order.keep');
    const label = t(LABELS[state]);

    return (
        <div className="grid gap-space-12-14">
            <p className="max-w-[40em] text-pretty">{t('text')}</p>
            <p
                className="text-15-16 leading-[1.4] font-bold wrap-anywhere"
                data-clarity-mask="true"
                dir="ltr"
                ref={shown}
            >
                {address}
            </p>
            <Button
                className="justify-self-start print:hidden noscript:hidden"
                onClick={() => void copy()}
                variant="dark"
            >
                {label}
            </Button>
            <span className="sr-only" role="status">
                {state === CopyState.Ready ? '' : label}
            </span>
        </div>
    );
}
