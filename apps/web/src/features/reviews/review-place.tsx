'use client';

import { useInView } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { MissingPart } from '~/components/late-part';
import { onDemand, useLatePart } from '~/lib/on-demand';
import { Parameter } from '~/lib/parameters';

import type { ReviewFormProps } from './review-form';

const NEAR_VIEW = '600px 0px';

const form = onDemand(() => import('./review-form'));

function useOrderKey(): string | undefined {
    const [orderKey, setOrderKey] = useState<string>();

    useEffect(() => {
        const afterRouter = window.setTimeout(() => {
            const address = new URL(window.location.href);
            const key = address.searchParams.get(Parameter.Key);
            if (key !== null) {
                setOrderKey(key);
                address.searchParams.delete(Parameter.Key);
                window.history.replaceState(null, '', address);
            }
        }, 0);
        return () => {
            window.clearTimeout(afterRouter);
        };
    }, []);

    return orderKey;
}

export function ReviewPlace(props: Omit<ReviewFormProps, 'orderKey'>) {
    const t = useTranslations('dish.reviews');
    const place = useRef<HTMLDivElement>(null);
    const orderKey = useOrderKey();
    const isNear = useInView(place, { margin: NEAR_VIEW, once: true });
    const [hasFailed, setHasFailed] = useState(false);
    const loaded = useLatePart(form, isNear, () => setHasFailed(true));

    return (
        <div className="noscript:hidden" ref={place}>
            {loaded === null ? (
                <div
                    className="h-[660px] rounded-[28px] bg-primary-100 px-4 py-5 desktop:rounded-[36px] desktop:p-9"
                    data-bar-rival=""
                >
                    <h3 className="sr-only">{t('write')}</h3>
                    {hasFailed && <MissingPart load={form.load} />}
                </div>
            ) : (
                <loaded.ReviewForm {...props} orderKey={orderKey} />
            )}
        </div>
    );
}
