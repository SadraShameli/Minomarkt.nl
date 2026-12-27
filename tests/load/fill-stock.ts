import { dishes } from '@minomarkt/infra/start-data/data/dishes';
import { SQL } from 'bun';
import { z } from 'zod';

const FEW_PORTIONS = 20;

const Filled = z.array(z.object({ id: z.string() }));

const settings = z
    .object({
        MEDUSA_DATABASE_URL: z.url(),
        SHOP_MODE: z.enum(['local', 'test']),
    })
    .parse(process.env);

const scarce = dishes.find(
    ({ stock }) => stock !== null && stock > 0 && stock <= FEW_PORTIONS,
);
if (!scarce?.stock) {
    throw new Error('No invented dish has only a few portions.');
}

const sql = new SQL(settings.MEDUSA_DATABASE_URL, { max: 1 });
try {
    const filled = Filled.parse(
        await sql`
            update inventory_level
            set stocked_quantity = reserved_quantity + ${scarce.stock}::int,
                raw_stocked_quantity = jsonb_build_object(
                    'value', (reserved_quantity + ${scarce.stock}::int)::text,
                    'precision', 20
                )
            where deleted_at is null and inventory_item_id in (
                select stock.inventory_item_id
                from product_variant_inventory_item stock
                join product_variant variant on variant.id = stock.variant_id
                join product on product.id = variant.product_id
                where product.handle = ${scarce.address}
                    and stock.deleted_at is null
            )
            returning id`,
    );
    if (filled.length === 0) {
        throw new Error(
            `${scarce.name} is not in this shop. Fill it with the invented data first.`,
        );
    }
    console.log(`${scarce.name} has ${scarce.stock} portions again.`);
} finally {
    await sql.close();
}
