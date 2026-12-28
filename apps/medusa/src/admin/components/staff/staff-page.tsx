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

import { AskingWindow } from '~/admin/components/access/asking-window';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { useStaff } from '~/admin/components/access/use-staff';
import { NotRead } from '~/admin/components/not-read';
import { StaffWork } from '~/workflows/staff/staff-input';

import {
    STAFF_LIST,
    STAFF_LIST_KEY,
    StaffAnswer,
    type StaffMember,
    useStaffList,
} from './read-staff';
import { StaffForm } from './staff-form';
import { StaffTable } from './staff-table';

type Answer = z.infer<typeof StaffAnswer>;
type Opened = { readonly member: StaffMember | null };

interface Invitation {
    readonly isMailed: boolean;
    readonly link: string;
}

function InviteLink({ isMailed, link }: Invitation) {
    const { t } = useTranslation('settings');
    return (
        <Alert variant="info">
            <Text size="small">
                {t(
                    isMailed
                        ? 'staff.invitation.link'
                        : 'staff.invitation.linkOnly',
                )}
            </Text>
            <div className="flex items-center gap-x-2">
                <Code className="break-all">{link}</Code>
                <Copy content={link} />
            </div>
        </Alert>
    );
}

export function StaffPage() {
    const [invitation, setInvitation] = useState<Invitation | null>(null);
    const [opened, setOpened] = useState<Opened | null>(null);
    const { person } = useStaff();
    const query = useStaffList();
    const { data: staff } = query;
    const { run } = useConfirmedAction();
    const client = useQueryClient();
    const { t } = useTranslation('settings');
    const { t: customerText } = useTranslation('customers');

    function tell({ noMail, released, waitsForEmail }: Answer): void {
        if (released !== null) {
            const text = customerText(`blocked.results.${released}`);
            (released === 'released' ? toast.success : toast.info)(text);
        } else if (waitsForEmail && noMail !== null) {
            toast.warning(t(`staff.notMailed.${noMail}`));
        } else {
            toast.success(
                t(waitsForEmail ? 'staff.waitsForEmail' : 'form.saved'),
            );
        }
    }

    async function finish(answer: Answer): Promise<void> {
        const { link, noMail } = answer;
        setInvitation(
            link === null ? null : { isMailed: noMail === null, link },
        );
        setOpened(null);
        tell(answer);
        await client.invalidateQueries({ queryKey: STAFF_LIST_KEY });
    }

    async function work(kind: StaffWork, member: StaffMember): Promise<void> {
        setInvitation(null);
        if (kind === StaffWork.Save) {
            setOpened({ member });
            return;
        }
        const done = await run({
            address: `${STAFF_LIST}/${member.id}`,
            body: { work: kind },
            title: t(`staff.work.${kind}`),
        });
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
                        setInvitation(null);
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
            {invitation !== null && <InviteLink {...invitation} />}
            {staff === undefined ? (
                <NotRead query={query} />
            ) : (
                <StaffTable
                    onWork={(kind, member) => void work(kind, member)}
                    ownId={person?.id ?? null}
                    staff={staff}
                />
            )}
            <AskingWindow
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
            </AskingWindow>
        </Container>
    );
}
