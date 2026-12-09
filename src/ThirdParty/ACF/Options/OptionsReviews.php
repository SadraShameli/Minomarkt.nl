<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\Core\Config\Section\ReviewOptions;
use App\ThirdParty\ACF\Base\BaseOptions;

final class OptionsReviews extends BaseOptions
{
    public static string $pageTitle = 'Beoordelingen';

    public static string $menuTitle = 'Beoordelingen';

    public static string $menuSlug = 'reviews';

    protected bool $isMain = false;

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addUrl('review_google_url', [
                'label' => 'Google review-link',
                'instructions' => 'Plak hier de review-link uit je Google Bedrijfsprofiel (Reviews lezen > Meer reviews krijgen > Kopiëren). Alleen links die beginnen met https:// worden gebruikt.',
                'placeholder' => 'https://g.page/r/.../review',
            ])
            ->addNumber('review_request_delay_hours', [
                'label' => 'Wachttijd na afhalen (uren)',
                'instructions' => 'Het beoordelingsverzoek wordt pas verstuurd als het afhaalmoment minstens zoveel uur geleden is.',
                'default_value' => ReviewOptions::DEFAULT_DELAY_HOURS,
                'min' => 1,
                'step' => 1,
            ])
            ->addNumber('review_request_cooldown_days', [
                'label' => 'Maximaal één verzoek per klant per (dagen)',
                'instructions' => 'Een klant krijgt binnen dit aantal dagen niet opnieuw een beoordelingsverzoek. 0 = geen beperking.',
                'default_value' => ReviewOptions::DEFAULT_COOLDOWN_DAYS,
                'min' => 0,
                'step' => 1,
            ]);
    }
}
