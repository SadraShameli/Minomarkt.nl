<?php

declare(strict_types=1);

namespace App\Customer\Points;

use App\ThirdParty\Loyalty\LoyaltyAccount;

final class LegacyPointsLedger
{
    /**
     * @return list<int>
     */
    public static function customerIds(): array
    {
        return array_values(array_map('intval', get_users(['meta_key' => LoyaltyAccount::LEGACY_LEDGER_META, 'fields' => 'ID'])));
    }

    /**
     * @return list<int>
     */
    public static function unmigratedCustomerIds(): array
    {
        return array_values(array_filter(
            self::customerIds(),
            static fn (int $userId): bool => !LoyaltyAccount::hasMigratedLegacyLedger($userId),
        ));
    }
}
