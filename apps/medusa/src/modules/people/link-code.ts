import { createHash, randomBytes } from 'node:crypto';

import { LinkKind } from '@minomarkt/shared/values/people';

const CODE_BYTES = 32;
const USUAL_PARAMETER = 'code';

const PARAMETERS: Readonly<Partial<Record<LinkKind, string>>> = {
    [LinkKind.SignIn]: 'inloggen',
    [LinkKind.EmailChange]: 'adres',
    [LinkKind.EmailUndo]: 'herstel',
};

export function parameterOf(kind: LinkKind): string {
    return PARAMETERS[kind] ?? USUAL_PARAMETER;
}

export function makeLinkCode(): string {
    return randomBytes(CODE_BYTES).toString('hex');
}

export function hashLinkCode(kind: LinkKind, code: string): string {
    return createHash('sha256').update(`${kind}${code}`).digest('hex');
}
