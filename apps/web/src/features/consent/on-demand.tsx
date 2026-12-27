'use client';

import dynamic from 'next/dynamic';

import { prepareChoice } from './consent';

export const ConsentSwitches = dynamic(async () => {
    const [{ ConsentSwitches: Switches }] = await Promise.all([
        import('./switches'),
        prepareChoice(),
    ]);
    return Switches;
});
