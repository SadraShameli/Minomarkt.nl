import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { z } from 'zod';

import { phoneDigitsOf } from '~/workflows/customers/read/find-people';
import { DIGITS_OF_PHONE } from '~/workflows/customers/read/person-rows';
import { removeLooseAddresses } from '~/workflows/running/clean-up/addresses';
import { removeCarts } from '~/workflows/running/clean-up/carts';

import {
    done,
    nothingToExport,
    type PersonData,
    type PersonSource,
    PersonSourceName,
} from './source';

const LOCK_TIMES = { expire: 120, timeout: 30 };

const Found = z.object({ rows: z.array(z.object({ id: z.string() })) });

const HAS_NO_ORDER = `not exists (
    select 1 from "order_cart" where "order_cart"."cart_id" = "cart"."id"
)`;

const OPEN_CARTS = `
    select "cart"."id" from "cart"
    left join "cart_address" as "address"
        on "address"."id" in (
            "cart"."shipping_address_id", "cart"."billing_address_id"
        )
    where ${HAS_NO_ORDER} and (
        "cart"."customer_id" = any(?)
        or lower(trim("cart"."email")) = any(?)
        or ${DIGITS_OF_PHONE('"address"."phone"')} = any(?)
    )
    group by "cart"."id" order by "cart"."id"`;

const ONE_OPEN_CART = `
    select "cart"."id" from "cart" where "cart"."id" = ? and ${HAS_NO_ORDER}`;

async function findCarts(
    scope: MedusaContainer,
    question: string,
    values: readonly (string | string[])[],
): Promise<string[]> {
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(question, values);
    return Found.parse(found).rows.map(({ id }) => id);
}

function findOpenCarts(
    scope: MedusaContainer,
    { customerIds, ownEmails, phones }: PersonData,
): Promise<string[]> {
    return findCarts(scope, OPEN_CARTS, [
        [...customerIds],
        [...ownEmails],
        phones.flatMap((phone) => phoneDigitsOf(phone) ?? []),
    ]);
}

export const carts: PersonSource = {
    erase: async (scope, person) => {
        const cartIds = await findOpenCarts(scope, person);
        for (const cartId of cartIds) {
            await scope.resolve(Modules.LOCKING).execute(
                cartId,
                async () => {
                    await removeCarts(
                        scope,
                        await findCarts(scope, ONE_OPEN_CART, [cartId]),
                    );
                },
                LOCK_TIMES,
            );
        }
        return done(cartIds.length);
    },
    export: nothingToExport,
    name: PersonSourceName.Carts,
    tables: ['cart'],
};

export const looseAddresses: PersonSource = {
    erase: async (scope) => {
        await removeLooseAddresses(scope, new Date());
        return done(0);
    },
    export: nothingToExport,
    name: PersonSourceName.LooseAddresses,
    tables: ['cart_address'],
};
