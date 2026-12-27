import { Access, Method, ProofPlace } from './types.ts';
import type { PartRules } from './types.ts';

export const money: PartRules = {
    rules: [
        {
            address: '/wp-json/mollie/v1/webhook',
            method: Method.Post,
            proof: { name: 'id', place: ProofPlace.Body },
            role: Access.Machine,
        },
    ],
};
