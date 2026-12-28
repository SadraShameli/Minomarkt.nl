import type { requests as source } from '@minomarkt/emails/texts/nl/requests';
import type { Translated } from '@minomarkt/shared/translated';

export const requests: Translated<typeof source> = {
    newsletter: {
        button: 'نعم، أريد الاشتراك',
        subject: 'أكّد اشتراكك في نشرتنا البريدية',
        text: 'يسعدنا أنك تريد نشرتنا البريدية! اضغط على الزر لتأكيد اشتراكك.',
        title: 'بقيت ضغطة واحدة',
    },
    received: {
        closing: 'مع أطيب التحيات،',
        preview: 'شكرًا على رسالتك إلى {shop}.',
        subject: 'وصلتنا رسالتك',
        text: 'شكرًا على رسالتك إلى {shop}. لقد وصلتنا وسنتواصل معك في أقرب وقت.',
    },
};
