<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Addresses\FormerAddresses;
use App\Addresses\SitePage;
use App\Core\Content\PostStatus;
use RuntimeException;

final readonly class PageSettingsStep implements ContentUpgradeStep
{
    private const string OPTIONS = 'option';

    public function name(): string
    {
        return 'page-settings';
    }

    public function pending(): array
    {
        foreach (SitePage::cases() as $page) {
            if ($page !== SitePage::PrivacyPolicy) {
                self::field($page);
            }
        }

        $pending = array_map(
            static fn (SitePage $page): string => sprintf('%s: pagina %d (/%s/)', $page->value, self::shownToday($page)->ID, $page->firstPath()),
            self::unset(),
        );

        return self::isFirstRun() ? [...$pending, 'Oude adressen van pagina\'s en categorieën gaan bijhouden.'] : $pending;
    }

    public function run(): void
    {
        foreach (self::unset() as $page) {
            $id = self::shownToday($page)->ID;
            if ($page === SitePage::PrivacyPolicy) {
                update_option($page->value, $id);
            } else {
                update_field(self::field($page), $id, self::OPTIONS);
            }

            if (self::saved($page) !== $id) {
                throw new RuntimeException(sprintf('The setting "%s" was not saved.', $page->value));
            }
        }

        foreach (FormerAddresses::cases() as $addresses) {
            $addresses->prepare();
        }
    }

    public static function pageId(SitePage $page): int
    {
        return self::isFirstRun() ? self::shownToday($page)->ID : $page->id();
    }

    /**
     * @return list<SitePage>
     */
    private static function unset(): array
    {
        $isFirstRun = self::isFirstRun();

        return array_values(array_filter(
            SitePage::cases(),
            static fn (SitePage $page): bool => self::saved($page) === 0 || ($isFirstRun && self::saved($page) !== self::shownToday($page)->ID),
        ));
    }

    private static function shownToday(SitePage $page): \WP_Post
    {
        $saved = self::saved($page);
        $isReadToday = in_array($page, [SitePage::Menu, SitePage::KnowledgeBase], true);
        $post = $isReadToday && $saved > 0 ? get_post($saved) : get_page_by_path($page->firstPath());
        if (!$post instanceof \WP_Post || $post->post_status !== PostStatus::Publish->value) {
            throw new RuntimeException(sprintf('The page "/%s/" is missing or not published.', $page->firstPath()));
        }

        return $post;
    }

    private static function isFirstRun(): bool
    {
        return get_option(FormerAddresses::Pages->value, null) === null;
    }

    private static function saved(SitePage $page): int
    {
        $value = get_option($page === SitePage::PrivacyPolicy ? $page->value : 'options_' . $page->value);

        return is_numeric($value) ? (int) $value : 0;
    }

    private static function field(SitePage $page): string
    {
        $field = acf_get_field($page->value);
        if (!is_array($field) || !is_string($field['key'] ?? null)) {
            throw new RuntimeException(sprintf('The setting "%s" does not exist.', $page->value));
        }

        return $field['key'];
    }
}
