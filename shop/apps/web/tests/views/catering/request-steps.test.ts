import { describe, expect, it } from 'vitest';

import { DrawingName } from '~/components/drawings';
import { requestSteps } from '~/views/catering/request-steps';

const ADDRESS = { city: 'Voorbeeldstad', street: 'Voorbeeldstraat 1' };
const THREE =
    'Je vertelt ons wat je wilt. We bellen je binnen 1 dag. Vul alles in!';

describe('requestSteps', () => {
    it('makes three steps of three sentences and the pickup of the shop', () => {
        expect(requestSteps(THREE, ADDRESS)).toEqual({
            steps: [
                {
                    drawing: DrawingName.Phone,
                    text: 'Je vertelt ons wat je wilt.',
                },
                {
                    drawing: DrawingName.Chat,
                    text: 'We bellen je binnen 1 dag.',
                },
                {
                    drawing: DrawingName.Bag,
                    text: 'Je haalt je bestelling op bij Minomarkt, Voorbeeldstraat 1 in Voorbeeldstad.',
                },
            ],
            text: 'Vul alles in!',
        });
    });

    it.each([
        ['none', ''],
        ['two', 'Bel ons. We helpen je.'],
        ['four', `${THREE} Tot snel.`],
    ])('keeps %s as normal text', (_number, text) => {
        expect(requestSteps(text, ADDRESS)).toEqual({ steps: [], text });
    });

    it('does not break at the dot inside a number', () => {
        const { steps } = requestSteps(
            'Bel ons voor 20.15 uur. Vanaf € 12.50 per persoon. Tot dan.',
            ADDRESS,
        );
        expect(steps.map(({ text }) => text).slice(0, 2)).toEqual([
            'Bel ons voor 20.15 uur.',
            'Vanaf € 12.50 per persoon.',
        ]);
    });

    it('keeps the text without an address to pick up at', () => {
        expect(requestSteps(THREE, null)).toEqual({ steps: [], text: THREE });
        expect(requestSteps(THREE, { ...ADDRESS, street: '' }).steps).toEqual(
            [],
        );
    });
});
