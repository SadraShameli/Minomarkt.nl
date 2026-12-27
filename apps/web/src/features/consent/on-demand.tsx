'use client';

import dynamic from 'next/dynamic';

import { askedAgain } from '~/components/late-part';

import { prepareChoice } from './consent';

export const ConsentSwitches = dynamic(
    askedAgain(async () => {
        const [{ ConsentSwitches: Switches }] = await Promise.all([
            import('./switches'),
            prepareChoice(),
        ]);
        return Switches;
    }),
);
