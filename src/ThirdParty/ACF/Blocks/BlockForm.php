<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Forms\Definition\CateringTimes;
use App\Forms\FormKind;
use App\Pages\CateringAmount;
use App\Pages\CateringAmounts;

final class BlockForm extends BaseBlock
{
    public const string AMOUNTS_TAB = 'amounts_dishes';

    private const int MAX_AMOUNTS = 3;

    public static string $blockName = 'form';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Form';

    public static string $blockIcon = 'feedback';

    /** @var array<string> */
    public static array $blockKeywords = ['formulier', 'contact', 'catering'];

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Titel',
                'instructions' => 'De kop bij het formulier.',
            ])
            ->addTextarea('description', [
                'label' => 'Tekst',
                'instructions' => 'Staat onder de kop. Leeg: er staat geen tekst.',
            ])
            ->addSelect('form', [
                'label' => 'Formulier',
                'instructions' => 'Welk formulier hier staat.',
                'choices' => FormKind::choices(),
                'return_format' => 'value',
                'multiple' => 0,
                'allow_null' => 0,
                'required' => true,
            ])
            ->addSelect(CateringTimes::FIRST, [
                'label' => 'Eerste afhaaltijd',
                'instructions' => 'De vroegste tijd bij "Tijd ophalen" in het formulier.',
                'choices' => CateringTimes::ofDay(),
                'default_value' => CateringTimes::USUAL_FIRST,
                'return_format' => 'value',
                'allow_null' => false,
                'wrapper' => ['width' => '50'],
            ])
            ->addSelect(CateringTimes::LAST, [
                'label' => 'Laatste afhaaltijd',
                'instructions' => 'De laatste tijd in dezelfde lijst. Ligt deze voor de eerste tijd, dan toont het formulier 12:00 tot 21:00.',
                'choices' => CateringTimes::ofDay(),
                'default_value' => CateringTimes::USUAL_LAST,
                'return_format' => 'value',
                'allow_null' => false,
                'wrapper' => ['width' => '50'],
            ])
            ->addTab(self::AMOUNTS_TAB, ['label' => 'Hoeveel eten'])
            ->addText(CateringAmounts::TITLE, [
                'label' => 'Titel',
                'instructions' => 'De kop van het deel met de drie gerechten, boven het formulier. Leeg: er staat geen kop.',
            ])
            ->addRepeater(CateringAmounts::DISHES, [
                'label' => 'Gerechten met advies',
                'instructions' => 'Staan naast elkaar onder de kop. Geen gerechten: het hele deel blijft weg.',
                'max' => self::MAX_AMOUNTS,
                'layout' => 'block',
                'button_label' => 'Gerecht toevoegen',
            ])
            ->addText(CateringAmount::TITLE, [
                'label' => 'Naam',
                'instructions' => 'Staat onder de foto, bijvoorbeeld Pizza\'s.',
                'required' => true,
            ])
            ->addTextarea(CateringAmount::TEXT, [
                'label' => 'Advies',
                'instructions' => 'Hoeveel je per persoon nodig hebt. Staat onder de naam. Leeg: er staat geen advies.',
                'rows' => 3,
            ])
            ->addPostObject(CateringAmount::DISH, [
                'label' => 'Foto van gerecht',
                'instructions' => 'De foto van dit gerecht staat erboven. Haal je het gerecht uit de shop, dan blijft dit onderdeel weg.',
                'post_type' => [PostType::Product->value],
                'post_status' => [PostStatus::Publish->value],
                'return_format' => 'id',
                'allow_null' => 0,
                'required' => true,
            ])
            ->endRepeater()
            ->addPostObject(CateringAmounts::ARTICLE, [
                'label' => 'Artikel uit de kennisbank',
                'instructions' => 'De link onder de gerechten. De tekst van de link is de titel van het artikel. Leeg: er staat geen link.',
                'post_type' => [PostType::KnowledgeBase->value],
                'post_status' => [PostStatus::Publish->value],
                'return_format' => 'id',
                'allow_null' => 1,
            ])
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
