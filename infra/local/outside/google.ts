import {
    GOOGLE_PERMISSIONS,
    GOOGLE_SCOPES,
} from '@minomarkt/medusa/src/lib/google/permissions';
import { GooglePermission } from '@minomarkt/shared/settings/google';
import * as z from 'zod';

import { answerFigures } from './google-figures.ts';
import { answerMenu } from './google-menu.ts';
import { answerMerchant } from './google-merchant.ts';
import { LEFT_OUT, PRETEND_CODE, type UseRedis } from './google-names.ts';

const SIGN_IN_HOST = 'accounts.google.com';
const TOKEN_ADDRESS = 'https://oauth2.googleapis.com/token';
const HOUR_IN_SECONDS = 3600;

const PretendCode = z
    .string()
    .transform((code) => code.split(LEFT_OUT))
    .pipe(z.tuple([z.literal(PRETEND_CODE)], z.enum(GooglePermission)))
    .transform(([, ...leftOut]) => leftOut);

function answer(body: object, status = 200): Response {
    return Response.json(body, { status });
}

function answerToken(form: URLSearchParams): Response {
    const token = {
        access_token: 'pretend-access',
        expires_in: HOUR_IN_SECONDS,
        token_type: 'Bearer',
    };
    if (form.get('grant_type') === 'refresh_token') {
        return answer(token);
    }
    const code = PretendCode.safeParse(form.get('code'));
    return code.success
        ? answer({
              ...token,
              refresh_token: 'pretend-refresh',
              scope: GOOGLE_PERMISSIONS.filter(
                  (permission) => !code.data.includes(permission),
              )
                  .map((permission) => GOOGLE_SCOPES[permission])
                  .join(' '),
          })
        : answer({ error: 'invalid_grant' }, 400);
}

function sendBack({ searchParams }: URL): Response {
    const address = new URL(searchParams.get('redirect_uri') ?? '');
    address.searchParams.set('code', searchParams.get('code') ?? PRETEND_CODE);
    address.searchParams.set('state', searchParams.get('state') ?? '');
    return Response.redirect(address.href);
}

export async function answerGoogle(
    request: Request,
    withRedis: UseRedis,
): Promise<Response> {
    const address = new URL(request.url);
    if (address.hostname === SIGN_IN_HOST) {
        return sendBack(address);
    }
    if (request.url === TOKEN_ADDRESS) {
        return answerToken(new URLSearchParams(await request.text()));
    }
    const found =
        (await answerFigures(request)) ??
        (await answerMenu(request, withRedis)) ??
        (await answerMerchant(request, withRedis));
    return found === null
        ? answer({ error: { code: 404, status: 'NOT_FOUND' } }, 404)
        : answer(found);
}
