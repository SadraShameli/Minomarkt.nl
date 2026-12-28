import { Access, Method, ProofPlace } from './types';
import type { PartRules } from './types';

export const money: PartRules = {
    rules: [
        {
            address: '/webhooks/mollie',
            method: Method.Post,
            proof: { name: 'id', place: ProofPlace.Body },
            role: Access.Machine,
        },
    ],
};
