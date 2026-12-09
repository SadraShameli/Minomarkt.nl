<?php

declare(strict_types=1);

namespace App\ThirdParty\Complianz;

use App\Core\Bootable;

/**
 * @phpstan-type BannerTextValue array{text: string, show?: bool|int}
 * @phpstan-type BannerSettings array<string, string|int|bool|BannerTextValue>
 */
final class ConsentBanner implements Bootable
{
    public function boot(): void
    {
        add_filter('cmplz_cookiebanner_settings_html', [$this, 'localize'], 20);
    }

    /**
     * @param BannerSettings $settings
     *
     * @return BannerSettings
     */
    public function localize(array $settings): array
    {
        if (!str_starts_with(get_locale(), 'nl')) {
            return $settings;
        }

        foreach (BannerText::cases() as $field) {
            $value = $settings[$field->value] ?? null;
            if (is_array($value)) {
                $value['text'] = $this->translate($value['text']);
            } elseif (is_string($value)) {
                $value = $this->translate($value);
            } else {
                continue;
            }

            $settings[$field->value] = $value;
        }

        return $settings;
    }

    private function translate(string $text): string
    {
        $translated = translate($text, 'complianz-gdpr');

        return $translated === $text ? $text : esc_html($translated);
    }
}
