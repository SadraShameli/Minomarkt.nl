import type { privacy as source } from '@minomarkt/emails/texts/nl/privacy';
import type { Translated } from '@minomarkt/shared/translated';

export const privacy: Translated<typeof source> = {
    confirm: {
        button: 'Talebi onayla',
        copyText:
            'Verilerinin bir kopyasını istedin. Bunun sen olduğunu onayla.',
        eraseKept:
            'Siparişlerinin tutarlarını ve yemeklerini vergi için 7 yıl saklamamız gerekiyor. Adını ve iletişim bilgilerini oradan sileriz.',
        eraseText:
            'Verilerinin silinmesini istedin. Bunun sen olduğunu onayla.',
        subject: 'Talebini onayla',
        title: 'Bunun sen olduğunu onayla',
    },
    erased: {
        kept: 'Vergi dairesi istediği için yalnızca siparişlerinin tutarlarını ve yemeklerini saklıyoruz. Adın ve iletişim bilgilerin artık orada yer almıyor.',
        text: 'Verilerin silindi.',
        title: 'Verilerin silindi',
    },
    ready: {
        button: 'Verileri indir',
        notAsked: 'Bunu sen istemedin mi? O zaman bize ulaş.',
        text: 'Verilerinin kopyası hazır. Dosyayı {period} boyunca indirebilirsin.',
        title: 'Verilerin hazır',
    },
};
