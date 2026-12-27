'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useEffect } from 'react';

import { ButtonLink } from '~/components/page/button-link';
import { orderingOffText } from '~/components/problem-text/checkout';
import { useShopWords } from '~/components/problem-text/shop-words';
import { Button } from '~/components/ui/button';
import { openPrivatePage } from '~/features/measuring';

import { startTestOrder } from './order-pass';

export function TestOrderForm({ code }: { readonly code: string }) {
    const t = useTranslations('checkout.testOrder');
    const words = useShopWords();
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
                {t('button')}
            </ButtonLink>
        );
    }
    if (answer !== null && 'isOff' in answer && answer.isOff) {
        return <p role="alert">{orderingOffText(null, words)}</p>;
    }
    return (
        <form
            action={start}
            className="grid justify-items-start gap-space-20-24"
        >
            <p>{t('text')}</p>
            <input name="code" type="hidden" value={code} />
            {answer !== null && (
                <p className="font-bold text-primary-700" role="alert">
                    {words.faults('general')}
                </p>
            )}
            <Button disabled={isPending} type="submit">
                {isPending ? words.common('wait') : t('button')}
            </Button>
        </form>
    );
}
