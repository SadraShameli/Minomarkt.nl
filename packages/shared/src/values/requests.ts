export const FormKind = {
    Catering: 'catering',
    Contact: 'contact',
    Newsletter: 'newsletter',
} as const;

export type FormKind = (typeof FormKind)[keyof typeof FormKind];

export const RequestBox = {
    Active: 'active',
    Doubtful: 'doubtful',
    Spam: 'spam',
    Trash: 'trash',
} as const;

export type RequestBox = (typeof RequestBox)[keyof typeof RequestBox];

export const RequestAction = {
    Read: 'read',
    Unread: 'unread',
    Spam: 'spam',
    Trash: 'trash',
    Restore: 'restore',
    Delete: 'delete',
    Assign: 'assign',
    Unassign: 'unassign',
    Close: 'close',
    Reopen: 'reopen',
} as const;

export type RequestAction = (typeof RequestAction)[keyof typeof RequestAction];

export const SignupState = {
    Pending: 'pending',
    Processing: 'processing',
    Confirming: 'confirming',
    Accepted: 'accepted',
    Failed: 'failed',
    Cancelled: 'cancelled',
} as const;

export type SignupState = (typeof SignupState)[keyof typeof SignupState];

export const RequestFieldKind = {
    Text: 'text',
    Textarea: 'textarea',
    Phone: 'phone',
    Email: 'email',
    Date: 'date',
    Number: 'number',
} as const;

export type RequestFieldKind =
    (typeof RequestFieldKind)[keyof typeof RequestFieldKind];
