import type { review as source } from '@minomarkt/emails/texts/nl/review';
import type { Translated } from '@minomarkt/shared/translated';

export const review: Translated<typeof source> = {
    dish: 'قيّم {dish}',
    google: 'هل تود مشاركة تجربتك على Google أيضًا؟ هذا يساعد الآخرين في العثور علينا.',
    googleButton: 'اكتب تقييمًا على Google',
    question: 'هل تخبرنا برأيك في الطعام؟',
    stop: 'وصلتك هذه الرسالة لأنك استلمت طلبًا من عندنا. لا ترغب في طلبات التقييم؟ <link>إلغاء الاشتراك</link>',
    subject: 'كيف كان طعم طلبك {number}؟',
    text: 'شكرًا لأنك طلبت من عندنا. يهمنا أن نعرف هل أعجبك الطعم.',
};
