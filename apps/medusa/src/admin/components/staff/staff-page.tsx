import {
    Alert,
    Button,
    Code,
    Container,
    Copy,
    Drawer,
    Heading,
    Text,
    toast,
} from '@medusajs/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';

import {
    type ConfirmedAction,
    useConfirmedAction,
} from '../access/use-confirmed-action.tsx';
import { useStaff } from '../access/use-staff.ts';
import { NotRead } from '../not-read.tsx';
import {
    STAFF_LIST,
    STAFF_LIST_KEY,
    StaffAnswer,
    type StaffMember,
    useStaffList,
} from './read-staff.ts';
import { StaffForm } from './staff-form.tsx';
import { StaffTable, StaffWork } from './staff-table.tsx';

type Answer = z.infer<typeof StaffAnswer>;
type Opened = { readonly member: StaffMember | null };

const ADDRESSES = {
    [StaffWork.Invite]: '/invite',
    [StaffWork.PasswordLink]: '/password-link',
    [StaffWork.Remove]: '',
    [StaffWork.SecondStep]: '/second-step',
} as const;

function InviteLink({ link }: { readonly link: string }) {
    const { t } = useTranslation('settings');
    return (
        <Alert variant="info">
            <Text size="small">{t('staff.invitation.link')}</Text>
            <div className="flex items-center gap-x-2">
                <Code className="break-all">{link}</Code>
                <Copy content={link} />
            </div>
        </Alert>
    );
}

export function StaffPage() {
    const [link, setLink] = useState<string | null>(null);
    const [opened, setOpened] = useState<Opened | null>(null);
    const { person } = useStaff();
    const query = useStaffList();
    const { data: staff } = query;
    const { run } = useConfirmedAction();
    const client = useQueryClient();
    const { t } = useTranslation('settings');

    async function finish({
        link: newLink,
        waitsForEmail,
    }: Answer): Promise<void> {
        setLink(newLink);
        setOpened(null);
        toast.success(t(waitsForEmail ? 'staff.waitsForEmail' : 'form.saved'));
        await client.invalidateQueries({ queryKey: STAFF_LIST_KEY });
    }

    async function work(kind: StaffWork, member: StaffMember): Promise<void> {
        setLink(null);
        if (kind === StaffWork.Change) {
            setOpened({ member });
            return;
        }
        const action: ConfirmedAction = {
            address: `${STAFF_LIST}/${member.id}${ADDRESSES[kind]}`,
            method: kind === StaffWork.Remove ? 'DELETE' : 'POST',
            title: t(`staff.work.${kind}`),
        };
        const done = await run(action);
        if (done.isDone) {
            await finish(StaffAnswer.parse(done.answer));
        }
    }

    return (
        <Container className="flex flex-col gap-y-6">
            <div className="flex items-center justify-between gap-x-4">
                <Heading>{t('staff.title')}</Heading>
                <Button
                    onClick={() => {
                        setLink(null);
                        setOpened({ member: null });
                    }}
                    type="button"
                    variant="secondary"
                >
                    {t('staff.add')}
                </Button>
            </div>
            <Text className="text-ui-fg-subtle" size="small">
                {t('staff.lastOwner')}
            </Text>
            {link !== null && <InviteLink link={link} />}
            {staff === undefined ? (
                <NotRead query={query} />
            ) : (
                <StaffTable
                    onWork={(kind, member) => void work(kind, member)}
                    ownId={person?.id ?? null}
                    staff={staff}
                />
            )}
            <Drawer
                onOpenChange={(isOpen) => {
                    if (!isOpen) {
                        setOpened(null);
                    }
                }}
                open={opened !== null}
            >
                <Drawer.Content>
                    <Drawer.Header>
                        <Drawer.Title>
                            {opened?.member?.name ?? t('staff.add')}
                        </Drawer.Title>
                    </Drawer.Header>
                    <Drawer.Body className="overflow-y-auto">
                        {opened !== null && (
                            <StaffForm
                                key={opened.member?.id ?? 'new'}
                                member={opened.member}
                                onSaved={(answer) => void finish(answer)}
                            />
                        )}
                    </Drawer.Body>
                </Drawer.Content>
            </Drawer>
        </Container>
    );
}
