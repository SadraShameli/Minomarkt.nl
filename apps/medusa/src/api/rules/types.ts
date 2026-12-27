import type { HttpTypes } from '@medusajs/framework/types';
import type { LimitName } from '@minomarkt/shared/limits';
import { Role } from '@minomarkt/shared/values/people';
import type { StaffAction } from '@minomarkt/shared/values/staff-actions';

export const Method = {
    Delete: 'DELETE',
    Get: 'GET',
    Post: 'POST',
} as const;

export type Method = (typeof Method)[keyof typeof Method];

export const Access = {
    Owner: Role.Owner,
    Staff: Role.Staff,
    SettingUp: 'setting_up',
    Invited: 'invited',
    StaffSignIn: 'staff_sign_in',
    Site: 'site',
    Customer: 'customer',
    GuestOrCustomer: 'guest_or_customer',
    Machine: 'machine',
    Open: 'open',
} as const;

export type Access = (typeof Access)[keyof typeof Access];

export const ProofPlace = {
    Body: 'body',
    Header: 'header',
    Query: 'query',
} as const;

export type ProofPlace = (typeof ProofPlace)[keyof typeof ProofPlace];

export interface Proof {
    readonly name: string;
    readonly place: ProofPlace;
}

export interface BodyRule {
    readonly preserveRawBody?: boolean;
    readonly sizeLimit?: number | string;
}

export type Address = `/${string}`;

interface AnyRule {
    readonly address: Address;
    readonly body?: BodyRule;
    readonly limit?: readonly LimitName[];
    readonly method: Method;
}

export interface StaffRule extends AnyRule {
    readonly action?: StaffAction;
    readonly mostRows?: number;
    readonly role: Role;
    readonly view?: true;
}

export interface MachineRule extends AnyRule {
    readonly proof: Proof;
    readonly role: typeof Access.Machine;
}

export interface EntryRule extends AnyRule {
    readonly role: Exclude<Access, Role | typeof Access.Machine>;
}

export type Rule = EntryRule | MachineRule | StaffRule;

export interface ClosedAddress {
    readonly address: Address;
    readonly methods: readonly Method[];
}

export interface PartLayout {
    readonly roles: readonly Role[];
    readonly widgets: Readonly<
        Record<string, HttpTypes.AdminLayoutWidgetPreference>
    >;
    readonly zone: string;
}

export interface PartRules {
    readonly closed?: readonly ClosedAddress[];
    readonly layouts?: readonly PartLayout[];
    readonly rules: readonly Rule[];
}
