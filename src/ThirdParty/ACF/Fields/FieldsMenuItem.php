<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Fields;

use App\Helpers\NavigationImage;
use App\Helpers\NavigationOverview;
use App\Helpers\NavigationPanelContext;
use App\ThirdParty\ACF\Base\BaseFields;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class FieldsMenuItem extends BaseFields
{
    public static string $location = 'nav_menu_item';

    public static string $locationSlug = 'all';

    public static string $locationName = 'Menuafbeelding';

    protected function addFields(): void
    {
        $this->fields->addFields(ReusableFields::image(NavigationImage::FIELD, 'Menuafbeelding', [
            'instructions' => 'Kies de afbeelding die naast de titel en beschrijving in het menu verschijnt.',
        ]));
        $this->fields->addText(NavigationOverview::FIELD, [
            'label' => 'Tekst overzichtslink',
            'instructions' => 'Voor een menu met onderliggende items. Laat leeg voor Bekijk alles.',
        ]);
        $this->fields->addTrueFalse(NavigationPanelContext::FOOTER_FIELD, [
            'label' => 'Link onderaan submenu',
            'instructions' => 'Toon deze link naast de overzichtslink, zonder afbeelding.',
            'ui' => 1,
            'default_value' => 0,
        ]);
        $this->fields->addTrueFalse(NavigationPanelContext::BUNDLES_FIELD, [
            'label' => 'Pakketten in submenu',
            'instructions' => 'Toon alle gepubliceerde pakketten als kaarten in het submenu van dit item.',
            'ui' => 1,
            'default_value' => 0,
        ]);
        $this->fields->addTrueFalse(NavigationPanelContext::MENU_SECTIONS_FIELD, [
            'label' => 'Menusecties in submenu',
            'instructions' => 'Toon de secties van het menu op de gekoppelde pagina als snelkoppelingen in het submenu van dit item.',
            'ui' => 1,
            'default_value' => 0,
        ]);
    }
}
