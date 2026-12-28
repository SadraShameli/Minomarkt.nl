import { Access, Method } from './types';
import type { PartRules } from './types';

export const content: PartRules = {
    rules: [
        {
            address: '/api/media/file/:file',
            method: Method.Get,
            role: Access.Open,
        },
        {
            address: '/admin/shop/photos',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/internal/photos',
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/internal/photos',
            method: Method.Post,
            role: Access.Site,
        },
    ],
};
