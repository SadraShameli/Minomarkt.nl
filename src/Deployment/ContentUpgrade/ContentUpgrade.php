<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

final class ContentUpgrade
{
    private const string RECONNECT = 'reconnect_retries';

    private const string DONE_OPTION = 'mino_content_upgrades';

    public static function pending(bool $again = false): ContentUpgradeReport
    {
        return self::summary(self::reports($again));
    }

    public static function run(bool $again = false): ContentUpgradeReport
    {
        wp_cache_flush();
        $reports = self::reports($again);
        self::together(static function () use ($again, $reports): void {
            foreach (self::steps($again) as $name => $step) {
                if ($reports[$name]->changes !== []) {
                    $step->run();
                }
                self::remember($name);
            }
        });

        return self::summary($reports);
    }

    /**
     * @return array<string, ContentUpgradeReport>
     */
    private static function reports(bool $again): array
    {
        return array_map(
            static fn (ContentUpgradeStep $step): ContentUpgradeReport => new ContentUpgradeReport($step->pending(), $step instanceof SkipsWhatIsMissing ? $step->skipped() : []),
            self::steps($again),
        );
    }

    /**
     * @param array<string, ContentUpgradeReport> $reports
     */
    private static function summary(array $reports): ContentUpgradeReport
    {
        return array_reduce($reports, static fn (ContentUpgradeReport $all, ContentUpgradeReport $report): ContentUpgradeReport => $all->and($report), new ContentUpgradeReport([]));
    }

    /**
     * @param \Closure(): void $write
     */
    private static function together(\Closure $write): void
    {
        global $wpdb;
        $retries = $wpdb->__get(self::RECONNECT);
        $wpdb->__set(self::RECONNECT, 0);
        if ($wpdb->query('START TRANSACTION') === false) {
            throw new \RuntimeException('Cannot start the content upgrade.');
        }

        try {
            $write();
            if ($wpdb->query('COMMIT') === false) {
                throw new \RuntimeException('Cannot finish the content upgrade.');
            }
        } catch (\Throwable $error) {
            $wpdb->query('ROLLBACK');
            wp_cache_flush();
            throw $error;
        } finally {
            $wpdb->__set(self::RECONNECT, $retries);
        }
    }

    /**
     * @return array<string, ContentUpgradeStep>
     */
    private static function steps(bool $again): array
    {
        $done = $again ? [] : self::done();
        $steps = [];
        foreach ([new PageSettingsStep(), new CategorySettingsStep(), new HomepageStep(), new CateringStep(), new MenuStep(), new PackagesStep(), new PrivacyStep(), new PageTextsStep(), new ShopTextsStep(), new FooterMenuStep()] as $step) {
            if (!in_array($step->name(), $done, true)) {
                $steps[$step->name()] = $step;
            }
        }

        return $steps;
    }

    private static function remember(string $name): void
    {
        $done = array_values(array_unique([...self::done(), $name]));
        update_option(self::DONE_OPTION, $done, false);
        if (self::done() !== $done) {
            throw new \RuntimeException(sprintf('The content upgrade "%s" ran, but this could not be stored.', $name));
        }
    }

    /**
     * @return list<string>
     */
    private static function done(): array
    {
        $done = get_option(self::DONE_OPTION, []);

        return is_array($done) ? array_values(array_filter($done, is_string(...))) : [];
    }
}
