import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, it } from 'vitest';

import { HoldFaults } from '~/components/frame/hold-faults';
import { answerInTime } from '~/lib/answer-in-time';
import { faults as dutch } from '~/lib/i18n/messages/nl/faults';
import { faults as polish } from '~/lib/i18n/messages/pl/faults';
import { holdPageFaults, pageFaults } from '~/lib/i18n/page-faults';

const DUTCH = { ...dutch, locale: 'nl' } as const;

afterEach(() => {
    holdPageFaults(DUTCH);
});

it('is Dutch until a page says otherwise', () => {
    expect(pageFaults()).toEqual(DUTCH);
});

it('gives a fault outside React the words of the page', async () => {
    render(
        <NextIntlClientProvider locale="pl" messages={{ faults: polish }}>
            <HoldFaults />
        </NextIntlClientProvider>,
    );
    expect(pageFaults().locale).toBe('pl');
    await expect(
        answerInTime(() => Promise.reject(new Error('Away'))),
    ).resolves.toBe(polish.general);
});
