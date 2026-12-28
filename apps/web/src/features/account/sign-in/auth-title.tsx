import { PageTitle } from '~/components/page/page-title';

export function AuthTitle({ title }: { readonly title: string }) {
    return (
        <PageTitle
            beat={0}
            className="mb-[calc(14px+var(--account-room)*0.024)] desktop:mb-[calc(16px+var(--account-room)*0.054)]"
            key={title}
            title={title}
        />
    );
}
