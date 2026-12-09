<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

use App\Customer\Customer;

final class AddressBookPersonalData implements PersonalDataSource
{
    private const GROUP_ID = 'mino-adresboek';

    public function export(int $userId): array
    {
        $customer = Customer::for($userId);
        if ($customer === null) {
            return [];
        }

        $groupLabel = __('Adresboek', 'minomarkt');
        $items = [];
        foreach ($customer->addressBook() as $index => $address) {
            $items[] = new PersonalDataItem(self::GROUP_ID, $groupLabel, sprintf('%s-%d', self::GROUP_ID, $index), [
                new PersonalDataField(__('Label', 'minomarkt'), $address->label),
                new PersonalDataField(__('Voornaam', 'minomarkt'), $address->firstName),
                new PersonalDataField(__('Achternaam', 'minomarkt'), $address->lastName),
                new PersonalDataField(__('Bedrijf', 'minomarkt'), $address->company),
                new PersonalDataField(__('Postcode', 'minomarkt'), $address->postcode),
                new PersonalDataField(__('Straat', 'minomarkt'), $address->address1),
                new PersonalDataField(__('Huisnummer en toevoeging', 'minomarkt'), $address->address2),
                new PersonalDataField(__('Plaats', 'minomarkt'), $address->city),
                new PersonalDataField(__('Telefoon', 'minomarkt'), $address->phone),
            ]);
        }

        return $items;
    }

    public function erase(int $userId): ErasureResult
    {
        $customer = Customer::for($userId);
        if ($customer === null || $customer->addressBook() === []) {
            return ErasureResult::none();
        }

        if ($customer->forgetAddressBook()) {
            return new ErasureResult(true, false);
        }

        return new ErasureResult(false, true, [
            __('Adresboek: de opgeslagen adressen konden niet worden gewist.', 'minomarkt'),
        ]);
    }
}
