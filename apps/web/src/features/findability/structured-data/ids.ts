import type { IdReference } from 'schema-dts';

export const NodeName = {
    Catering: 'catering',
    Menu: 'menu',
    Organization: 'schema-publishing-organization',
    OrganizationLogo: 'schema-organization-logo',
    Restaurant: 'restaurant',
    Store: 'store',
    Website: 'schema-website',
    WebsiteIcon: 'schema-site-logo',
} as const;

export type NodeName = (typeof NodeName)[keyof typeof NodeName];

export function nodeId(name: NodeName, siteAddress: string): string {
    return new URL(`/#${name}`, siteAddress).href;
}

export function referTo(name: NodeName, siteAddress: string): IdReference {
    return { '@id': nodeId(name, siteAddress) };
}
