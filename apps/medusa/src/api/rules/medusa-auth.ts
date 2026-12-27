import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types';
import type { PartRules } from './types';

export const medusaAuth: PartRules = {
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
                LimitName.LoginUserTotal,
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
            limit: [LimitName.LostPasswordIp, LimitName.LostPasswordIdentifier],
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
