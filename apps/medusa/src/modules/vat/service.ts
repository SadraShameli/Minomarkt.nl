import type {
    ITaxProvider,
    ItemTaxCalculationLine,
    ItemTaxLineDTO,
    ShippingTaxCalculationLine,
    TaxCalculationContext,
} from '@medusajs/framework/types';
import { MedusaError } from '@medusajs/framework/utils';
import { Day, Id, VatRate } from '@minomarkt/shared/shapes/basics';
import { VatClass } from '@minomarkt/shared/values/order';
import { z } from 'zod';

const HUNDREDTHS = 100;

export const VatContext = z.object({
    taxDay: Day,
    rates: z.object({ [VatClass.Low]: VatRate, [VatClass.High]: VatRate }),
    depositProductId: Id.nullable(),
});
export type VatContext = z.infer<typeof VatContext>;

const ClassOfRule = z.enum(VatClass);

export class VatService implements ITaxProvider {
    static identifier = 'vat';

    getIdentifier(): string {
        return VatService.identifier;
    }

    async getTaxLines(
        itemLines: ItemTaxCalculationLine[],
        _shippingLines: ShippingTaxCalculationLine[],
        context: TaxCalculationContext,
    ): Promise<ItemTaxLineDTO[]> {
        const { depositProductId, rates } = VatContext.parse(
            context.additional_context,
        );
        return itemLines
            .filter(
                ({ line_item }) => line_item.product_id !== depositProductId,
            )
            .map(({ line_item, rates: rules }) => {
                const [rule] = rules;
                const vatClass = ClassOfRule.safeParse(rule?.code);
                if (!rule || !vatClass.success) {
                    throw new MedusaError(
                        MedusaError.Types.UNEXPECTED_STATE,
                        `Product ${line_item.product_id} has no VAT class.`,
                    );
                }
                return {
                    code: vatClass.data,
                    line_item_id: line_item.id,
                    name: rule.name,
                    provider_id: this.getIdentifier(),
                    rate: rates[vatClass.data] / HUNDREDTHS,
                    rate_id: rule.id,
                };
            });
    }
}
