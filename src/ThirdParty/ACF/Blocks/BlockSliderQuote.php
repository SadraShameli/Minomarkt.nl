<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\ACF\Reusable\ReusableFields;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\PostTypes\PostTypeQuote;
use App\ThirdParty\ACF\Reviews\QuoteReviews;
use Timber\Timber;

final class BlockSliderQuote extends BaseBlock
{
    public static string $blockName = QuoteReviews::BLOCK_NAME;

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Quote Slider';

    public static string $blockIcon = 'format-quote';

    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        $selection = ($fields['selected_quotes'] ?? []) ?: [];
        $quotes = is_array($selection) ? QuoteReviews::selected($selection) : [];

        if ($quotes === []) {
            return;
        }

        $context['items'] = $quotes;

        $context['googleReviewUrl'] = OptionsRepository::instance()->reviews()->googleReviewUrl();

        Timber::render('blocks/slider-quote.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Title',
            ])
            ->addFields(ReusableFields::button())
            ->addRelationship('selected_quotes', [
                'label' => 'Select Quotes',
                'post_type' => PostTypeQuote::$postTypeName,
                'filters' => ['search'],
                'elements' => ['featured_image'],
                'return_format' => 'id',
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
