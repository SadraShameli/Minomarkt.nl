<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\AdminActionKey;
use App\Customer\Points\PointsAdjustment;

final readonly class LoyaltyAdjustChatForm
{
    public const POINTS = 'points';

    public const REASON = 'reason';

    public function build(int $userId): ChatForm
    {
        return new ChatForm(
            sprintf(__('Punten wijzigen · klant #%d', 'minomarkt'), $userId),
            AdminActionKey::LoyaltyAdjust,
            [
                new FormField(self::POINTS, __('Hoeveel punten wil je aanpassen?', 'minomarkt'), FormFieldType::Integer, true, [], null, __('Stuur bijvoorbeeld 50 om toe te voegen of -20 om af te trekken.', 'minomarkt')),
                new FormField(self::REASON, __('Waarvoor pas je de punten aan?', 'minomarkt'), FormFieldType::Text, true, [], PointsAdjustment::MAX_REASON_LENGTH, __('Alleen het team ziet je reden, bijvoorbeeld ‘te laat klaar’.', 'minomarkt')),
            ],
            (string) $userId,
        );
    }
}
