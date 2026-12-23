<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\Core\Config\Section\WelcomeOfferOptions;
use App\Core\Content\PostType;
use App\ThirdParty\ACF\Base\BaseOptions;

final class OptionsWelcomeOffer extends BaseOptions
{
    public static string $pageTitle = 'Welkomstaanbieding';

    public static string $menuTitle = 'Welkomstaanbieding';

    public static string $menuSlug = 'welcome-offer';

    protected bool $isMain = false;

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addTrueFalse(WelcomeOfferOptions::FIELD_ENABLED, [
                'label' => 'Welkomstaanbieding actief',
                'instructions' => 'Bezoekers van de welkomstpagina krijgen de kortingscode automatisch op hun eerste online bestelling.',
                'ui' => true,
            ])
            ->addText(WelcomeOfferOptions::FIELD_COUPON, [
                'label' => 'Kortingscode',
                'instructions' => 'Maak de code eerst aan onder Marketing > Coupons (bijv. WELKOM) en stel daar het bedrag, de minimale besteding en "Gebruikslimiet per gebruiker: 1" in. De site laat de code alleen toe bij een eerste online bestelling.',
                'placeholder' => 'WELKOM',
            ])
            ->addPostObject(WelcomeOfferOptions::FIELD_PAGE, [
                'label' => 'Welkomstpagina',
                'instructions' => 'De pagina waar de QR-codes op de tasjes en kaartjes naartoe linken.',
                'post_type' => [PostType::Page->value],
                'return_format' => 'id',
                'allow_null' => 1,
            ])
        ;
    }
}
