'use client';

import { useInView } from 'motion/react';
import { useTranslations } from 'next-intl';
import { type ComponentType, useEffect, useRef, useState } from 'react';

import { showMissingPart } from '~/components/messages';

import type { ReviewFormProps } from './review-form';

const KEY_PARAMETER = 'key';
const NEAR_VIEW = '600px 0px';

function useOrderKey(): string | undefined {
    const [orderKey, setOrderKey] = useState<string>();

    useEffect(() => {
        const afterRouter = window.setTimeout(() => {
            const address = new URL(window.location.href);
            const key = address.searchParams.get(KEY_PARAMETER);
            if (key !== null) {
                setOrderKey(key);
                address.searchParams.delete(KEY_PARAMETER);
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
    const [Form, setForm] = useState<ComponentType<ReviewFormProps> | null>(
        null,
    );

    useEffect(() => {
        if (isNear) {
            import('./review-form').then(({ ReviewForm }) => {
                setForm(() => ReviewForm);
            }, showMissingPart);
        }
    }, [isNear]);

    return (
        <div className="noscript:hidden" ref={place}>
            {Form === null ? (
                <div
                    className="h-[660px] rounded-[28px] bg-primary-100 desktop:rounded-[36px]"
                    data-bar-rival=""
                >
                    <h3 className="sr-only">{t('write')}</h3>
                </div>
            ) : (
                <Form {...props} orderKey={orderKey} />
            )}
        </div>
    );
}
