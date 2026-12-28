'use client';

import type { GoogleStartInput } from '@minomarkt/shared/shapes/sign-in';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';

import { GoogleColors } from '~/components/icons/google-colors';
import { Button } from '~/components/ui/button';

import { useGoogle } from './use-google';

export function GoogleButton(start: GoogleStartInput) {
    const t = useTranslations('signIn.card');
    const goToGoogle = useGoogle(null);
    const [isBusy, startGoing] = useTransition();

    return (
        <Button
            aria-disabled={isBusy}
            className="w-full"
            onClick={() => {
                if (!isBusy) {
                    startGoing(() => goToGoogle(start));
                }
            }}
            variant="secondary"
        >
            <GoogleColors className="size-size-22-24" />
            {t('google')}
        </Button>
    );
}
