import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportBlock, ReportValue } from '@minomarkt/shared/shapes/report';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readSettings } from '~/modules/system/settings/read';
import {
    readStoredSale,
    type StoredSale,
    variantOf,
} from '~/workflows/menu/stored-catalogue';
import { count, text } from '~/workflows/reports/read/view';

import { sortedTable, type StandardQuestion, StockFilter } from './question';

const COLUMNS = ['Naam', 'Soort', 'Productnummer', 'Stand', 'Aantal'];

interface StockRow {
    readonly isOn: boolean;
    readonly kind: string;
    readonly lowAt: number;
    readonly name: string;
    readonly productNumber: string | null;
    readonly stock: number | null;
}

function dishRows(stored: StoredSale, lowStockAt: number): StockRow[] {
    return stored.dishes.map((dish) => {
        const variant = variantOf(dish, stored.dishChoices);
        const details = stored.details.find(
            ({ product_id }) => product_id === dish.id,
        );
        return {
            isOn: details?.available ?? true,
            kind: 'Gerecht',
            lowAt: details?.low_stock_at ?? lowStockAt,
            name: dish.title,
            productNumber: variant?.sku ?? null,
            stock: stored.stock.get(variant?.id ?? '') ?? null,
        };
    });
}

function choiceRows(stored: StoredSale, lowStockAt: number): StockRow[] {
    const ofChoice = { kind: 'Keuze', lowAt: lowStockAt, productNumber: null };
    const dishNames = new Map(
        stored.dishes.map(({ id, title }) => [id, title]),
    );
    const own = stored.dishChoices.flatMap((dishChoice): StockRow[] => {
        const choice = stored.choices.find(
            ({ id }) => id === dishChoice.choice_id,
        );
        const dish = dishNames.get(dishChoice.product_id);
        return dishChoice.variant_id === null || !choice || !dish
            ? []
            : [
                  {
                      ...ofChoice,
                      isOn: dishChoice.available ?? choice.available,
                      name: `${dishChoice.label ?? choice.label} (${dish})`,
                      stock: stored.stock.get(dishChoice.variant_id) ?? null,
                  },
              ];
    });
    return [
        ...stored.choices.map((choice) => ({
            ...ofChoice,
            isOn: choice.available,
            name: choice.label,
            stock: stored.stock.get(choice.variant_id) ?? null,
        })),
        ...own,
    ];
}

function fits({ lowAt, stock }: StockRow, filter: StockFilter): boolean {
    switch (filter) {
        case StockFilter.All: {
            return true;
        }
        case StockFilter.Low: {
            return stock !== null && stock > 0 && stock <= lowAt;
        }
        case StockFilter.SoldOut: {
            return stock === 0;
        }
    }
}

function cellsOf(row: StockRow): (ReportValue | null)[] {
    return [
        text(row.name),
        text(row.kind),
        row.productNumber === null ? null : text(row.productNumber),
        text(row.isOn ? 'Aan' : 'Uit'),
        row.stock === null ? text('Onbeperkt') : count(row.stock),
    ];
}

export async function stockReport(
    scope: MedusaContainer,
    { sort, stock: filter }: StandardQuestion,
    now: Date,
): Promise<ReportBlock[]> {
    const [stored, { lowStockAt }] = await Promise.all([
        readStoredSale(scope, now),
        readSettings(SettingGroup.Ordering),
    ]);
    const rows = [
        ...dishRows(stored, lowStockAt),
        ...choiceRows(stored, lowStockAt),
    ].filter((row) => fits(row, filter));
    const byName = { column: 0, descending: false };
    return [
        sortedTable('Voorraad', COLUMNS, rows.map(cellsOf), sort ?? byName),
    ];
}
