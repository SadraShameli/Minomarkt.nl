import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { Access, Method } from './types.ts';
import type { Address, PartRules, StaffRule } from './types.ts';

function ownerSees(address: Address, action: StaffAction): StaffRule {
    return { action, address, method: Method.Get, role: Access.Owner };
}

export const reports: PartRules = {
    rules: [
        {
            address: '/admin/shop/figures',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/shop/figures/requests/:name',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            action: StaffAction.FiguresDownload,
            address: '/admin/shop/figures/file',
            method: Method.Get,
            role: Access.Staff,
        },
        ownerSees('/admin/shop/figures/owner', StaffAction.FiguresPeriod),
        {
            ...ownerSees(
                '/admin/shop/figures/standard/:name',
                StaffAction.FiguresPeriod,
            ),
            view: true,
        },
        ownerSees('/admin/shop/tax', StaffAction.TaxDownload),
        ownerSees('/admin/shop/tax/file', StaffAction.TaxDownload),
        ownerSees('/admin/shop/tax/mollie', StaffAction.TaxDownload),
        ownerSees('/admin/shop/tax/rates', StaffAction.TaxRate),
        {
            action: StaffAction.TaxRate,
            address: '/admin/shop/tax/rates',
            method: Method.Post,
            role: Access.Owner,
        },
    ],
};
