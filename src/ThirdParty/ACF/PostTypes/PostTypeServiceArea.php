<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\PostTypes;

use App\Helpers\ProductSelection;
use App\Product\ProductOrder;
use App\ServiceArea\AreaField;
use App\ServiceArea\AreaKind;
use App\ThirdParty\ACF\Base\BasePostType;

final class PostTypeServiceArea extends BasePostType
{
    public static string $postTypeName = 'mino_area';

    public static string $pluralName = 'Afhaalgebieden';

    public static string $singularName = 'Afhaalgebied';

    public static string $slug = 'afhalen';

    public static string $menuIcon = 'dashicons-location';

    public static bool $public = true;

    public static bool $publiclyQueryable = true;

    protected static bool $hasArchive = true;

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addTextarea(AreaField::Intro->value, [
                'label' => 'Introductie (optioneel)',
                'instructions' => 'Laat leeg voor een automatisch gegenereerde introductie op basis van afstand en ligging.',
                'rows' => 3,
            ])
        ;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addSelect(AreaField::Kind->value, [
                'label' => 'Soort gebied',
                'choices' => AreaKind::choices(),
                'default_value' => AreaKind::Town->value,
                'return_format' => 'value',
                'required' => 1,
            ])
            ->addText(AreaField::Municipality->value, [
                'label' => 'Gemeente',
                'required' => 1,
            ])
            ->addNumber(AreaField::Latitude->value, [
                'label' => 'Breedtegraad',
                'instructions' => 'Middelpunt van de wijk of plaats (PDOK Locatieserver), bijv. 52.59985',
                'step' => 0.000001,
                'min' => -90,
                'max' => 90,
                'required' => 1,
            ])
            ->addNumber(AreaField::Longitude->value, [
                'label' => 'Lengtegraad',
                'instructions' => 'Middelpunt van de wijk of plaats (PDOK Locatieserver), bijv. 4.70857',
                'step' => 0.000001,
                'min' => -180,
                'max' => 180,
                'required' => 1,
            ])
            ->addNumber(AreaField::Residents->value, [
                'label' => 'Inwoners (optioneel)',
                'instructions' => 'Aantal inwoners volgens CBS Kerncijfers wijken en buurten.',
                'min' => 0,
            ])
            ->addNumber(AreaField::ResidentsYear->value, [
                'label' => 'Peiljaar inwoners',
                'instructions' => 'Jaar van de CBS-telling (stand op 1 januari).',
                'min' => 2000,
                'max' => 2100,
            ])
        ;
    }

    protected function addFieldsRelations(): void
    {
        $this->fields
            ->addRelationship(AreaField::Products->value, [
                'label' => 'Uitgelichte gerechten',
                'post_type' => ProductOrder::POST_TYPE,
                'post_status' => 'publish',
                'filters' => ['search', 'taxonomy'],
                'elements' => ['featured_image'],
                'return_format' => 'id',
                'max' => ProductSelection::MAX_PRODUCTS,
            ])
        ;
    }

    protected function addFieldsSettings(): void
    {
    }
}
