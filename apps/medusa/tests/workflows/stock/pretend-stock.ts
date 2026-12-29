import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';

import { CHOICES_MODULE } from '~/modules/choices/index';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import { StockBack } from '~/modules/payments/stock-back';

export const ORDER = 'order_invented';
export const LINE = 'ordli_invented';
export const DISH = 'prod_invented';
export const DISH_VARIANT = 'variant_dish';
export const CHOICE = 'choice_invented';
export const CHOICE_VARIANT = 'variant_choice';
export const PLACE = 'sloc_invented';

interface Reservation {
    allow_backorder?: boolean;
    external_id?: string | null;
    id: string;
    inventory_item_id: string;
    line_item_id?: string | null;
    location_id: string;
    metadata?: Record<string, unknown> | null;
    quantity: number;
}

type NewReservation = Omit<Reservation, 'id'>;

interface PretendRefund {
    readonly id: string;
    readonly stock_back: StockBack;
    readonly stock_back_at: Date | null;
}

interface Adjustment {
    adjustment: number;
    inventoryItemId: string;
    locationId: string;
}

interface Question {
    entity: string;
    filters: {
        $or?: { external_id: { $like: string } }[];
        id?: string | string[];
        inventory_item_id?: string | string[];
    };
}

export function itemOf(variantId: string): string {
    return `item_${variantId}`;
}

export class PretendStock {
    readonly stocked = new Map<string, number>();
    readonly scope: MedusaContainer = createMedusaContainer();
    allowsBackorder = false;
    fulfilled = 0;
    lowAt: number | null = null;
    pieces = 2;
    isDishCounted = true;
    refunds: PretendRefund[] = [];
    reservations: Reservation[] = [];
    private readonly removed = new Map<string, Reservation>();
    private made = 0;
    readonly MedusaContextIndex_ = {
        adjustInventory: 3,
        createReservationItems: 1,
        deleteReservationItems: 1,
        restoreReservationItems: 2,
        softDeleteReservationItems: 2,
        updateReservationItems: 1,
    };
    readonly baseRepository_ = {
        transaction: async <Result>(
            work: (transactionManager: object) => Promise<Result>,
        ): Promise<Result> => {
            const { refunds, reservations } = this;
            const stocked = [...this.stocked];
            try {
                return await work({ execute: this.markRefund });
            } catch (error) {
                this.refunds = refunds;
                this.reservations = reservations;
                this.stocked.clear();
                for (const [itemId, pieces] of stocked) {
                    this.stocked.set(itemId, pieces);
                }
                throw error;
            }
        },
    };

    constructor() {
        this.scope.register({
            [CHOICES_MODULE]: asValue({
                listChoices: async () => [
                    {
                        id: CHOICE,
                        label: 'Knoflooksaus',
                        variant_id: CHOICE_VARIANT,
                    },
                ],
                listDishChoices: async () => [],
            }),
            [ContainerRegistrationKeys.QUERY]: asValue({
                graph: async (question: Question) => ({
                    data: this.answer(question),
                }),
            }),
            [Modules.INVENTORY]: asValue(this),
            [PAYMENTS_MODULE]: asValue({
                listRefundRecords: async ({ id }: { id?: string }) =>
                    this.refunds.filter((one) =>
                        id === undefined
                            ? one.stock_back_at !== null
                            : one.id === id && one.stock_back_at === null,
                    ),
            }),
            [Modules.LOCKING]: asValue({
                execute: async (
                    _keys: string[],
                    work: () => Promise<unknown>,
                ) => work(),
            }),
        });
    }

    free(variantId: string): number {
        const itemId = itemOf(variantId);
        const reserved = this.reservations
            .filter((row) => row.inventory_item_id === itemId)
            .reduce((sum, { quantity }) => sum + quantity, 0);
        return (this.stocked.get(itemId) ?? 0) - reserved;
    }

    stock(variantId: string, pieces: number): void {
        this.stocked.set(itemOf(variantId), pieces);
    }

    pieceCount(variantId: string): number | undefined {
        return this.stocked.get(itemOf(variantId));
    }

    refund(id: string, pieces: number): void {
        this.refunds = [
            ...this.refunds,
            {
                id,
                stock_back: {
                    choices: [],
                    dishes: [{ lineId: LINE, pieces }],
                },
                stock_back_at: null,
            },
        ];
    }

    private readonly markRefund = async (
        _statement: string,
        [stock, isDone, id]: [string, boolean, string],
    ): Promise<void> => {
        this.refunds = this.refunds.map((one) =>
            one.id === id
                ? {
                      id,
                      stock_back: StockBack.parse(JSON.parse(stock)),
                      stock_back_at: isDone ? new Date() : null,
                  }
                : one,
        );
    };

    reserveDish(): void {
        this.add({
            inventory_item_id: itemOf(DISH_VARIANT),
            line_item_id: LINE,
            location_id: PLACE,
            quantity: this.pieces,
        });
    }

    fulfilDish(): void {
        this.reservations = this.reservations.filter(
            ({ line_item_id }) => line_item_id !== LINE,
        );
        this.fulfilled = this.pieces;
        this.adjust(itemOf(DISH_VARIANT), -this.pieces);
    }

    cancelFulfilment(): void {
        this.adjust(itemOf(DISH_VARIANT), this.fulfilled);
        this.fulfilled = 0;
        this.reserveDish();
    }

    async listInventoryLevels({
        inventory_item_id,
    }: {
        inventory_item_id: string[];
    }) {
        return [DISH_VARIANT, CHOICE_VARIANT]
            .filter((id) => inventory_item_id.includes(itemOf(id)))
            .map((id) => ({
                available_quantity: this.free(id),
                inventory_item_id: itemOf(id),
                location_id: PLACE,
            }));
    }

    async listReservationItems({ line_item_id }: { line_item_id: string[] }) {
        return this.reservations.filter(
            (row) =>
                row.line_item_id && line_item_id.includes(row.line_item_id),
        );
    }

    async createReservationItems(input: NewReservation | NewReservation[]) {
        return Array.isArray(input)
            ? input.map((row) => this.add(row))
            : this.add(input);
    }

    async updateReservationItems(
        changes: readonly (Partial<Reservation> & { id: string })[],
    ) {
        this.reservations = this.reservations.map((row) => ({
            ...row,
            ...changes.find(({ id }) => id === row.id),
        }));
    }

    async softDeleteReservationItems(ids: string[]) {
        this.remove(ids);
    }

    async deleteReservationItems(ids: string[]) {
        this.remove(ids);
    }

    async restoreReservationItems(ids: string[]) {
        for (const id of ids) {
            const row = this.removed.get(id);
            if (row === undefined) {
                continue;
            }
            this.reservations = [...this.reservations, row];
            this.removed.delete(id);
        }
    }

    async adjustInventory(
        first: string | Adjustment[],
        _place?: string,
        adjustment = 0,
        context?: { readonly transactionManager?: object },
    ) {
        if (context?.transactionManager === undefined) {
            throw new Error('The stock changes outside its transaction.');
        }
        if (typeof first === 'string') {
            this.adjust(first, adjustment);
            return;
        }
        for (const change of first) {
            this.adjust(change.inventoryItemId, change.adjustment);
        }
    }

    private add(row: NewReservation): Reservation {
        this.made += 1;
        const added = {
            ...row,
            id: `resitem_${String(this.made).padStart(4, '0')}`,
        };
        this.reservations = [...this.reservations, added];
        return added;
    }

    private remove(ids: string[]): void {
        for (const row of this.reservations) {
            if (ids.includes(row.id)) {
                this.removed.set(row.id, row);
            }
        }
        this.reservations = this.reservations.filter(
            ({ id }) => !ids.includes(id),
        );
    }

    private adjust(itemId: string, pieces: number): void {
        this.stocked.set(itemId, (this.stocked.get(itemId) ?? 0) + pieces);
    }

    private answer({ entity, filters }: Question): unknown[] {
        if (entity === 'order') {
            return [this.order()];
        }
        if (entity === 'product_variant') {
            return [filters.id ?? []].flat().flatMap((id) => this.variant(id));
        }
        if (entity === 'product_variant_inventory_item') {
            return [filters.inventory_item_id ?? []].flat().map((itemId) => ({
                variant_id: itemId.slice('item_'.length),
            }));
        }
        const starts = filters.$or?.map(({ external_id }) =>
            external_id.$like.slice(0, -1),
        );
        return this.reservations.filter((row) =>
            starts === undefined
                ? filters.inventory_item_id?.includes(row.inventory_item_id)
                : starts.some((start) => row.external_id?.startsWith(start)),
        );
    }

    private order() {
        return {
            display_id: 1201,
            fulfillments: [
                null,
                {
                    canceled_at: null,
                    items:
                        this.fulfilled === 0
                            ? []
                            : [
                                  {
                                      inventory_item_id: itemOf(DISH_VARIANT),
                                      line_item_id: LINE,
                                      quantity: this.fulfilled,
                                  },
                              ],
                    location_id: PLACE,
                },
            ],
            items: [
                {
                    detail: { fulfilled_quantity: this.fulfilled },
                    id: LINE,
                    metadata: {
                        choices: [
                            {
                                choiceId: CHOICE,
                                groupId: 'chgroup_invented',
                                groupTitle: 'Saus',
                                label: 'Knoflooksaus',
                                priceCents: 50,
                            },
                        ],
                    },
                    product_id: DISH,
                    quantity: this.pieces,
                    variant_id: DISH_VARIANT,
                },
            ],
        };
    }

    private variant(id: string) {
        const isCounted = id !== DISH_VARIANT || this.isDishCounted;
        return isCounted && this.stocked.has(itemOf(id))
            ? [
                  {
                      allow_backorder: this.allowsBackorder,
                      id,
                      inventory_items: [
                          {
                              inventory: {
                                  location_levels: [{ location_id: PLACE }],
                              },
                              inventory_item_id: itemOf(id),
                          },
                      ],
                      product: {
                          dish_details: { low_stock_at: this.lowAt },
                          id: DISH,
                          title: 'Testgerecht',
                      },
                  },
              ]
            : [];
    }
}
