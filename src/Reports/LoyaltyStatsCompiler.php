<?php

declare(strict_types=1);

namespace App\Reports;

use App\Core\Config\OptionsRepository;
use App\Customer\Points\LegacyPointsLedger;
use App\ThirdParty\ACF\PostTypes\PostTypeLoyaltyEntry;
use App\ThirdParty\Loyalty\ExpiryMode;
use App\ThirdParty\Loyalty\LedgerEntryType;
use App\ThirdParty\Loyalty\LoyaltyAccount;
use App\ThirdParty\Loyalty\LoyaltyAllocationMismatch;
use App\ThirdParty\Loyalty\LoyaltyEntry;
use App\ThirdParty\Loyalty\LoyaltyExpiry;

final readonly class LoyaltyStatsCompiler
{
    public const TOP_CUSTOMERS = 5;

    private const BATCH_SIZE = 500;

    private const POST_DATE_FORMAT = 'Y-m-d H:i:s';

    public function compile(\DateTimeImmutable $since, int $topCustomers = self::TOP_CUSTOMERS): LoyaltyStats
    {
        $floor = $since->format(self::POST_DATE_FORMAT);
        $points = [];
        $entries = [];
        $balances = [];

        foreach ($this->entries() as $post) {
            $type = LedgerEntryType::tryFrom((string) get_field(PostTypeLoyaltyEntry::FIELD_TYPE, $post->ID));
            if ($type === null) {
                continue;
            }

            $amount = (int) get_field(PostTypeLoyaltyEntry::FIELD_POINTS, $post->ID);
            $customerId = (int) $post->post_author;
            if ($customerId > 0) {
                $balances[$customerId] = ($balances[$customerId] ?? 0) + $amount;
            }

            if ($post->post_date >= $floor) {
                $points[$type->value] = ($points[$type->value] ?? 0) + $amount;
                $entries[$type->value] = ($entries[$type->value] ?? 0) + 1;
            }
        }

        $totals = [];
        foreach (LedgerEntryType::cases() as $type) {
            if (isset($entries[$type->value])) {
                $totals[] = new LoyaltyTypeTotal($type, $points[$type->value] ?? 0, $entries[$type->value]);
            }
        }

        $positive = array_filter($balances, static fn (int $balance): bool => $balance > 0);
        arsort($positive);

        return new LoyaltyStats(
            since: $since,
            periodTotals: $totals,
            outstandingPoints: array_sum($positive),
            customersWithBalance: count($positive),
            topCustomers: $this->top($positive, $topCustomers),
            unmigratedLedgers: count(LegacyPointsLedger::unmigratedCustomerIds()),
        );
    }

    public function upcomingExpiry(\DateTimeImmutable $until): LoyaltyExpiryReport
    {
        $config = OptionsRepository::instance()->loyalty();
        if ($config->expiryMode() === ExpiryMode::Never) {
            return new LoyaltyExpiryReport([], 0, false);
        }

        $accounts = [];
        foreach ($this->entries() as $post) {
            $userId = (int) $post->post_author;
            $entry = $userId > 0 ? LoyaltyEntry::fromPost($post) : null;
            if ($entry !== null) {
                $accounts[$userId] ??= new LoyaltyAccount();
                $accounts[$userId]->append($entry);
            }
        }

        $customers = [];
        $unavailable = 0;
        foreach ($accounts as $userId => $account) {
            try {
                $expiry = LoyaltyExpiry::preview($account, $config);
            } catch (LoyaltyAllocationMismatch $error) {
                $unavailable++;
                error_log($error->getMessage());
                continue;
            }

            if ($expiry !== null && $expiry->at <= $until) {
                $customers[] = new LoyaltyCustomerExpiry($userId, self::customerName($userId), $expiry);
            }
        }

        usort($customers, static fn (LoyaltyCustomerExpiry $a, LoyaltyCustomerExpiry $b): int => ($a->expiry->at <=> $b->expiry->at) ?: ($a->userId <=> $b->userId));

        return new LoyaltyExpiryReport($customers, $unavailable, true);
    }

    /**
     * @param array<int, int> $balances
     * @return list<LoyaltyCustomerBalance>
     */
    private function top(array $balances, int $limit): array
    {
        $top = [];
        foreach (array_slice($balances, 0, max(0, $limit), true) as $userId => $balance) {
            $top[] = new LoyaltyCustomerBalance(
                userId: $userId,
                displayName: self::customerName($userId),
                points: $balance,
            );
        }

        return $top;
    }

    private static function customerName(int $userId): string
    {
        $user = get_userdata($userId);

        return $user instanceof \WP_User && $user->display_name !== '' ? $user->display_name : sprintf('#%d', $userId);
    }

    /**
     * @return \Generator<int, \WP_Post>
     */
    private function entries(): \Generator
    {
        $page = 1;

        do {
            $query = new \WP_Query([
                'post_type' => PostTypeLoyaltyEntry::$postTypeName,
                'post_status' => PostTypeLoyaltyEntry::POST_STATUS,
                'posts_per_page' => self::BATCH_SIZE,
                'paged' => $page,
                'orderby' => 'ID',
                'order' => 'ASC',
                'no_found_rows' => true,
                'ignore_sticky_posts' => true,
                'update_post_term_cache' => false,
            ]);

            $batch = count($query->posts ?? []);
            foreach ($query->posts ?? [] as $post) {
                if ($post instanceof \WP_Post) {
                    yield $post;
                }
            }

            $page++;
        } while ($batch === self::BATCH_SIZE);
    }
}
