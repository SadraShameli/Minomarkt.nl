import * as z from 'zod';

import { LONGEST_NAME } from '../values/lengths.ts';
import { Id } from './basics.ts';

const name = z.string().trim().max(LONGEST_NAME);
const medusaText = z.string().nullable();

export const PostcodeQuestion = z.object({
    postcode: z.string().trim().max(20),
    number: z.string().trim().max(20),
    addition: z.string().trim().max(20).default(''),
});
export type PostcodeQuestion = z.infer<typeof PostcodeQuestion>;

export const FoundAddress = z.object({
    street: z.string(),
    city: z.string(),
});
export type FoundAddress = z.infer<typeof FoundAddress>;

export const MedusaAddress = z.object({
    id: Id,
    address_name: medusaText,
    first_name: medusaText,
    last_name: medusaText,
    company: medusaText,
    address_1: medusaText,
    address_2: medusaText,
    postal_code: medusaText,
    city: medusaText,
    phone: medusaText,
    is_default_shipping: z.boolean(),
});
export type MedusaAddress = z.infer<typeof MedusaAddress>;

export const MedusaCustomer = z.object({
    id: Id,
    email: medusaText,
    first_name: medusaText,
    last_name: medusaText,
    phone: medusaText,
    addresses: z.array(MedusaAddress),
});
export type MedusaCustomer = z.infer<typeof MedusaCustomer>;

export const CustomerAnswer = z.object({
    customer: MedusaCustomer.pick({ id: true }),
});
export type CustomerAnswer = z.infer<typeof CustomerAnswer>;

export const CustomerWithAddresses = z.object({ customer: MedusaCustomer });
export type CustomerWithAddresses = z.infer<typeof CustomerWithAddresses>;

export const AddressesAnswer = z.object({
    addresses: z.array(MedusaAddress),
});
export type AddressesAnswer = z.infer<typeof AddressesAnswer>;

export const AddressIdsAnswer = z.object({
    addresses: z.array(MedusaAddress.pick({ id: true })),
});
export type AddressIdsAnswer = z.infer<typeof AddressIdsAnswer>;

export const RemovedAddress = z.object({
    id: Id,
    deleted: z.literal(true),
});
export type RemovedAddress = z.infer<typeof RemovedAddress>;

export const AddressInput = z
    .object({
        address_name: name,
        first_name: name,
        last_name: name,
        company: name,
        address_1: name,
        address_2: name,
        postal_code: name,
        city: name,
        country_code: z.literal('nl'),
        phone: name,
        is_default_shipping: z.boolean(),
    })
    .partial();
export type AddressInput = z.infer<typeof AddressInput>;
