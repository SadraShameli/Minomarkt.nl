<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Core\Bootable;

final class FillerSentenceFilter implements Bootable
{
    private const string FILTERED_SETTING = 'additional_content';

    public function boot(): void
    {
        add_filter('woocommerce_email_get_option', [$this, 'keepUsefulPart'], 10, 4);
    }

    public function keepUsefulPart(mixed $value, mixed $email, mixed $original, mixed $setting): mixed
    {
        if ($setting !== self::FILTERED_SETTING || !is_string($value)) {
            return $value;
        }

        return FillerSentence::find($value)?->usefulPart() ?? $value;
    }
}
