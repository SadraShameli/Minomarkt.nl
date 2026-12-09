<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Request;

use App\Customer\Preferences;

final readonly class PreferencesRequest
{
    /**
     * @param array<int, string> $dietarySlugs
     */
    public function __construct(
        public array $dietarySlugs,
        public string $pickupWindow,
        public bool $newsletter,
    ) {
    }

    public static function fromPost(): self
    {
        $rawDietary = $_POST['dietary'] ?? [];
        $slugs = is_array($rawDietary)
            ? array_values(array_map(static fn (mixed $value): string => sanitize_key((string) $value), $rawDietary))
            : [];

        return new self(
            $slugs,
            sanitize_text_field((string) wp_unslash($_POST['pickup_window'] ?? Preferences::PICKUP_WINDOW_ANY)),
            !empty($_POST['newsletter']),
        );
    }
}
