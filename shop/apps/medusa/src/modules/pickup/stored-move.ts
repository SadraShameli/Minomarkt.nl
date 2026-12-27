import { Day, Moment } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { z } from 'zod';

export const MoveKind = {
    Delay: 'delay',
    Move: 'move',
} as const;
export type MoveKind = (typeof MoveKind)[keyof typeof MoveKind];

export const StoredMove = z.object({
    at: Moment,
    channel: z.enum(Channel),
    full: z.boolean(),
    id: z.string(),
    kind: z.enum(MoveKind),
    newStart: Moment,
    oldStart: Moment,
    person: z.string().nullable(),
    taxDayBefore: Day,
});
export type StoredMove = z.infer<typeof StoredMove>;

export type MoveNote = Pick<
    StoredMove,
    'channel' | 'id' | 'kind' | 'person' | 'taxDayBefore'
>;
