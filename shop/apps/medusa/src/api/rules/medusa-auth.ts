import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const medusaAuth: PartRules = {
    closed: [
        {
            address: '/auth/:actor_type/:auth_provider',
            methods: [Method.Get, Method.Post],
        },
        {
            address: '/auth/:actor_type/:auth_provider/callback',
            methods: [Method.Get, Method.Post],
        },
        {
            address: '/auth/:actor_type/:auth_provider/register',
            methods: [Method.Post],
        },
        {
            address: '/auth/:actor_type/:auth_provider/reset-password',
            methods: [Method.Post],
        },
        {
            address: '/auth/:actor_type/:auth_provider/update',
            methods: [Method.Post],
        },
        { address: '/auth/:actor_type/providers', methods: [Method.Get] },
        { address: '/auth/:auth_provider/user', methods: [Method.Post] },
        { address: '/cloud/auth', methods: [Method.Get] },
        { address: '/cloud/auth/users', methods: [Method.Post] },
        { address: '/hooks/payment/:provider', methods: [Method.Post] },
    ],
    rules: [
        {
            address: '/auth/user/providers',
            method: Method.Get,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/user/emailpass',
            limit: [
                LimitName.LoginIp,
                LimitName.LoginUser,
            ],
            method: Method.Post,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/user/emailpass/register',
            limit: [LimitName.RegisterIp],
            method: Method.Post,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/user/emailpass/reset-password',
            limit: [
                LimitName.LostPasswordIp,
                LimitName.LostPasswordIdentifier,
            ],
            method: Method.Post,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/user/emailpass/update',
            method: Method.Post,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/session',
            method: Method.Post,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/session',
            method: Method.Delete,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/token/refresh',
            method: Method.Post,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/mfa/factors',
            method: Method.Get,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/mfa/factors',
            method: Method.Post,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/mfa/factors/:id',
            method: Method.Delete,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/mfa/factors/:id/verify',
            method: Method.Post,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/mfa/challenges/:id/verify',
            method: Method.Post,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/mfa/recovery-codes',
            method: Method.Post,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/verification/request',
            method: Method.Post,
            role: Access.StaffSignIn,
        },
        {
            address: '/auth/verification/confirm',
            method: Method.Post,
            role: Access.StaffSignIn,
        },
        {
            address: '/health',
            method: Method.Get,
            role: Access.Open,
        },
    ],
};
