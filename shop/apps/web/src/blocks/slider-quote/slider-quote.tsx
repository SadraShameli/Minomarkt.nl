import * as z from 'zod';

import { readSettings } from '~/server/shop';
import { actionOf } from '~/views/parts/actions';
import { LinkValue, Words } from '~/views/parts/block-values';
import { quotesOf } from '~/views/parts/quotes-of';
import { ReviewSlider } from '~/views/parts/review-slider';
import { answerOrNull } from '~/views/parts/shop-answer';
import type { BlockProps } from '~/views/types';

const Values = z.object({ button: LinkValue, title: Words });

export async function SliderQuote({ block }: BlockProps) {
    const quotes = await quotesOf(block);
    if (quotes.length === 0) {
        return null;
    }
    const settings = answerOrNull(await readSettings());
    const { button, title } = Values.parse(block);

    return (
        <ReviewSlider
            googleUrl={settings?.reviews.googleUrl ?? ''}
            link={actionOf(button)}
            quotes={quotes}
            title={title}
        />
    );
}
