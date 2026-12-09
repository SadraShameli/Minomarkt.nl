<?php

declare(strict_types=1);

namespace App\Cli;

use App\Customer\Points\LegacyPointsLedger;
use App\ThirdParty\ACF\PostTypes\PostTypeLoyaltyEntry;
use App\ThirdParty\Loyalty\LoyaltyExpiry;

final class LoyaltyExpireCommand extends Command
{
    protected string $name = 'mino loyalty expire';

    protected string $shortDesc = 'Expire loyalty points per the configured expiry policy.';

    public function handle(array $args, array $assoc): void
    {
        $unmigrated = LegacyPointsLedger::unmigratedCustomerIds();

        if ($unmigrated !== []) {
            \WP_CLI::error(sprintf(
                '%d customer(s) still have an unmigrated Mino Punten ledger (#%s). Resolve the legacy balances before expiring points; nothing was expired.',
                count($unmigrated),
                implode(', #', $unmigrated),
            ));

            return;
        }

        $expiry = new LoyaltyExpiry();

        $entries = get_posts([
            'post_type' => PostTypeLoyaltyEntry::$postTypeName,
            'post_status' => PostTypeLoyaltyEntry::POST_STATUS,
            'posts_per_page' => -1,
            'no_found_rows' => true,
            'update_post_meta_cache' => false,
            'update_post_term_cache' => false,
        ]);

        $userIds = array_values(array_unique(array_map(
            static fn (\WP_Post $entry): int => (int) $entry->post_author,
            $entries,
        )));

        $total = 0;
        $affected = 0;
        $failed = [];
        foreach ($userIds as $userId) {
            try {
                $expired = $expiry->expireUser($userId);
            } catch (\Throwable $exception) {
                \WP_CLI::warning(sprintf('#%d failed: %s', $userId, $exception->getMessage()));
                $failed[] = $userId;
                continue;
            }

            if ($expired > 0) {
                $total += $expired;
                $affected++;
            }
        }

        $summary = sprintf('Expired %d points across %d customers', $total, $affected);

        if ($failed === []) {
            \WP_CLI::success($summary . '.');
            return;
        }

        \WP_CLI::error(sprintf(
            '%s, %d failed: #%s. Every other customer was processed; the next run tries the failed ones again.',
            $summary,
            count($failed),
            implode(', #', $failed),
        ));
    }
}
