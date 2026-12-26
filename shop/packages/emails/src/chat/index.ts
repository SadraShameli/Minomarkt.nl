import type { ChatMessage } from '../define.ts';
import { generalAlerts } from './general.ts';
import { staffLog } from './staff-log.ts';

const ownMessages: readonly ChatMessage[] = [staffLog];

const withOwnText: ReadonlySet<string> = new Set(
    ownMessages.map(({ kind }) => kind),
);

export const chatMessages: readonly ChatMessage[] = [
    ...ownMessages,
    ...generalAlerts.filter(({ kind }) => !withOwnText.has(kind)),
];
