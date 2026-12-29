'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import {
    type QueryKey,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query';

import type { AccountMoment } from '~/components/problem-text/account';
import { holdPress } from '~/lib/press-guard';
import { answered, Refused, Unanswered } from '~/lib/query/answered';
import { queryKeys } from '~/lib/query/query-keys';

import { showFault, useRefusal } from './details/use-refusal';

interface OwnChange<Input, Answer> {
    readonly ask: (input: Input) => Promise<Answer | Refusal>;
    readonly isShownAtOnce?: boolean;
    readonly moment?: AccountMoment;
    readonly name: string;
    readonly onDone: (answer: Answer, input: Input) => void;
    readonly onRenewed?: () => void;
    readonly onRefused?: (refusal: Refusal) => boolean;
    readonly onSettled?: () => void;
    readonly onSignedOut?: () => void;
    readonly owner: Id;
    readonly touches: readonly QueryKey[];
}

export function useOwnChange<Input, Answer extends object>({
    ask,
    isShownAtOnce = false,
    moment,
    name,
    onDone,
    onRefused,
    onRenewed,
    onSettled,
    onSignedOut,
    owner,
    touches,
}: OwnChange<Input, Answer>) {
    const client = useQueryClient();
    const followRefusal = useRefusal();
    const mutationKey = [...queryKeys.person(owner), 'change', name];

    async function renew(keys: readonly QueryKey[]): Promise<void> {
        await Promise.all(
            keys.map((queryKey) => client.invalidateQueries({ queryKey })),
        );
    }

    const { isPending, mutate } = useMutation({
        mutationFn: async (input: Input) => {
            const restPress = holdPress();
            try {
                return await answered(() => ask(input));
            } finally {
                restPress();
            }
        },
        mutationKey,
        networkMode: 'always',
        onError: (error) => {
            if (error instanceof Unanswered) {
                showFault(error.text);
                void renew(touches);
                return;
            }
            if (!(error instanceof Refused)) {
                throw error;
            }
            const { refusal } = error;
            if (onRefused?.(refusal)) {
                return;
            }
            if (refusal.code === ProblemCode.NotAllowed) {
                onSignedOut?.();
            }
            followRefusal(refusal, moment);
            if (refusal.code === ProblemCode.ChangedMeanwhile) {
                void renew([queryKeys.visitor]);
            }
        },
        onSettled: () => onSettled?.(),
        onSuccess: async (answer, input) => {
            onDone(answer, input);
            const renewal = renew(touches);
            if (!isShownAtOnce) {
                await renewal;
                onRenewed?.();
            }
        },
    });

    function change(input: Input): void {
        if (client.isMutating({ mutationKey }) === 0) {
            mutate(input);
        }
    }

    return { change, isBusy: isPending };
}
