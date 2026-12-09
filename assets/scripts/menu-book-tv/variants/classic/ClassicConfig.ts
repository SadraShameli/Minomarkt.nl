import type { ImageData } from '~/scripts/menu-book-tv/types';

import { LayoutConfig } from '~/scripts/menu-book-tv/variants/LayoutConfig';

import { ClassicFlag, ClassicImage } from './ClassicField';

export class ClassicConfig extends LayoutConfig<
    never,
    never,
    ClassicFlag,
    ClassicImage
> {
    protected readonly boxedFields = [];

    protected readonly categoryFields = [];

    get showImages(): boolean {
        return this.flag(ClassicFlag.ShowImages);
    }

    get showAllergens(): boolean {
        return this.flag(ClassicFlag.ShowAllergens);
    }

    get uppercaseNames(): boolean {
        return this.flag(ClassicFlag.UppercaseNames);
    }

    get backgroundImage(): ImageData | null {
        return this.image(ClassicImage.Background);
    }
}
