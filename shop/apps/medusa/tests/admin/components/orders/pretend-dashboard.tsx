import { TooltipProvider } from '@medusajs/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

export function showInDashboard(content: ReactNode, address = '/') {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    function Dashboard({ children }: { readonly children: ReactNode }) {
        return (
            <TooltipProvider>
                <QueryClientProvider client={client}>
                    <MemoryRouter initialEntries={[address]}>
                        {children}
                    </MemoryRouter>
                </QueryClientProvider>
            </TooltipProvider>
        );
    }

    return render(content, { wrapper: Dashboard });
}
