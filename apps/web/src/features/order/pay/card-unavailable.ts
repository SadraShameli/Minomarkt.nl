'use server';

import { isProblem } from '@minomarkt/shared/shapes/answers';

import { reportCardFailure } from '~/server/shop';

export async function cardUnavailable(): Promise<void> {
    if (isProblem(await reportCardFailure())) {
        throw new Error('Could not report an unavailable card form');
    }
}
