<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

use App\Customer\Customer;
use App\ThirdParty\Newsletter\NewsletterProviderResolver;
use App\ThirdParty\Newsletter\SignupQueue;
use App\ThirdParty\Newsletter\SignupStorageUnavailable;

final class NewsletterContactPersonalData implements PersonalDataSource
{
    public function export(int $userId): array
    {
        return [];
    }

    public function erase(int $userId): ErasureResult
    {
        $provider = NewsletterProviderResolver::makeForErasure();
        $email = Customer::for($userId)?->email() ?? '';
        if ($email === '') {
            return ErasureResult::none();
        }
        try {
            $cancelled = (new SignupQueue())->cancelForEmail($email);
        } catch (SignupStorageUnavailable) {
            return new ErasureResult(false, true, [__('Wachtende nieuwsbrief-aanmeldingen konden niet worden ingetrokken; probeer het opnieuw.', 'minomarkt')]);
        }
        if ($provider === null) {
            return new ErasureResult($cancelled > 0, false);
        }

        if ($provider->forget($email)) {
            return new ErasureResult(true, false);
        }

        return new ErasureResult($cancelled > 0, true, [
            sprintf(__('%s-contact kon niet automatisch worden verwijderd; verwijder handmatig.', 'minomarkt'), $provider->label()),
        ]);
    }
}
