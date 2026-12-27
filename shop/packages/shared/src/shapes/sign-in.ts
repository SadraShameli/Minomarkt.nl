import * as z from 'zod';

import { LinkKind, PrivacyKind } from '../values/people.ts';
import { CodeInput } from './answers.ts';
import { LONGEST_EMAIL, Moment } from './basics.ts';

const LONGEST_PASSWORD = 4096;
const email = z.string().trim().max(LONGEST_EMAIL).pipe(z.email());
const password = z.string().min(1).max(LONGEST_PASSWORD);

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

export const EmailUndoResult = {
    PutBack: 'put_back',
    Cancelled: 'cancelled',
    ByHand: 'by_hand',
} as const;
export type EmailUndoResult =
    (typeof EmailUndoResult)[keyof typeof EmailUndoResult];

export const Session = z.object({
    token: z.string().min(1),
    keepUntil: Moment.nullable(),
});
export type Session = z.infer<typeof Session>;

export const SignedIn = Session.extend({ newAccount: z.boolean() });
export type SignedIn = z.infer<typeof SignedIn>;

const passwordCode = z.string().min(1).nullable();

export const SignedInWithProof = SignedIn.extend({ passwordCode });
export type SignedInWithProof = z.infer<typeof SignedInWithProof>;

export const PasswordSignInInput = z.object({
    email,
    password,
    staySignedIn: z.boolean(),
});
export type PasswordSignInInput = z.infer<typeof PasswordSignInInput>;

export const SignInLinkInput = z.object({
    email,
    returnTo: z.enum(AccountPlace),
});
export type SignInLinkInput = z.infer<typeof SignInLinkInput>;

export const LinkView = z.object({
    kind: z.enum(LinkKind),
    email: z.string().nullable(),
    newAccount: z.boolean(),
    privacyKind: z.enum(PrivacyKind).nullable(),
});
export type LinkView = z.infer<typeof LinkView>;

export const SignedInByLink = SignedInWithProof.extend({
    addedOrders: z.int().nonnegative(),
    returnTo: z.enum(AccountPlace),
});
export type SignedInByLink = z.infer<typeof SignedInByLink>;

export const GoogleStartInput = z.object({
    purpose: z.enum(GooglePurpose),
    returnTo: z.enum(AccountPlace),
});
export type GoogleStartInput = z.infer<typeof GoogleStartInput>;

export const GoogleStart = z.object({
    address: z.url({ protocol: /^https$/ }),
    state: z.string().min(1),
});
export type GoogleStart = z.infer<typeof GoogleStart>;

export const GoogleFinishInput = CodeInput.extend({
    state: z.string().min(1).max(500),
});
export type GoogleFinishInput = z.infer<typeof GoogleFinishInput>;

export const GoogleFinished = z.discriminatedUnion('purpose', [
    SignedInWithProof.extend({
        purpose: z.literal(GooglePurpose.SignIn),
        returnTo: z.enum(AccountPlace),
    }),
    z.object({
        purpose: z.literal(GooglePurpose.Connect),
        returnTo: z.enum(AccountPlace),
    }),
]);
export type GoogleFinished = z.infer<typeof GoogleFinished>;

export const PasswordLinkInput = z.object({ email });
export type PasswordLinkInput = z.infer<typeof PasswordLinkInput>;

export const SetPasswordInput = CodeInput.extend({ password });
export type SetPasswordInput = z.infer<typeof SetPasswordInput>;

export const ChangePasswordInput = z.object({
    currentPassword: password,
    password,
});
export type ChangePasswordInput = z.infer<typeof ChangePasswordInput>;

export const EmailChangeInput = z.object({
    email,
    currentPassword: password.nullable(),
});
export type EmailChangeInput = z.infer<typeof EmailChangeInput>;

export const EmailChanged = z.object({ passwordCode });
export type EmailChanged = z.infer<typeof EmailChanged>;

export const EmailUndone = z.object({
    result: z.enum(EmailUndoResult),
    passwordCode,
});
export type EmailUndone = z.infer<typeof EmailUndone>;
