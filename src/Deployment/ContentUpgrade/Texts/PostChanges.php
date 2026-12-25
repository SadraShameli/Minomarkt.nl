<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

final readonly class PostChanges
{
    private const string SEARCH_TITLE = '_wds_title';

    private const string SEARCH_DESCRIPTION = '_wds_metadesc';

    public function __construct(private KnownPost $post)
    {
    }

    public function content(string $old, string $new): TextChange
    {
        return TextChange::part($this->text(), $old, $new);
    }

    public function inSection(string $section, string $old, string $new): TextChange
    {
        return TextChange::inSection($this->text(), $section, $old, $new);
    }

    public function blockField(string $old, string $new): TextChange
    {
        return TextChange::blockField($this->text(), $old, $new);
    }

    public function searchTitle(string $old, string $new): TextChange
    {
        return TextChange::part(new PostMetaText($this->post, self::SEARCH_TITLE), $old, $new);
    }

    public function searchDescription(string $old, string $new): TextChange
    {
        return TextChange::part(new PostMetaText($this->post, self::SEARCH_DESCRIPTION), $old, $new);
    }

    private function text(): PostText
    {
        return new PostText($this->post, PostField::Content);
    }
}
