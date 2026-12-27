import { EllipsisHorizontal } from '@medusajs/icons';
import {
    DropdownMenu,
    IconButton,
    StatusBadge,
    Table,
    Text,
} from '@medusajs/ui';
import { momentText } from '@minomarkt/shared/format';
import { MessageState } from '@minomarkt/shared/values/message-kinds';
import { useTranslation } from 'react-i18next';

import { StaffWork } from '~/workflows/staff/staff-input';

import type { StaffMember } from './read-staff';

const COLUMNS = [
    'name',
    'role',
    'state',
    'telegram',
    'secondStep',
    'lastSignIn',
] as const;

export function worksOf(
    { blockedEmails, id, invitation, on, secondStepDone }: StaffMember,
    ownId: string | null,
): StaffWork[] {
    return [
        StaffWork.Save,
        ...(invitation !== null && on ? [StaffWork.InviteAgain] : []),
        ...(invitation === null && on ? [StaffWork.PasswordLink] : []),
        ...(blockedEmails.length > 0 ? [StaffWork.ReleaseAddress] : []),
        ...(secondStepDone && id !== ownId ? [StaffWork.SecondStep] : []),
        ...(id === ownId ? [] : [StaffWork.Remove]),
    ];
}

function StaffState({ member }: { readonly member: StaffMember }) {
    const { t } = useTranslation('settings');
    const { invitation, on } = member;
    if (!on) {
        return <StatusBadge color="grey">{t('staff.off')}</StatusBadge>;
    }
    if (invitation === null) {
        return <StatusBadge color="green">{t('staff.on')}</StatusBadge>;
    }
    const { expiresAt, isExpired, mail } = invitation;
    return (
        <div className="flex flex-col items-start gap-y-1">
            <StatusBadge color="orange">
                {isExpired || expiresAt === null
                    ? t('staff.invitation.ended')
                    : t('staff.invitation.open', {
                          time: momentText(expiresAt),
                      })}
            </StatusBadge>
            {(mail === null || mail === MessageState.NotNeeded) && (
                <Text size="small">{t('staff.invitation.mailNotSent')}</Text>
            )}
            {mail === MessageState.Failed && (
                <Text size="small">{t('staff.invitation.mailFailed')}</Text>
            )}
            {(mail === MessageState.Open || mail === MessageState.Sending) && (
                <Text size="small">{t('staff.invitation.mailWaits')}</Text>
            )}
        </div>
    );
}

interface StaffTableProps {
    readonly onWork: (work: StaffWork, member: StaffMember) => void;
    readonly ownId: string | null;
    readonly staff: readonly StaffMember[];
}

export function StaffTable({ onWork, ownId, staff }: StaffTableProps) {
    const { t } = useTranslation('settings');
    return (
        <div className="overflow-x-auto">
            <Table>
                <Table.Header>
                    <Table.Row>
                        {COLUMNS.map((column) => (
                            <Table.HeaderCell key={column}>
                                {t(`staff.columns.${column}`)}
                            </Table.HeaderCell>
                        ))}
                        <Table.HeaderCell />
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {staff.map((member) => (
                        <Table.Row key={member.id}>
                            <Table.Cell>
                                <Text size="small" weight="plus">
                                    {member.name}
                                </Text>
                                <Text
                                    className="text-ui-fg-subtle"
                                    size="small"
                                >
                                    {member.email}
                                </Text>
                                {member.askedEmail !== null && (
                                    <Text
                                        className="text-ui-fg-subtle"
                                        size="small"
                                    >
                                        {t('staff.askedEmail', {
                                            email: member.askedEmail,
                                        })}
                                    </Text>
                                )}
                                {member.blockedEmails.map((email) => (
                                    <Text key={email} size="small">
                                        {t(
                                            member.invitation === null
                                                ? 'staff.blocked'
                                                : 'staff.invitation.blocked',
                                            { email },
                                        )}
                                    </Text>
                                ))}
                            </Table.Cell>
                            <Table.Cell>
                                {t(`staff.roles.${member.role}`)}
                            </Table.Cell>
                            <Table.Cell>
                                <StaffState member={member} />
                            </Table.Cell>
                            <Table.Cell>
                                {member.telegramNumbers.join(', ')}
                            </Table.Cell>
                            <Table.Cell>
                                {t(
                                    member.secondStepDone
                                        ? 'staff.yes'
                                        : 'staff.no',
                                )}
                            </Table.Cell>
                            <Table.Cell>
                                {member.lastSignInAt === null
                                    ? t('staff.never')
                                    : momentText(member.lastSignInAt)}
                            </Table.Cell>
                            <Table.Cell>
                                <DropdownMenu>
                                    <DropdownMenu.Trigger asChild>
                                        <IconButton
                                            aria-label={`${t('staff.change')}: ${member.name}`}
                                            type="button"
                                            variant="transparent"
                                        >
                                            <EllipsisHorizontal />
                                        </IconButton>
                                    </DropdownMenu.Trigger>
                                    <DropdownMenu.Content>
                                        {worksOf(member, ownId).map((work) => (
                                            <DropdownMenu.Item
                                                key={work}
                                                onSelect={() =>
                                                    onWork(work, member)
                                                }
                                            >
                                                {t(
                                                    work === StaffWork.Save
                                                        ? 'staff.change'
                                                        : `staff.work.${work}`,
                                                )}
                                            </DropdownMenu.Item>
                                        ))}
                                    </DropdownMenu.Content>
                                </DropdownMenu>
                            </Table.Cell>
                        </Table.Row>
                    ))}
                </Table.Body>
            </Table>
        </div>
    );
}
