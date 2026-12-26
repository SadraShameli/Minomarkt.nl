import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type {
    FoundAddress,
    PostcodeQuestion,
} from '@minomarkt/shared/shapes/addresses';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';

import { readKey } from '../../modules/system/settings/read.ts';
import { throwProblem } from '../problem.ts';
import { PostcodeAnswer } from './schemas.ts';

const SEARCH_ADDRESS = 'https://api.postcode.eu/nl/v1/addresses/postcode';
const LONGEST_ANSWER_MS = 5000;
const KEPT_SECONDS = 30 * 24 * 60 * 60;
const NOT_FOUND = 404;
const DUTCH_POSTCODE = /^\d{4}[A-Z]{2}$/;
const SPACES = /\s+/g;
const NOT_A_DIGIT = /\D/g;

function readPlace({
    addition,
    number,
    postcode,
}: PostcodeQuestion): string[] {
    const code = postcode.replace(SPACES, '').toUpperCase();
    if (!DUTCH_POSTCODE.test(code)) {
        return throwProblem(ProblemCode.PostcodeInvalid, {});
    }
    const digits = number.replace(NOT_A_DIGIT, '');
    if (digits === '') {
        return throwProblem(ProblemCode.DetailsMissing, {
            fields: [{ fault: DetailFault.Required, field: 'number' }],
        });
    }
    return [code, digits, addition]
        .filter((part) => part !== '')
        .map(encodeURIComponent);
}

async function readKept(
    scope: MedusaContainer,
    key: string,
): Promise<FoundAddress | null> {
    try {
        const kept = PostcodeAnswer.safeParse(
            await scope.resolve(Modules.CACHING).get({ key }),
        );
        return kept.success ? kept.data : null;
    } catch (error) {
        captureException(error);
        return null;
    }
}

async function keep(
    scope: MedusaContainer,
    key: string,
    data: FoundAddress,
): Promise<void> {
    try {
        await scope
            .resolve(Modules.CACHING)
            .set({ data, key, tags: [], ttl: KEPT_SECONDS });
    } catch (error) {
        captureException(error);
    }
}

function refuseSearch(reason: string): never {
    captureException(new Error(`The address search ${reason}`));
    return throwProblem(ProblemCode.PostcodeUnavailable, {});
}

async function ask(place: string, authorization: string): Promise<Response> {
    try {
        return await fetch(`${SEARCH_ADDRESS}/${place}`, {
            headers: { Authorization: authorization },
            redirect: 'error',
            signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
        });
    } catch {
        return refuseSearch('gave no answer');
    }
}

async function search(place: string): Promise<FoundAddress> {
    const [key, secret] = await Promise.all([
        readKey(SettingGroup.Keys, 'postcodeKey'),
        readKey(SettingGroup.Keys, 'postcodeSecret'),
    ]);
    if (!mayLeave(OutsideService.AddressLookup) || !key.ok || !secret.ok) {
        return throwProblem(ProblemCode.PostcodeUnavailable, {});
    }
    const pair = Buffer.from(`${key.value}:${secret.value}`);
    const response = await ask(place, `Basic ${pair.toString('base64')}`);
    if (response.status === NOT_FOUND) {
        return throwProblem(ProblemCode.PostcodeUnknown, {});
    }
    if (!response.ok) {
        return refuseSearch(`answered ${response.status}`);
    }
    const found = PostcodeAnswer.safeParse(
        await response.json().catch(() => null),
    );
    return found.success
        ? found.data
        : refuseSearch('gave an answer that cannot be read');
}

export async function findAddress(
    scope: MedusaContainer,
    question: PostcodeQuestion,
): Promise<FoundAddress> {
    const place = readPlace(question).join('/');
    const key = `postcode:${place.toLowerCase()}`;
    const kept = await readKept(scope, key);
    if (kept) {
        return kept;
    }
    const found = await search(place);
    await keep(scope, key, found);
    return found;
}
