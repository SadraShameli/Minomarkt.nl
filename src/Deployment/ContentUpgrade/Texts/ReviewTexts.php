<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\ThirdParty\ACF\PostTypes\PostTypeQuote;

final class ReviewTexts
{
    private const string PHOTO = 'image';

    private const string BURGER = 'net-de-mino-burger-gegeten-ik-kan-maar-een-ding-zeggen-wat-een-heeeerlijk-burger-echt-een-aanradervriendelijk-personeel-ik-kom-zeker-weer-terug';

    private const string KARIN = '76-2';

    /**
     * @return list<TextChange>
     */
    public static function changes(): array
    {
        return [
            ...array_map(
                static fn (string $slug): TextChange => TextChange::whole(new PostMetaText(self::review($slug), 'role'), 'Google Recensie', 'Google-recensie'),
                [self::BURGER, self::KARIN, '78-2', 'roland-dudink', 'alex-sneeboer', 'jerry-scholten'],
            ),
            TextChange::whole(new PhotoFile(self::review(self::BURGER), self::PHOTO), '2026/05/mino-burger-speciaal.webp', '2026/05/mino-burger.webp'),
            TextChange::whole(new PhotoFile(self::review(self::KARIN), self::PHOTO), '2025/03/Mino-Menu-1.jpg', '2025/03/DSC01145-scaled.jpg'),
        ];
    }

    private static function review(string $slug): KnownPost
    {
        return new KnownPost(PostTypeQuote::$postTypeName, $slug);
    }
}
