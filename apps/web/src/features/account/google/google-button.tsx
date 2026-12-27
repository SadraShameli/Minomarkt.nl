'use client';

import type { GoogleStartInput } from '@minomarkt/shared/shapes/sign-in';
import { useTransition } from 'react';

import { GoogleColors } from '~/components/icons';
import { Button } from '~/components/ui/button';

import { goToGoogle } from './go-to-google';

export function GoogleButton(start: GoogleStartInput) {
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
            Doorgaan met Google
        </Button>
    );
}
