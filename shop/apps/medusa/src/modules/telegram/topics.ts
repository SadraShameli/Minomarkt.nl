import { ChatTopic } from '@minomarkt/shared/values/message-kinds';
import * as z from 'zod';

const Topics = z.partialRecord(
    z.enum(ChatTopic),
    z.int().positive(),
);

type Topics = z.infer<typeof Topics>;

export function topicsOf(stored: unknown): Topics {
    return Topics.parse(stored ?? {});
}
