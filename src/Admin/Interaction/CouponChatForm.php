<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\AdminActionKey;

final readonly class CouponChatForm
{
    public const CODE = 'code';

    public const DISCOUNT = 'discount';

    public const USAGE_LIMIT = 'usage_limit';

    public const VALID_UNTIL = 'valid_until';

    public const MINIMUM_SPEND = 'minimum_spend';

    public const MAX_CODE_LENGTH = 32;

    public function build(): ChatForm
    {
        return new ChatForm(__('Nieuwe kortingscode', 'minomarkt'), AdminActionKey::CouponCreate, [
            new FormField(self::CODE, __('Welke code gebruiken klanten?', 'minomarkt'), FormFieldType::Text, true, [], self::MAX_CODE_LENGTH, __('Bijvoorbeeld ZOMER10.', 'minomarkt')),
            new FormField(self::DISCOUNT, __('Hoeveel korting krijgen klanten?', 'minomarkt'), FormFieldType::Discount, true, [], null, __('Stuur bijvoorbeeld 10% of een vast bedrag zoals 7,50.', 'minomarkt')),
            new FormField(self::USAGE_LIMIT, __('Hoe vaak mag de code worden gebruikt?', 'minomarkt'), FormFieldType::Integer, false, [], null, __('Vul het maximum voor alle klanten samen in, bijvoorbeeld 100.', 'minomarkt')),
            new FormField(self::VALID_UNTIL, __('Tot en met welke datum is de code geldig?', 'minomarkt'), FormFieldType::Date, false, [], null, __('Stuur een einddatum, bijvoorbeeld 31-12.', 'minomarkt')),
            new FormField(self::MINIMUM_SPEND, __('Wat is het minimale bestelbedrag?', 'minomarkt'), FormFieldType::Money, false, [], null, __('Stuur een bedrag, bijvoorbeeld 15,00.', 'minomarkt')),
        ]);
    }
}
