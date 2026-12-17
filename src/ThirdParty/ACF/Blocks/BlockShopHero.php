<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Core\Config\OptionsRepository;
use App\Helpers\HeroImage;
use App\Helpers\HeroSearch;
use App\Helpers\OrderChoicePlacement;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Reusable\ReusableFields;
use Timber\Timber;

final class BlockShopHero extends BaseBlock
{
    private const string FIELD_COMPACT = 'compact';

    public const string FIELD_IMAGE = 'image';

    public static string $blockName = 'shop-hero';

    public static ?string $heroImageField = self::FIELD_IMAGE;

    public static string $blockTitle = 'Shop Hero';

    public static string $blockIcon = 'store';

    protected function renderCallback(array $context, array $fields, array $block, string $content = '', bool $is_preview = true): void
    {
        $imageId = $fields[self::FIELD_IMAGE] ?? null;
        $context = array_merge($context, HeroImage::context(is_numeric($imageId) ? (int) $imageId : 0, !empty($fields[self::FIELD_COMPACT])));
        $context[HeroSearch::CONTEXT_KEY] = HeroSearch::isShown($fields);
        $context['pickupNote'] = OrderChoicePlacement::current() !== null && OptionsRepository::instance()->shopping()->showsPickupNote();

        Timber::render('blocks/shop-hero.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('eyebrow', ['label' => 'Eyebrow'])
            ->addText('title', ['label' => 'Title', 'required' => true])
            ->addTextarea('description', ['label' => 'Description', 'rows' => 3])
            ->addFields(ReusableFields::image(args: ['required' => true]))
            ->addRepeater('buttons', ['label' => 'Buttons', 'min' => 1, 'max' => 2, 'layout' => 'block'])
            ->addFields(ReusableFields::button())
            ->endRepeater();
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addTrueFalse(self::FIELD_COMPACT, [
                'label' => __('Compacte weergave', 'minomarkt'),
                'ui' => true,
                'default_value' => false,
            ])
            ->addFields(ReusableFields::search())
        ;
    }
}
