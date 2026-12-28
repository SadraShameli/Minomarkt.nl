import { Button, Select, toast } from '@medusajs/ui';
import { fromPerson } from '@minomarkt/emails/lib/dutch';
import type { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { RequestAction } from '@minomarkt/shared/values/requests';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';

import { REQUESTS, senderOf } from './read';

const Handled = z.object({
    changed: z.array(z.string()),
    skipped: z.array(z.object({ id: z.string() })),
});

export function useHandleMany(onDone: () => Promise<unknown>) {
    const { run } = useConfirmedAction();
    const { t } = useTranslation('requests');

    return async (
        action: RequestAction,
        requests: readonly RequestForStaff[],
    ): Promise<void> => {
        const asked = await run({
            address: `${REQUESTS}/many`,
            body: {
                action,
                requests: requests.map(({ id, revision }) => ({
                    id,
                    revision,
                })),
            },
            confirmText: t(`actions.${action}`),
            title: t('sure'),
        });
        if ('isCancelled' in asked) {
            return;
        }
        if (asked.isDone) {
            const { changed, skipped } = Handled.parse(asked.answer);
            const names = skipped.map(({ id }) => {
                const request = requests.find((one) => one.id === id);
                return (request && senderOf(request)) ?? t('unknownSender');
            });
            const done = t('changed', { count: changed.length });
            if (names.length === 0) {
                toast.success(done);
            } else {
                toast.warning(done, {
                    description: t('skipped', {
                        names: names.map(fromPerson).join(', '),
                    }),
                });
            }
        }
        await onDone();
    };
}

interface RequestActionsProps {
    readonly assignees: readonly NamedPerson[];
    readonly onDone: (done: RequestAction | null) => Promise<unknown>;
    readonly request: RequestForStaff;
}

function OwnerActions({ assignees, onDone, request }: RequestActionsProps) {
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('requests');
    const { assignedTo, id, possibleActions, revision } = request;
    const people = assignees.filter((person) => person.id !== assignedTo?.id);

    async function handle(
        action: RequestAction,
        assignTo?: string,
    ): Promise<void> {
        const asked = await run({
            address: `${REQUESTS}/${encodeURIComponent(id)}`,
            body: {
                action,
                revision,
                ...(assignTo !== undefined && { assignTo }),
            },
            confirmText: t(`actions.${action}`),
            title: t('sure'),
        });
        if (!('isCancelled' in asked)) {
            await onDone(asked.isDone ? action : null);
        }
    }

    return (
        <div className="flex flex-wrap items-center gap-2">
            {possibleActions.includes(RequestAction.Assign) &&
                people.length > 0 && (
                    <div className="w-56">
                        <Select
                            disabled={isRunning}
                            onValueChange={(person) =>
                                void handle(RequestAction.Assign, person)
                            }
                            size="small"
                            value=""
                        >
                            <Select.Trigger aria-label={t('assignTo')}>
                                <Select.Value placeholder={t('assignTo')} />
                            </Select.Trigger>
                            <Select.Content>
                                {people.map((person) => (
                                    <Select.Item
                                        key={person.id}
                                        value={person.id}
                                    >
                                        {person.name}
                                    </Select.Item>
                                ))}
                            </Select.Content>
                        </Select>
                    </div>
                )}
            {possibleActions
                .filter((action) => action !== RequestAction.Assign)
                .map((action) => (
                    <Button
                        isLoading={isRunning}
                        key={action}
                        onClick={() => void handle(action)}
                        size="small"
                        type="button"
                        variant="secondary"
                    >
                        {t(`actions.${action}`)}
                    </Button>
                ))}
        </div>
    );
}

export function RequestActions(props: RequestActionsProps) {
    return (
        <OwnerOnly>
            <OwnerActions {...props} />
        </OwnerOnly>
    );
}
