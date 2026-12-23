<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\PostTypes;

use App\Core\Content\PostStatus;
use App\ThirdParty\ACF\Base\BasePostType;

final class PostTypePickupClosure extends BasePostType
{
    public const FIELD_DATE = 'field_mino_pickup_closure_date';

    public const FIELD_REASON = 'field_mino_pickup_closure_reason';

    public const FIELD_CLOSED_BY = 'field_mino_pickup_closure_closed_by';

    public const FIELD_CLOSED_BY_KEY = 'field_mino_pickup_closure_closed_by_key';

    public const FIELD_CLOSED_AT = 'field_mino_pickup_closure_closed_at';

    public const POST_STATUS = PostStatus::Private->value;

    private const READ_CAPABILITY = 'manage_woocommerce';

    public static string $postTypeName = 'mino_pickup_closure';

    public static string $pluralName = 'Afhaalsluitingen';

    public static string $singularName = 'Afhaalsluiting';

    public static string $slug = 'mino-pickup-closure';

    public static string $menuIcon = 'dashicons-calendar-alt';

    public static bool $showInRest = false;

    public static bool $excludeFromSearch = true;

    public static bool $showInNavMenus = false;

    /** @var array<string, string> */
    public static array $capabilities = [
        'create_posts' => 'do_not_allow',
        'delete_others_posts' => 'do_not_allow',
        'delete_posts' => 'do_not_allow',
        'delete_private_posts' => 'do_not_allow',
        'delete_published_posts' => 'do_not_allow',
        'edit_others_posts' => self::READ_CAPABILITY,
        'edit_posts' => self::READ_CAPABILITY,
        'edit_private_posts' => 'do_not_allow',
        'edit_published_posts' => 'do_not_allow',
        'publish_posts' => 'do_not_allow',
        'read' => self::READ_CAPABILITY,
        'read_private_posts' => self::READ_CAPABILITY,
    ];

    public function __construct()
    {
        parent::__construct();

        add_filter('map_meta_cap', self::lockEntry(...), 10, 4);
    }

    protected function addFieldsContent(): void
    {
    }

    protected function addFields(): void
    {
        $this->fields
            ->addDatePicker('date', [
                'label' => 'Datum',
                'display_format' => 'd-m-Y',
                'return_format' => 'Y-m-d',
            ])
            ->setCustomKey(self::FIELD_DATE)
            ->addText('reason', ['label' => 'Reden'])
            ->setCustomKey(self::FIELD_REASON)
            ->addText('closed_by', ['label' => 'Gesloten door'])
            ->setCustomKey(self::FIELD_CLOSED_BY)
            ->addText('closed_by_key', ['label' => 'Actor-ID'])
            ->setCustomKey(self::FIELD_CLOSED_BY_KEY)
            ->addDateTimePicker('closed_at', [
                'label' => 'Gesloten op',
                'return_format' => 'Y-m-d H:i:s',
            ])
            ->setCustomKey(self::FIELD_CLOSED_AT)
        ;
    }

    protected function addFieldsRelations(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }

    /**
     * @param array<int, string> $caps
     * @param array<int, mixed>  $args
     * @return array<int, string>
     */
    private static function lockEntry(array $caps, string $cap, int $userId, array $args): array
    {
        if (!in_array($cap, ['edit_post', 'delete_post'], true) || !isset($args[0]) || get_post_type($args[0]) !== self::$postTypeName) {
            return $caps;
        }

        return ['do_not_allow'];
    }
}
