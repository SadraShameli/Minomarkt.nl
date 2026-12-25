<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

use App\Core\Bootable;
use App\ThirdParty\Notifications\Emails\MailColor;

final class CardFieldStyle implements Bootable
{
    private const string OPTION_PREFIX = 'pre_option_mollie_components_';

    private const string FONT_SIZE = '18px';

    private const string FONT_SIZE_ON_PHONE = '16px';

    private const string FONT_WEIGHT = '500';

    private const string UNSEEN = 'transparent';

    public function boot(): void
    {
        foreach (['color', 'invalid_color'] as $option) {
            add_filter(self::OPTION_PREFIX . $option, static fn (): string => MailColor::Primary950->value);
        }
        add_filter(self::OPTION_PREFIX . '::placeholder', static fn (): array => ['color' => self::UNSEEN]);
        add_filter(self::OPTION_PREFIX . 'fontSize', static fn (): string => wp_is_mobile() ? self::FONT_SIZE_ON_PHONE : self::FONT_SIZE);
        add_filter(self::OPTION_PREFIX . 'fontWeight', static fn (): string => self::FONT_WEIGHT);
    }
}
