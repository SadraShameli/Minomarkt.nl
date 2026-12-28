import { Access, Method, ProofPlace } from './types';
import type { PartRules } from './types';

export const mailEvents: PartRules = {
    rules: [
        {
            address: '/mail-events',
            body: { preserveRawBody: true },
            method: Method.Post,
            proof: {
                name: 'x-lettermint-signature',
                place: ProofPlace.Header,
            },
            role: Access.Machine,
        },
    ],
};
