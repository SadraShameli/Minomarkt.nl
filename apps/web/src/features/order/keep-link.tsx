'use client';

import { useRef } from 'react';

import { Button } from '~/components/ui/button';
import { CopyState, useCopy } from '~/lib/use-copy';

const LABELS: Readonly<Record<CopyState, string>> = {
    [CopyState.Copied]: 'Gekopieerd',
    [CopyState.Ready]: 'Link kopiëren',
    [CopyState.Selected]: 'Geselecteerd',
};

export function KeepLink({ address }: { readonly address: string }) {
    const shown = useRef<HTMLParagraphElement>(null);
    const { copy, state } = useCopy(address, shown);

    return (
        <div className="grid gap-space-12-14">
            <p className="max-w-[40em] text-pretty">
                Je krijgt geen bevestiging van ons. Met deze link zie je altijd
                hoe het met je bestelling staat. Bewaar hem goed en deel hem
                niet: wie de link heeft, ziet je bestelling. Verandert er iets,
                dan bellen we je.
            </p>
            <p
                className="text-15-16 leading-[1.4] font-bold wrap-anywhere"
                data-clarity-mask="true"
                ref={shown}
            >
                {address}
            </p>
            <div className="flex flex-wrap gap-2 print:hidden noscript:hidden">
                <Button onClick={() => void copy()} variant="dark">
                    {LABELS[state]}
                </Button>
                <Button onClick={() => window.print()} variant="secondary">
                    Pagina printen
                </Button>
            </div>
            <span className="sr-only" role="status">
                {state === CopyState.Ready ? '' : LABELS[state]}
            </span>
        </div>
    );
}
