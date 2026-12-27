'use client';

import { useActionState, useEffect } from 'react';

import { ButtonLink } from '~/components/page/button-link';
import { orderingOffText } from '~/components/problem-text/checkout';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import { openPrivatePage } from '~/features/measuring';

import { startTestOrder } from './order-pass';

export function TestOrderForm({ code }: { readonly code: string }) {
    const [answer, start, isPending] = useActionState(startTestOrder, null);
    const next = answer?.next ?? null;

    useEffect(() => {
        if (next !== null) {
            openPrivatePage(next);
        }
    }, [next]);

    if (next !== null) {
        return (
            <ButtonLink as="a" href={next}>
                Naar de gerechten
            </ButtonLink>
        );
    }
    if (answer !== null && 'isOff' in answer && answer.isOff) {
        return <p role="alert">{orderingOffText(null)}</p>;
    }
    return (
        <form
            action={start}
            className="grid justify-items-start gap-space-20-24"
        >
            <p>Je kunt nu één testbestelling plaatsen.</p>
            <input name="code" type="hidden" value={code} />
            {answer !== null && (
                <p className="font-bold text-primary-700" role="alert">
                    {GENERAL_FAULT}
                </p>
            )}
            <Button disabled={isPending} type="submit">
                {isPending ? 'Even geduld' : 'Naar de gerechten'}
            </Button>
        </form>
    );
}
