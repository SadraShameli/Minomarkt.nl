<?php

declare(strict_types=1);

namespace App\Legal;

final class LegalTexts
{
    private const string SOURCE_FOLDER = 'deployment/legal/';

    private const string REPLACED_BLOCK = 'complianz/document';

    /**
     * @return list<LegalPage>
     */
    public static function install(): array
    {
        $installed = [];
        foreach (LegalPage::cases() as $page) {
            $post = $page->post();
            if (!has_block(self::REPLACED_BLOCK, $post)) {
                continue;
            }

            self::write($post, self::text($page));
            $installed[] = $page;
        }

        return $installed;
    }

    private static function write(\WP_Post $post, string $text): void
    {
        wp_save_post_revision($post->ID);
        kses_remove_filters();
        $result = wp_update_post(['ID' => $post->ID, 'post_content' => wp_slash($text)], true);
        kses_init();
        if (is_wp_error($result)) {
            throw new \RuntimeException($result->get_error_message());
        }
    }

    private static function text(LegalPage $page): string
    {
        $path = get_theme_file_path(self::SOURCE_FOLDER . $page->value . '.html');
        $text = is_readable($path) ? file_get_contents($path) : false;
        if ($text === false) {
            throw new \RuntimeException(sprintf('The text of "%s" is missing.', $page->value));
        }

        return trim($text);
    }
}
