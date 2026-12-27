import { ArrowLink } from '~/components/page/arrow-link';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { HOME_ADDRESS } from '~/content/fields/address';
import { USUAL_NOT_FOUND } from '~/content/utilities/error-page-texts';

export default function NotFound() {
    return (
        <main>
            <Panels>
                <Panel isTall tone={PanelTone.Sand}>
                    <h1 className="text-40-48 leading-none font-extrabold tracking-[-0.03em]">
                        {USUAL_NOT_FOUND.title}
                    </h1>
                    <p className="mt-space-14-16 max-w-[34em]">
                        {USUAL_NOT_FOUND.text}
                    </p>
                    <ArrowLink
                        className="mt-space-14-16"
                        link={{
                            title: 'Terug naar de homepagina',
                            url: HOME_ADDRESS,
                        }}
                    />
                </Panel>
            </Panels>
        </main>
    );
}
