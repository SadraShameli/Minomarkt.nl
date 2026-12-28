import { connection } from 'next/server';

import { answerPerson } from '~/app/api/account/for-owner';
import { readVisitor } from '~/features/menu/read-visitor';

export async function GET(): Promise<Response> {
    await connection();
    return answerPerson(await readVisitor());
}
