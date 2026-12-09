<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

use App\Customer\Privacy\PersonalDataSource;
use App\Customer\Privacy\PersonalDataItem;
use App\Customer\Privacy\PersonalDataField;
use App\Customer\Privacy\ErasureResult;

final class PersonalData implements PersonalDataSource
{
    private const string GROUP_ID = 'mino-social-login';

    /** @return list<PersonalDataItem> */
    public function export(int $userId): array
    {
        $subject = Provider::Google->instance()?->isUserConnected($userId);
        if (!is_string($subject) || $subject === '') {
            return [];
        }

        return [new PersonalDataItem(self::GROUP_ID, __('Gekoppelde accounts', 'minomarkt'), self::GROUP_ID . '-' . Provider::Google->value, [
            new PersonalDataField(__('Aanbieder', 'minomarkt'), Provider::Google->value),
            new PersonalDataField(__('Account-ID', 'minomarkt'), $subject),
        ])];
    }

    public function erase(int $userId): ErasureResult
    {
        $provider = Provider::Google->instance();
        if ($provider === null || !$provider->isUserConnected($userId)) {
            return ErasureResult::none();
        }
        $provider->removeConnectionByUserID($userId);
        $retained = (bool) $provider->isUserConnected($userId);

        return new ErasureResult(!$retained, $retained);
    }
}
