<?php

declare(strict_types=1);

namespace App\ThirdParty\Complianz;

use App\Core\Bootable;

final class CookiePolicyStatistics implements Bootable
{
    private const string REGION = 'eu';

    private const string DOCUMENT = 'cookie-statement';

    private const string CONSENT_PARAGRAPH = 'cmplz_cookie_warning_required_stats_eu';

    private const string ANONYMOUS_PARAGRAPH = 'NOT cmplz_cookie_warning_required_stats_eu';

    public function boot(): void
    {
        add_filter('cmplz_document_elements', [$this, 'describeAnonymousStatistics'], 10, 3);
    }

    /**
     * @param array<int|string, array<string, mixed>> $elements
     *
     * @return array<int|string, array<string, mixed>>
     */
    public function describeAnonymousStatistics(array $elements, string $region, string $type): array
    {
        if ($region !== self::REGION || $type !== self::DOCUMENT) {
            return $elements;
        }

        $kept = [];
        foreach ($elements as $key => $element) {
            $condition = $element['callback_condition'] ?? null;
            if ($condition === self::CONSENT_PARAGRAPH) {
                continue;
            }
            if ($condition === self::ANONYMOUS_PARAGRAPH) {
                unset($element['callback_condition']);
            }
            $kept[$key] = $element;
        }

        return $kept;
    }
}
