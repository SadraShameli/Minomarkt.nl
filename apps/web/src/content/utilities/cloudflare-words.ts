import type { Locale } from '@minomarkt/shared/values/locale';

interface CloudflareWords {
    readonly beforeTurnstile: string;
    readonly beforePolicy: string;
    readonly policy: string;
    readonly end: string;
}

export const CLOUDFLARE_WORDS: Readonly<Record<Locale, CloudflareWords>> = {
    nl: {
        beforeTurnstile:
            ' (bescherming en snelheid): al het verkeer van en naar onze site loopt via Cloudflare. De database, de bestellingen en de reservekopieën van de shop blijven waar ze staan; Cloudflare geeft alleen het verkeer door. Cloudflare krijgt daarbij je IP-adres, gegevens van je browser, de pagina’s die je opvraagt en wat je verstuurt, ook wat je in formulieren invult. Dat is nodig om de site te beschermen tegen aanvallen en misbruik en om haar sneller te maken. Op formulieren controleert ',
        beforePolicy:
            ' of je geen robot bent. Daarvoor bekijkt het onder meer je IP-adres, je browser en technische kenmerken van je verbinding; Cloudflare gebruikt die ook om deze controle te verbeteren. Cloudflare is gevestigd in de Verenigde Staten en heeft servers over de hele wereld. Voor gegevens buiten de Europese Economische Ruimte werkt Cloudflare met het EU-VS-kader voor gegevensbescherming (Data Privacy Framework) en de standaardcontracten van de Europese Commissie. Lees de ',
        policy: 'privacyverklaring van Cloudflare',
        end: ' (in het Engels).',
    },
    en: {
        beforeTurnstile:
            ' (protection and speed): all traffic to and from our site passes through Cloudflare. The shop’s database, orders and backups stay where they are; Cloudflare only passes the traffic on. Cloudflare receives your IP address, information about your browser, the pages you request and what you send, including what you enter in forms. This is needed to protect the site against attacks and misuse and to make it faster. On forms, ',
        beforePolicy:
            ' checks that you are not a robot. It looks at your IP address, your browser and technical features of your connection, among other things; Cloudflare also uses these to improve this check. Cloudflare is based in the United States and has servers all over the world. For data outside the European Economic Area it relies on the EU-U.S. Data Privacy Framework and the European Commission’s Standard Contractual Clauses. Read ',
        policy: 'Cloudflare’s privacy policy',
        end: '.',
    },
    de: {
        beforeTurnstile:
            ' (Schutz und Geschwindigkeit): Der gesamte Datenverkehr unserer Seite läuft über Cloudflare. Die Datenbank, die Bestellungen und die Sicherungskopien des Shops bleiben, wo sie sind; Cloudflare leitet nur den Datenverkehr weiter. Cloudflare erhält dabei deine IP-Adresse, Angaben zu deinem Browser, die aufgerufenen Seiten und das, was du sendest, auch deine Eingaben in Formularen. Das ist nötig, um die Seite vor Angriffen und Missbrauch zu schützen und schneller zu machen. Bei Formularen prüft ',
        beforePolicy:
            ', dass du kein Roboter bist. Dafür betrachtet es unter anderem deine IP-Adresse, deinen Browser und technische Merkmale deiner Verbindung; Cloudflare nutzt diese auch, um die Prüfung zu verbessern. Cloudflare hat seinen Sitz in den USA und Server auf der ganzen Welt. Für Daten außerhalb des Europäischen Wirtschaftsraums stützt es sich auf den Datenschutzrahmen EU-USA (Data Privacy Framework) und die Standardvertragsklauseln der Europäischen Kommission. Lies die ',
        policy: 'Datenschutzerklärung von Cloudflare',
        end: ' (auf Englisch).',
    },
    tr: {
        beforeTurnstile:
            ' (koruma ve hız): Sitemize gelen ve sitemizden giden tüm trafik Cloudflare üzerinden geçer. Mağazanın veritabanı, siparişleri ve yedekleri oldukları yerde kalır; Cloudflare yalnızca trafiği iletir. Cloudflare bu sırada IP adresinizi, tarayıcı bilgilerinizi, istediğiniz sayfaları ve formlara yazdıklarınız dahil gönderdiklerinizi alır. Bu, siteyi saldırılara ve kötüye kullanıma karşı korumak ve hızlandırmak için gereklidir. Formlarda ',
        beforePolicy:
            ' robot olmadığınızı kontrol eder. Bunun için diğer şeylerin yanı sıra IP adresinize, tarayıcınıza ve bağlantınızın teknik özelliklerine bakar; Cloudflare bunları bu kontrolü geliştirmek için de kullanır. Cloudflare’in merkezi Amerika Birleşik Devletleri’ndedir ve dünyanın her yerinde sunucuları vardır. Avrupa Ekonomik Alanı dışındaki veriler için AB-ABD Veri Gizliliği Çerçevesi’ne ve Avrupa Komisyonu’nun standart sözleşme maddelerine dayanır. Okuyun: ',
        policy: 'Cloudflare gizlilik politikası',
        end: ' (İngilizce).',
    },
    pl: {
        beforeTurnstile:
            ' (ochrona i szybkość): cały ruch z naszej strony i na nią przechodzi przez Cloudflare. Baza danych, zamówienia i kopie zapasowe sklepu pozostają tam, gdzie są; Cloudflare tylko przekazuje ruch. Cloudflare otrzymuje przy tym Twój adres IP, informacje o przeglądarce, strony, które otwierasz, oraz to, co wysyłasz, także treść formularzy. Jest to potrzebne, aby chronić stronę przed atakami i nadużyciami oraz ją przyspieszyć. W formularzach ',
        beforePolicy:
            ' sprawdza, czy nie jesteś robotem. W tym celu analizuje między innymi Twój adres IP, przeglądarkę i techniczne cechy połączenia; Cloudflare używa ich także do ulepszania tej kontroli. Cloudflare ma siedzibę w Stanach Zjednoczonych i serwery na całym świecie. W przypadku danych poza Europejskim Obszarem Gospodarczym opiera się na ramach ochrony danych UE-USA (Data Privacy Framework) i standardowych klauzulach umownych Komisji Europejskiej. Przeczytaj ',
        policy: 'politykę prywatności Cloudflare',
        end: ' (po angielsku).',
    },
    uk: {
        beforeTurnstile:
            ' (захист і швидкість): увесь трафік нашого сайту проходить через Cloudflare. База даних, замовлення та резервні копії магазину залишаються там, де вони є; Cloudflare лише передає трафік. При цьому Cloudflare отримує вашу IP-адресу, відомості про браузер, сторінки, які ви відкриваєте, і те, що ви надсилаєте, зокрема введене у формах. Це потрібно, щоб захистити сайт від атак і зловживань та зробити його швидшим. У формах ',
        beforePolicy:
            ' перевіряє, що ви не робот. Для цього він аналізує, зокрема, вашу IP-адресу, браузер і технічні ознаки з’єднання; Cloudflare використовує їх також для поліпшення цієї перевірки. Cloudflare розташована у США і має сервери по всьому світу. Для даних за межами Європейської економічної зони вона спирається на Рамкову програму захисту даних ЄС–США (Data Privacy Framework) і стандартні договірні положення Європейської комісії. Прочитайте ',
        policy: 'політику конфіденційності Cloudflare',
        end: ' (англійською).',
    },
    ar: {
        beforeTurnstile:
            ' (الحماية والسرعة): تمر كل حركة البيانات من موقعنا وإليه عبر Cloudflare. تبقى قاعدة بيانات المتجر وطلباته ونسخه الاحتياطية في مكانها، وCloudflare تمرر حركة البيانات فقط. وبذلك تحصل Cloudflare على عنوان IP الخاص بك، ومعلومات عن متصفحك، والصفحات التي تطلبها، وما ترسله، بما في ذلك ما تكتبه في النماذج. هذا ضروري لحماية الموقع من الهجمات وسوء الاستخدام ولجعله أسرع. في النماذج يتحقق ',
        beforePolicy:
            ' من أنك لست روبوتًا، وينظر لذلك في أمور منها عنوان IP ومتصفحك والخصائص التقنية لاتصالك، وتستخدمها Cloudflare أيضًا لتحسين هذا التحقق. يقع مقر Cloudflare في الولايات المتحدة ولديها خوادم في أنحاء العالم. وبالنسبة للبيانات خارج المنطقة الاقتصادية الأوروبية تعتمد على إطار خصوصية البيانات بين الاتحاد الأوروبي والولايات المتحدة (Data Privacy Framework) وعلى البنود التعاقدية القياسية للمفوضية الأوروبية. اقرأ ',
        policy: 'سياسة الخصوصية لدى Cloudflare',
        end: ' (بالإنجليزية).',
    },
    fa: {
        beforeTurnstile:
            ' (حفاظت و سرعت): همهٔ ترافیک سایت ما از Cloudflare می‌گذرد. پایگاه داده، سفارش‌ها و نسخه‌های پشتیبان فروشگاه همان‌جا که هستند می‌مانند؛ Cloudflare فقط ترافیک را عبور می‌دهد. در این مسیر Cloudflare نشانی IP شما، اطلاعات مرورگر، صفحه‌هایی که درخواست می‌کنید و آنچه می‌فرستید، از جمله آنچه در فرم‌ها می‌نویسید، را دریافت می‌کند. این کار برای محافظت از سایت در برابر حمله و سوءاستفاده و سریع‌تر کردن آن لازم است. در فرم‌ها ',
        beforePolicy:
            ' بررسی می‌کند که ربات نباشید. برای این کار از جمله نشانی IP، مرورگر و ویژگی‌های فنی اتصال شما را بررسی می‌کند و Cloudflare از آن‌ها برای بهتر کردن همین بررسی هم استفاده می‌کند. Cloudflare در ایالات متحده مستقر است و در سراسر جهان سرور دارد. برای داده‌های بیرون از منطقهٔ اقتصادی اروپا بر چارچوب حریم داده‌ای اتحادیهٔ اروپا و آمریکا (Data Privacy Framework) و بندهای قراردادی استاندارد کمیسیون اروپا تکیه می‌کند. بخوانید: ',
        policy: 'سیاست حریم خصوصی Cloudflare',
        end: ' (به انگلیسی).',
    },
};
