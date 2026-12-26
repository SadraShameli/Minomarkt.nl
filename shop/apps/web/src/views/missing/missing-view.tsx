import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panels } from '~/components/page/panels';
import { HOME_ADDRESS } from '~/content/fields/address';

export function MissingView() {
    return (
        <Panels>
            <PageOpening
                actions={[{ title: 'Naar de homepage', url: HOME_ADDRESS }]}
                layout={OpeningLayout.Plain}
                title="Deze pagina bestaat niet"
            />
        </Panels>
    );
}
