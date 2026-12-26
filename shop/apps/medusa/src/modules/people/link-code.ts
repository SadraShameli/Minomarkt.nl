import { createHash, randomBytes } from 'node:crypto';

import { LinkKind } from '@minomarkt/shared/values/people';

const CODE_BYTES = 32;
const NEW_PARAMETER = 'code';

const OLD_PARAMETERS: Readonly<Partial<Record<LinkKind, string>>> = {
    [LinkKind.SignIn]: 'mino_auth',
    [LinkKind.EmailChange]: 'mino_email_link',
    [LinkKind.EmailUndo]: 'mino_email_undo',
};

export function parameterOf(kind: LinkKind): string {
    return OLD_PARAMETERS[kind] ?? NEW_PARAMETER;
}

export function makeLinkCode(): string {
    return randomBytes(CODE_BYTES).toString('hex');
}

export function hashLinkCode(kind: LinkKind, code: string): string {
    return createHash('sha256')
        .update(`${OLD_PARAMETERS[kind] ?? kind}${code}`)
        .digest('hex');
}
