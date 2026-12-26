import 'server-only';

import { cookies } from 'next/headers';

import { PASSED_COOKIE, readPassed } from './passed-message';
import { PassedMessageList } from './passed-message-list';

export async function PassedMessages() {
    const store = await cookies();
    const messages = readPassed(store.get(PASSED_COOKIE)?.value);

    return messages.length > 0 && <PassedMessageList messages={messages} />;
}
