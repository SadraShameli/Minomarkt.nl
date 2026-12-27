export const Role = {
    Owner: 'owner',
    Staff: 'staff',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export const Channel = {
    Site: 'site',
    Dashboard: 'dashboard',
    Telegram: 'telegram',
    System: 'system',
} as const;

export type Channel = (typeof Channel)[keyof typeof Channel];

export const ConsentKind = {
    Functional: 'functional',
    Statistics: 'statistics',
    Marketing: 'marketing',
} as const;

export type ConsentKind = (typeof ConsentKind)[keyof typeof ConsentKind];

export const MeasuringChoice = {
    Yes: 'yes',
    NotChosen: 'not_chosen',
    Refused: 'refused',
} as const;

export type MeasuringChoice =
    (typeof MeasuringChoice)[keyof typeof MeasuringChoice];

export const LinkKind = {
    SignIn: 'sign_in',
    EmailChange: 'email_change',
    EmailUndo: 'email_undo',
    SetPassword: 'set_password',
    ClaimOrders: 'claim_orders',
    Newsletter: 'newsletter',
    Privacy: 'privacy',
    StockAlert: 'stock_alert',
    ShopMailbox: 'shop_mailbox',
    StaffInvite: 'staff_invite',
} as const;

export type LinkKind = (typeof LinkKind)[keyof typeof LinkKind];

export const RefusalKind = {
    Review: 'review',
    Newsletter: 'newsletter',
    Reminder: 'reminder',
} as const;

export type RefusalKind = (typeof RefusalKind)[keyof typeof RefusalKind];

export const BlockReason = {
    DoesNotExist: 'does_not_exist',
    Complaint: 'complaint',
} as const;

export type BlockReason = (typeof BlockReason)[keyof typeof BlockReason];

export const PrivacyKind = {
    Copy: 'copy',
    Erase: 'erase',
} as const;

export type PrivacyKind = (typeof PrivacyKind)[keyof typeof PrivacyKind];

export const PrivacyState = {
    Asked: 'asked',
    Confirmed: 'confirmed',
    Waiting: 'waiting',
    Working: 'working',
    Done: 'done',
    Failed: 'failed',
} as const;

export type PrivacyState = (typeof PrivacyState)[keyof typeof PrivacyState];

export const ReviewState = {
    Waiting: 'waiting',
    Approved: 'approved',
    Refused: 'refused',
} as const;

export type ReviewState = (typeof ReviewState)[keyof typeof ReviewState];

export const ReviewRequestState = {
    Planned: 'planned',
    Sent: 'sent',
    NoAddress: 'no_address',
    HandedOverTogether: 'handed_over_together',
    NoConsent: 'no_consent',
    Stopped: 'stopped',
} as const;

export type ReviewRequestState =
    (typeof ReviewRequestState)[keyof typeof ReviewRequestState];

export const ActorKind = {
    Customer: 'customer',
    Guest: 'guest',
    Staff: 'staff',
    System: 'system',
} as const;

export type ActorKind = (typeof ActorKind)[keyof typeof ActorKind];

export const SignInWay = {
    Password: 'password',
    Link: 'link',
    Google: 'google',
} as const;

export type SignInWay = (typeof SignInWay)[keyof typeof SignInWay];

export const AccountPlace = {
    Dashboard: 'dashboard',
    Checkout: 'checkout',
    Addresses: 'adressen',
    Preferences: 'voorkeuren',
    Details: 'gegevens',
} as const;

export type AccountPlace = (typeof AccountPlace)[keyof typeof AccountPlace];

export const GooglePurpose = {
    SignIn: 'sign_in',
    Connect: 'connect',
} as const;

export type GooglePurpose = (typeof GooglePurpose)[keyof typeof GooglePurpose];

export const AllergenConsent = {
    None: 'none',
    Given: 'given',
    ToAsk: 'to_ask',
} as const;

export type AllergenConsent =
    (typeof AllergenConsent)[keyof typeof AllergenConsent];

export const NewsletterChange = {
    On: 'on',
    Invited: 'invited',
    Busy: 'busy',
    Failed: 'failed',
} as const;

export type NewsletterChange =
    (typeof NewsletterChange)[keyof typeof NewsletterChange];
