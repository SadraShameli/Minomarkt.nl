<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Core\Config\Section\BundleHubOptions;
use App\Core\Content\PostStatus;
use App\ThirdParty\Bundle\Bundle;
use RuntimeException;

final readonly class PackagesStep implements ContentUpgradeStep
{
    private const string SHOWN_TODAY = 'gezinspakket';

    private const string OPTION = 'options_' . BundleHubOptions::BUNDLE;

    public function name(): string
    {
        return 'packages';
    }

    public function pending(): array
    {
        return get_option(self::OPTION, null) === null ? [sprintf(__('Pakketten: de foto van "%s" kiezen voor bovenaan de pagina.', 'minomarkt'), get_the_title(self::package()))] : [];
    }

    public function run(): void
    {
        $field = acf_get_field(BundleHubOptions::BUNDLE);
        if (!is_array($field) || update_field((string) $field['key'], self::package()->ID, 'option') === false) {
            throw new RuntimeException('The package for the packages page was not saved.');
        }
    }

    private static function package(): \WP_Post
    {
        $package = get_page_by_path(self::SHOWN_TODAY, OBJECT, Bundle::POST_TYPE);

        return $package instanceof \WP_Post && $package->post_status === PostStatus::Publish->value
            ? $package
            : throw new RuntimeException(sprintf('The package "%s" is missing or not published.', self::SHOWN_TODAY));
    }
}
