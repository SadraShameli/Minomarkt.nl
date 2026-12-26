import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panels } from '~/components/page/panels';

export function PasswordView() {
    return (
        <Panels>
            <PageOpening
                layout={OpeningLayout.Plain}
                text="Je hebt een wachtwoord nodig om deze pagina te openen."
                title="Deze pagina is beveiligd"
            />
        </Panels>
    );
}
