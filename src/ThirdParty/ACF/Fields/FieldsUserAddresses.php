<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Fields;

use App\ThirdParty\ACF\Base\BaseFields;

final class FieldsUserAddresses extends BaseFields
{
    public static string $location = 'user_role';

    public static string $locationSlug = 'all';

    public static string $locationName = 'User Addresses';

    protected function addFields(): void
    {
        $this->fields
            ->addRepeater('mino_addresses', [
                'label' => 'Adressenboek',
                'layout' => 'block',
                'button_label' => 'Voeg adres toe',
            ])
            ->addText('id', ['label' => 'ID', 'wrapper' => ['class' => 'acf-hidden']])
            ->addText('label', ['label' => 'Label'])
            ->addText('first_name', ['label' => 'Voornaam'])
            ->addText('last_name', ['label' => 'Achternaam'])
            ->addText('company', ['label' => 'Bedrijf'])
            ->addText('postcode', ['label' => 'Postcode'])
            ->addText('address_1', ['label' => 'Straat'])
            ->addText('address_2', ['label' => 'Huisnummer'])
            ->addText('city', ['label' => 'Plaats'])
            ->addText('phone', ['label' => 'Telefoon'])
            ->addTrueFalse('is_default', ['label' => 'Standaardadres', 'ui' => 1])
            ->endRepeater();
    }
}
