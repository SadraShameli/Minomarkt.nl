'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

import { CONSENT_OPENER_MARK } from './texts';
import { followLayout, isOpenerAside } from './use-place';

export function ConsentOpener() {
    const t = useTranslations('consent');
    const button = useRef<HTMLButtonElement>(null);
    const [isAside, setIsAside] = useState(false);

    useEffect(
        () =>
            followLayout(() => {
                if (button.current) {
                    setIsAside(isOpenerAside(button.current));
                }
            }),
        [],
    );

    return (
        <Button
            aria-haspopup="dialog"
            className={cn(
                'mt-5.75 transition-[background-color,opacity,visibility] duration-250 desktop:fixed desktop:end-6 desktop:bottom-6 desktop:z-54 desktop:mt-0 desktop:bg-white desktop:shadow-float desktop:hover:bg-primary-200 print:hidden noscript:hidden desktop:max-2xl:with-bar:bottom-above-bar [:root:has([data-consent-notice])_&]:hidden',
                isAside && 'desktop:invisible desktop:opacity-0',
            )}
            ref={button}
            size="xs"
            variant="secondary"
            {...{ [CONSENT_OPENER_MARK]: '' }}
        >
            {t('open')}
        </Button>
    );
}
