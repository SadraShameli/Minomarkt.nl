<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Reusable\ReusableFields;
use App\ThirdParty\ACF\Base\BaseBlock;

final class BlockGoogleMap extends BaseBlock
{
    public static string $blockName = 'google-map';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Google Map';

    public static string $blockIcon = 'location-alt';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Titel',
                'instructions' => 'De kop bij het adres en de kaart.',
            ])
            ->addFields(ReusableFields::wysiwyg('description', 'Tekst', ['instructions' => 'Staat onder de kop. Leeg: er staat geen tekst.']))
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addTrueFalse('show_content', [
                'label' => 'Titel en tekst tonen',
                'instructions' => 'Uit: de kop en de tekst blijven weg.',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('show_contact', [
                'label' => 'Contactgegevens tonen',
                'instructions' => 'De lijst met adres, telefoon en e-mail. De gegevens zelf staan bij General > Company Info.',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('show_opening_times', [
                'label' => 'Openingstijden tonen',
                'instructions' => 'De tabel met tijden en of we nu open zijn. De tijden zelf staan bij General > Company Info.',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('show_map', [
                'label' => 'Kaart tonen',
                'instructions' => 'De kaart van Google.',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('show_address', [
                'label' => 'Adres tonen',
                'instructions' => 'Het adres in de contactgegevens.',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('show_phone', [
                'label' => 'Telefoon tonen',
                'instructions' => 'Het telefoonnummer in de contactgegevens.',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('show_email', [
                'label' => 'E-mail tonen',
                'instructions' => 'Het e-mailadres in de contactgegevens.',
                'ui' => true,
                'default_value' => true,
            ])
        ;
    }
}
