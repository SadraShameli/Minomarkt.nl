import type {
    ItemTaxCalculationLine,
    ShippingTaxCalculationLine,
    TaxCalculationContext,
    TaxRateDTO,
} from '@medusajs/framework/types';
import { VatClass } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { VatService } from '../../../src/modules/vat/service.ts';

const DEPOSIT = 'prod_deposit';

const provider = new VatService();

function makeRule(code: string): TaxRateDTO {
    return {
        id: `txr_${code}`,
        code,
        name: `Btw ${code}`,
        rate: 99,
        metadata: null,
        tax_region_id: 'txreg_1',
        is_combinable: false,
        is_default: false,
        created_at: '2027-01-01T00:00:00.000Z',
        updated_at: '2027-01-01T00:00:00.000Z',
        deleted_at: null,
        created_by: null,
    };
}

function makeLine(
    productId: string,
    ...codes: string[]
): ItemTaxCalculationLine {
    return {
        line_item: { id: `line_${productId}`, product_id: productId },
        rates: codes.map(makeRule),
    };
}

const context: TaxCalculationContext = {
    address: { country_code: 'nl' },
    additional_context: {
        taxDay: '2027-01-09',
        rates: { low: 950, high: 2100 },
        depositProductId: DEPOSIT,
    },
};

describe('the VAT provider', () => {
    it('takes the percentage of the class, never that of the rule', async () => {
        const lines = await provider.getTaxLines(
            [makeLine('soup', VatClass.Low), makeLine('beer', VatClass.High)],
            [],
            context,
        );
        expect(
            lines.map(({ code, line_item_id, rate }) => ({
                code,
                line_item_id,
                rate,
            })),
        ).toEqual([
            { code: 'low', line_item_id: 'line_soup', rate: 9.5 },
            { code: 'high', line_item_id: 'line_beer', rate: 21 },
        ]);
    });

    it('gives a separate deposit no VAT line', async () => {
        await expect(
            provider.getTaxLines([makeLine(DEPOSIT)], [], context),
        ).resolves.toEqual([]);
    });

    it('gives the pickup way no VAT line', async () => {
        const pickup: ShippingTaxCalculationLine = {
            shipping_line: { id: 'casm_1', shipping_option_id: 'so_1' },
            rates: [],
        };
        await expect(
            provider.getTaxLines([], [pickup], context),
        ).resolves.toEqual([]);
    });

    it.each([
        ['no rule', makeLine('soup')],
        ['a rule of another class', makeLine('soup', 'zero')],
    ])('stops at a dish with %s', async (_name, line) => {
        await expect(
            provider.getTaxLines([line], [], context),
        ).rejects.toThrow('Product soup has no VAT class.');
    });

    it('stops when nobody passed the percentages', async () => {
        await expect(
            provider.getTaxLines([makeLine('soup', VatClass.Low)], [], {
                address: { country_code: 'nl' },
            }),
        ).rejects.toThrow();
    });
});
