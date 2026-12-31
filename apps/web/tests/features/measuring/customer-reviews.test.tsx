import { LOCALES } from '@minomarkt/shared/values/locale';
import { MeasuringChoice } from '@minomarkt/shared/values/people';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { act, render } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CustomerReviews } from '~/features/measuring/customer-reviews';

const { choice, loaded } = vi.hoisted(() => ({
    choice: { marketing: 'yes' },
    loaded: vi.fn(),
}));

vi.mock('~/features/consent/consent', () => ({
    useConsent: () => ({ ...choice, map: false, statistics: 'refused' }),
}));
vi.mock('next/script', () => {
    function InventedScript(props: { onReady: () => void; src: string }) {
        useEffect(() => {
            loaded(props.src);
            props.onReady();
        }, [props]);
        return null;
    }
    return { default: InventedScript };
});

const ORDER_PAGE = '/afrekenen/bestelling-ontvangen/1001/';
const ask = vi.fn();
const claimQuestion = vi.fn<() => Promise<boolean>>();
const cleanAddress = vi.fn();
const order = {
    number: '1001',
    email: 'customer@example.test',
    pickupDay: '2027-01-09',
    hasFailed: false,
};
const props = {
    claimQuestion,
    cleanAddress,
    mayLeave: true,
    merchantId: '123',
    order,
};

async function show(changed: Partial<typeof props> = {}): Promise<void> {
    await act(async () => {
        render(<CustomerReviews {...props} {...changed} />);
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    choice.marketing = MeasuringChoice.Yes;
    claimQuestion.mockResolvedValue(true);
    cleanAddress.mockImplementation(() => {
        window.history.replaceState(null, '', ORDER_PAGE);
    });
    window.history.replaceState(null, '', `${ORDER_PAGE}?code=invented`);
    Object.assign(window, {
        gapi: {
            load: (_: string, ready: () => void) => ready(),
            surveyoptin: { render: ask },
        },
    });
});

afterEach(() => {
    delete window.gapi;
    delete window.___gcfg;
});

describe("Google's question for a review", () => {
    it.each(LOCALES)('sets %s before the script loads', async (locale) => {
        const beforeLoad = vi.fn();
        loaded.mockImplementationOnce(() => {
            beforeLoad(window.___gcfg?.lang);
        });
        await act(async () => {
            render(withMessages(locale, <CustomerReviews {...props} />));
        });
        expect(beforeLoad).toHaveBeenCalledWith(locale);
    });

    it('is asked once, with its five fields', async () => {
        await show();
        expect(loaded).toHaveBeenCalledWith(
            'https://apis.google.com/js/platform.js',
        );
        expect(ask).toHaveBeenCalledWith({
            merchant_id: '123',
            order_id: '1001',
            email: 'customer@example.test',
            delivery_country: 'NL',
            estimated_delivery_date: '2027-01-09',
        });
        expect(claimQuestion).toHaveBeenCalledOnce();
    });

    it.each([
        ['outside the live shop', { mayLeave: false }],
        ['without a shop number', { merchantId: '' }],
        ['without an address', { order: { ...order, email: '' } }],
        ['for a failed order', { order: { ...order, hasFailed: true } }],
    ])('is not asked %s', async (_, changed) => {
        await show(changed);
        expect(claimQuestion).not.toHaveBeenCalled();
        expect(cleanAddress).not.toHaveBeenCalled();
        expect(loaded).not.toHaveBeenCalled();
    });

    it.each([MeasuringChoice.NotChosen, MeasuringChoice.Refused])(
        'is not asked when marketing is %s',
        async (marketing) => {
            choice.marketing = marketing;
            await show();
            expect(claimQuestion).not.toHaveBeenCalled();
            expect(loaded).not.toHaveBeenCalled();
        },
    );

    it('is not asked while the address holds the key', async () => {
        cleanAddress.mockImplementation(() => undefined);
        await show();
        expect(claimQuestion).not.toHaveBeenCalled();
        expect(loaded).not.toHaveBeenCalled();
    });

    it('is not asked at a second visit', async () => {
        claimQuestion.mockResolvedValue(false);
        await show();
        expect(claimQuestion).toHaveBeenCalledOnce();
        expect(loaded).not.toHaveBeenCalled();
    });
});
