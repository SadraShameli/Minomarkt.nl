import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';

import { PEOPLE_MODULE } from '~/modules/people/index';

export const CONFIRMED_AT = new Date('2027-01-05T12:00:00.000Z');

export interface AlertRow {
    readonly confirmed_at: Date | null;
    readonly dish_id: string;
    readonly email: string;
    readonly id: string;
    readonly language: string;
    readonly sent_at: Date | null;
    readonly stopped_at: Date | null;
}

interface AlertFilters {
    readonly confirmed_at?: object;
    readonly dish_id?: readonly string[];
    readonly id?: string;
    readonly sent_at?: null;
    readonly stopped_at?: null;
}

export function alertRow(changes: Partial<AlertRow> = {}): AlertRow {
    return {
        confirmed_at: CONFIRMED_AT,
        dish_id: 'dish',
        email: 'gast@example.test',
        id: 'stockal_1',
        language: 'nl',
        sent_at: null,
        stopped_at: null,
        ...changes,
    };
}

export class InventedPeople {
    public rows: AlertRow[] = [];

    public async listStockAlerts(filters: AlertFilters): Promise<AlertRow[]> {
        return this.rows.filter(
            (row) =>
                (filters.id === undefined || row.id === filters.id) &&
                (filters.dish_id === undefined ||
                    filters.dish_id.includes(row.dish_id)) &&
                (filters.confirmed_at === undefined ||
                    row.confirmed_at !== null) &&
                (filters.sent_at === undefined || row.sent_at === null) &&
                (filters.stopped_at === undefined || row.stopped_at === null),
        );
    }

    public async updateStockAlerts(
        changes: Partial<AlertRow> & { readonly id: string },
    ): Promise<void> {
        this.rows = this.rows.map((row) =>
            row.id === changes.id ? { ...row, ...changes } : row,
        );
    }
}

export function scopeWith(people: object): MedusaContainer {
    const scope = createMedusaContainer();
    scope.register(PEOPLE_MODULE, asValue(people));
    scope.register(
        Modules.LOCKING,
        asValue({ execute: (_: string, work: () => unknown) => work() }),
    );
    return scope;
}
