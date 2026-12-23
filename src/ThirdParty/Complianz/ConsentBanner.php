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
    private const string PRINT_HOOK = 'wp_footer';

    private const int AFTER_PLUGIN = 20;

    private const string BANNER_FILTER = 'cmplz_banner_html';

    private const string PLUGIN_SCRIPT = 'cmplz-cookiebanner';

    private const string BUTTON_WITHOUT_SCRIPTS = '~(id="cmplz-manage-consent-container-nojavascript">[^<]*?)&nbsp;[^<]*~';

    public function boot(): void
    {
        add_filter('cmplz_cookiebanner_settings_html', [$this, 'localize'], 20);
        add_filter(self::BANNER_FILTER, [$this, 'replaceBanner']);
        add_filter('cmplz_manage_consent_html', '__return_empty_string');
        add_action(self::PRINT_HOOK, [$this, 'printOnCookiePolicy'], self::AFTER_PLUGIN);
        add_filter('render_block_complianz/document', [$this, 'nameButtons']);
    }

    public function replaceBanner(string $html): string
    {
        return doing_action(self::PRINT_HOOK) ? ConsentNotice::render(true) : $html;
    }

    public function nameButtons(string $html): string
    {
        $pluginButton = cmplz_get_cookiebanner(cmplz_get_default_banner_id())->save_preferences_x;
        $named = is_string($pluginButton) && $pluginButton !== ''
            ? str_replace($pluginButton, __('Keuze bewaren', 'minomarkt'), $html)
            : $html;

        return (string) preg_replace(self::BUTTON_WITHOUT_SCRIPTS, '$1', $named);
    }

    public function printOnCookiePolicy(): void
    {
        if (did_filter(self::BANNER_FILTER) === 0 && wp_script_is(self::PLUGIN_SCRIPT)) {
            echo ConsentNotice::render(false);
        }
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
