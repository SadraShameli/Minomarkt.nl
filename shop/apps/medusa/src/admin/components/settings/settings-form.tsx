import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Container, Heading, Text, toast } from '@medusajs/ui';
import { ProblemCode, type ProblemValues } from '@minomarkt/shared/problems';
import { SettingKeys, Settings } from '@minomarkt/shared/settings/groups';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import {
    type QueryKey,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { type ReactNode, useMemo, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { momentText } from '../../lib/moment-text.ts';
import { useConfirmedAction } from '../access/use-confirmed-action.tsx';
import {
    addressOf,
    type LoadedSettings,
    readSettings,
    settingsKey,
} from './read-settings.ts';
import {
    SettingsContext,
    type SettingsFormValues,
} from './settings-context.ts';
import { Versions } from './versions.tsx';

type Clash = ProblemValues<typeof ProblemCode.ChangedMeanwhile>;

const Saved = z.object({ isFollowedUp: z.boolean() });

function filledKeys(keys: unknown): unknown {
    return typeof keys === 'object' && keys !== null
        ? Object.fromEntries(
              Object.entries(keys).filter(
                  ([, value]) =>
                      typeof value !== 'string' || value.trim() !== '',
              ),
          )
        : keys;
}

function isKey(group: SettingGroup, field: string): boolean {
    const keys = SettingKeys[group];
    return keys instanceof z.ZodObject
        ? Object.hasOwn(keys.shape, field)
        : field.includes(':');
}

function schemaOf(
    group: SettingGroup,
): z.ZodType<SettingsFormValues, SettingsFormValues> {
    const keys = SettingKeys[group];
    return z.object({
        content: Settings[group],
        keys: z.preprocess(
            filledKeys,
            keys instanceof z.ZodObject ? keys.partial() : keys,
        ),
    }) as unknown as z.ZodType<SettingsFormValues, SettingsFormValues>;
}

function changedContent(
    before: Readonly<Record<string, unknown>>,
    after: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
    return Object.fromEntries(
        Object.entries(after).filter(
            ([field, value]) =>
                JSON.stringify(value) !== JSON.stringify(before[field]),
        ),
    );
}

export function Block({
    children,
    name,
}: {
    readonly children: ReactNode;
    readonly name: string;
}) {
    const { t } = useTranslation('settings');
    return (
        <Container className="flex flex-col gap-y-6">
            <Heading level="h2">{t(`blocks.${name}`)}</Heading>
            {children}
        </Container>
    );
}

interface LoadedFormProps {
    readonly children: ReactNode;
    readonly group: SettingGroup;
    readonly loaded: LoadedSettings;
    readonly onSaved: () => Promise<unknown>;
}

function LoadedForm({ children, group, loaded, onSaved }: LoadedFormProps) {
    const [clash, setClash] = useState<Clash | null>(null);
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('settings');
    const schema = useMemo(() => schemaOf(group), [group]);
    const form = useForm<SettingsFormValues>({
        defaultValues: { content: loaded.content, keys: {} },
        resolver: zodResolver(schema),
    });
    const place = useMemo(
        () => ({ facts: loaded.facts, group, keyStates: loaded.keys }),
        [group, loaded.facts, loaded.keys],
    );

    async function save(
        { content, keys }: SettingsFormValues,
        version: string | null,
    ): Promise<void> {
        const body = {
            content: changedContent(loaded.content, content),
            keys,
            version,
        };
        if (
            Object.keys(body.content).length === 0 &&
            Object.keys(keys).length === 0
        ) {
            toast.info(t('form.nothing'));
            return;
        }
        const saved = await run({
            address: addressOf(group),
            body,
            confirmText: t('form.saveAnyway'),
            title: t('form.sure'),
        });
        if (saved.isDone) {
            setClash(null);
            if (Saved.parse(saved.answer).isFollowedUp) {
                toast.success(t('form.saved'));
            } else {
                toast.warning(t('form.savedInPart'));
            }
            await onSaved();
            return;
        }
        if ('isCancelled' in saved || saved.problem === null) {
            return;
        }
        if (saved.problem.code === ProblemCode.ChangedMeanwhile) {
            setClash(saved.problem.values);
        }
        if (saved.problem.code === ProblemCode.DetailsMissing) {
            for (const { fault, field } of saved.problem.values.fields) {
                form.setError(
                    isKey(group, field)
                        ? `keys.${field}`
                        : `content.${field}`,
                    { type: fault },
                );
            }
        }
    }

    async function saveOverNewest(values: SettingsFormValues): Promise<void> {
        try {
            const newest = await readSettings(group);
            await save(values, newest.version);
        } catch {
            toast.warning(t('form.failed'));
        }
    }

    return (
        <SettingsContext value={place}>
            <FormProvider {...form}>
                <form
                    autoComplete="off"
                    className="flex flex-col gap-y-3"
                    noValidate
                    onSubmit={(event) => {
                        void form.handleSubmit(
                            (values) =>
                                clash === null
                                    ? save(values, loaded.version)
                                    : saveOverNewest(values),
                            () => {
                                toast.warning(t('form.check'));
                            },
                        )(event);
                    }}
                >
                    {clash !== null && (
                        <Alert variant="warning">
                            <Text>
                                {t('form.clash', {
                                    person: clash.person ?? t('form.somebody'),
                                    time:
                                        clash.at === null
                                            ? ''
                                            : `(${momentText(clash.at)})`,
                                })}
                            </Text>
                            <Button
                                onClick={() => void onSaved()}
                                size="small"
                                type="button"
                                variant="secondary"
                            >
                                {t('form.loadNewest')}
                            </Button>
                        </Alert>
                    )}
                    {children}
                    <div className="flex justify-end gap-x-2">
                        <Versions
                            current={loaded}
                            group={group}
                            onRestored={onSaved}
                        />
                        <Button isLoading={isRunning} type="submit">
                            {t(clash === null ? 'form.save' : 'form.saveAnyway')}
                        </Button>
                    </div>
                </form>
            </FormProvider>
        </SettingsContext>
    );
}

interface SettingsFormProps
    extends Pick<LoadedFormProps, 'children' | 'group'> {
    readonly alsoReads?: QueryKey;
}

export function SettingsForm({
    alsoReads,
    children,
    group,
}: SettingsFormProps) {
    const { t } = useTranslation('settings');
    const client = useQueryClient();
    const { data, dataUpdatedAt, isError, refetch } = useQuery({
        gcTime: 0,
        queryFn: () => readSettings(group),
        queryKey: settingsKey(group),
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
        staleTime: Number.POSITIVE_INFINITY,
    });
    if (data === undefined) {
        return (
            <Container className="flex flex-col items-start gap-y-4">
                <Text>{t(isError ? 'form.failed' : 'form.wait')}</Text>
                {isError && (
                    <Button onClick={() => void refetch()} variant="secondary">
                        {t('form.retry')}
                    </Button>
                )}
            </Container>
        );
    }

    async function readAgain(): Promise<void> {
        await refetch();
        if (alsoReads !== undefined) {
            await client.invalidateQueries({ queryKey: alsoReads });
        }
    }

    return (
        <LoadedForm
            group={group}
            key={dataUpdatedAt}
            loaded={data}
            onSaved={readAgain}
        >
            {children}
        </LoadedForm>
    );
}
