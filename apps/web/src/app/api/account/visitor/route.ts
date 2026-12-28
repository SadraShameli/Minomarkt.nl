import { answerPerson } from '~/app/api/account/for-owner';
import { readVisitor } from '~/features/menu/read-visitor';

export async function GET(): Promise<Response> {
    return answerPerson(await readVisitor());
}
