import { GooglePermission } from '@minomarkt/shared/settings/google';
import * as z from 'zod';

import { GOOGLE_PERMISSIONS, GOOGLE_SCOPES } from './permissions.ts';
import { answerFigures } from './pretend-figures.ts';
import { answerMenu } from './pretend-menu.ts';
import { answerMerchant } from './pretend-merchant.ts';

const TOKEN_ADDRESS = 'https://oauth2.googleapis.com/token';
const LEFT_OUT = '~';
const HOUR_IN_SECONDS = 3600;

export const PRETEND_CODE = 'pretend';

const PretendCode = z
    .string()
    .transform((code) => code.split(LEFT_OUT))
    .pipe(
        z.tuple([z.literal(PRETEND_CODE)], z.enum(GooglePermission)),
    )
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

export async function askPretendGoogle(
    ...[input, init]: Parameters<typeof fetch>
): Promise<Response> {
    const request = new Request(input, init);
    if (request.url === TOKEN_ADDRESS) {
        return answerToken(new URLSearchParams(await request.text()));
    }
    const found =
        (await answerFigures(request)) ?? (await answerMenu(request)) ??
        (await answerMerchant(request));
    return found === null
        ? answer({ error: { code: 404, status: 'NOT_FOUND' } }, 404)
        : answer(found);
}
