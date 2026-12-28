import { zodValidator } from '@medusajs/framework';
import type { z } from 'zod';

export async function readExactBody<Schema extends z.ZodType>(
    schema: Schema,
    body: unknown,
): Promise<z.output<Schema>> {
    const accepted: unknown = await zodValidator(schema, body);
    return schema.parse(accepted);
}
