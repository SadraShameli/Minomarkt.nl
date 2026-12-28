import { cleanWord } from '~/features/menu/catalogue/selection';

import { searchAddress, SearchParameter } from './search-address';

export function typedAddress(form: HTMLFormElement): string {
    const word = new FormData(form).get(SearchParameter.Word);
    return searchAddress({
        word: typeof word === 'string' ? cleanWord(word) : '',
    });
}
