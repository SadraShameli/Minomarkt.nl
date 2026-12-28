import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    FormKind,
    RequestAction,
    RequestBox,
    SignupState,
} from '@minomarkt/shared/values/requests';

export const RequestView = {
    Inbox: 'inbox',
    Unread: 'unread',
    Closed: 'closed',
    Doubtful: 'doubtful',
    Spam: 'spam',
    Trash: 'trash',
} as const;

export type RequestView = (typeof RequestView)[keyof typeof RequestView];

export const VIEW_CONTENT = {
    [RequestView.Inbox]: {
        box: RequestBox.Active,
        isClosed: null,
        isRead: null,
    },
    [RequestView.Unread]: {
        box: RequestBox.Active,
        isClosed: null,
        isRead: false,
    },
    [RequestView.Closed]: {
        box: RequestBox.Active,
        isClosed: true,
        isRead: null,
    },
    [RequestView.Doubtful]: {
        box: RequestBox.Doubtful,
        isClosed: null,
        isRead: null,
    },
    [RequestView.Spam]: { box: RequestBox.Spam, isClosed: null, isRead: null },
    [RequestView.Trash]: {
        box: RequestBox.Trash,
        isClosed: null,
        isRead: null,
    },
} as const;

export const ACTION_LABELS: Readonly<Record<RequestAction, string>> = {
    [RequestAction.Read]: 'Markeer als gelezen',
    [RequestAction.Unread]: 'Markeer als ongelezen',
    [RequestAction.Spam]: 'Markeer als spam',
    [RequestAction.Trash]: 'Naar prullenbak',
    [RequestAction.Restore]: 'Terug naar inbox',
    [RequestAction.Delete]: 'Definitief verwijderen',
    [RequestAction.Assign]: 'Toewijzen',
    [RequestAction.Unassign]: 'Toewijzing wissen',
    [RequestAction.Close]: 'Markeer als afgehandeld',
    [RequestAction.Reopen]: 'Heropenen',
};

export const SIGNUP_LABELS = {
    [SignupState.Accepted]: 'Aangemeld',
    [SignupState.Confirming]: 'Wacht op klik in de e-mail',
    [SignupState.Pending]: 'Wordt verwerkt',
    [SignupState.Processing]: 'Wordt verwerkt',
    [SignupState.Failed]: 'Aanmelden mislukt',
    [SignupState.Cancelled]: 'Geannuleerd',
} as const satisfies Readonly<Record<SignupState, string>>;

const IN_INBOX = [
    RequestAction.Read,
    RequestAction.Unread,
    RequestAction.Spam,
    RequestAction.Trash,
] as const;

export const MANY_ACTIONS: Readonly<
    Record<RequestView, readonly RequestAction[]>
> = {
    [RequestView.Inbox]: IN_INBOX,
    [RequestView.Unread]: IN_INBOX,
    [RequestView.Closed]: IN_INBOX,
    [RequestView.Doubtful]: [
        RequestAction.Restore,
        RequestAction.Spam,
        RequestAction.Trash,
    ],
    [RequestView.Spam]: [RequestAction.Restore, RequestAction.Trash],
    [RequestView.Trash]: [RequestAction.Restore, RequestAction.Delete],
};

export interface RequestPosition {
    readonly assigned_to: string | null;
    readonly box: RequestBox;
    readonly closed_at: Date | string | null;
    readonly read: boolean;
}

export function isPossible(
    action: RequestAction,
    {
        assigned_to: assignedTo,
        box,
        closed_at: closedAt,
        read,
    }: RequestPosition,
): boolean {
    const isInInbox = box === RequestBox.Active;
    switch (action) {
        case RequestAction.Read: {
            return isInInbox && !read;
        }
        case RequestAction.Unread: {
            return isInInbox && read;
        }
        case RequestAction.Spam: {
            return isInInbox || box === RequestBox.Doubtful;
        }
        case RequestAction.Trash: {
            return box !== RequestBox.Trash;
        }
        case RequestAction.Restore: {
            return !isInInbox;
        }
        case RequestAction.Delete: {
            return box === RequestBox.Trash;
        }
        case RequestAction.Assign: {
            return isInInbox;
        }
        case RequestAction.Unassign: {
            return isInInbox && assignedTo !== null;
        }
        case RequestAction.Close: {
            return isInInbox && closedAt === null;
        }
        case RequestAction.Reopen: {
            return isInInbox && closedAt !== null;
        }
    }
}

export function possibleActions(position: RequestPosition): RequestAction[] {
    return Object.values(RequestAction).filter((action) =>
        isPossible(action, position),
    );
}

export function countsAsUnread(form: FormKind, box: RequestBox): boolean {
    return (
        box === RequestBox.Doubtful ||
        (box === RequestBox.Active && form !== FormKind.Newsletter)
    );
}

export type RequestMailKind =
    | typeof MessageKind.FormReceipt
    | typeof MessageKind.ShopFormDoubtful
    | typeof MessageKind.ShopFormNew
    | typeof MessageKind.ShopFormNewsletter;

export const RequestNote = {
    Received: 'received',
    FoundReal: 'found_real',
    ReceiptFailed: 'receipt_failed',
    ReceiptLeftOut: 'receipt_left_out',
    ReceiptSkipped: 'receipt_skipped',
    ShopMailSkipped: 'shop_mail_skipped',
} as const;

export type RequestNote = (typeof RequestNote)[keyof typeof RequestNote];

export function skippedNote(kind: RequestMailKind): RequestNote {
    return kind === MessageKind.FormReceipt
        ? RequestNote.ReceiptSkipped
        : RequestNote.ShopMailSkipped;
}

export function requestMailKey(
    requestId: string,
    kind: RequestMailKind,
): string {
    return `request:${requestId}:${kind}`;
}
