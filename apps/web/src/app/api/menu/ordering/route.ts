import { connection } from 'next/server';

import { answerPerson } from '~/app/api/account/for-owner';
import { readOrderingForVisitor } from '~/features/pickup-status';

export async function GET(): Promise<Response> {
    await connection();
    return answerPerson({ isAllowed: await readOrderingForVisitor() });
}
