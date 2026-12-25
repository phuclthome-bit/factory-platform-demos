        // ==========================================================================
        // TÜRKÇE (tr) — Site B için. i18n-translations.js'ten SONRA yüklenir.
        // Anahtarlar `en` bloğuyla birebir aynıdır; eksik anahtar olursa en'e düşer (bkz. tr-fallback aşağıda).
        // Not: Türkçe metinler yerel bir çalışan tarafından gözden geçirilmelidir.
        // ==========================================================================
        translations.tr = {
            subtitle: "Yapay Zekâ Destekli Denizcilik Deneyimi",
            titleLine1: "Gerçek Denizciler İçin Doğdu.",
            titleLine2: "Yapay Zekâ ile Çalışır.",
            desc: "Her Acme Marine deneyiminde insanları, bilgiyi ve operasyonları birbirine bağlayan akıllı bir platform.",
            choosePortal: "Portalınızı Seçin",
            enterPortal: "Portala Gir",
            quote1: "Denizciler tarafından tasarlandı.",
            quote2: "Hassasiyetle üretildi.",
            quote3: "Zekâ ile güçlendirildi.",
            author: "Yazar: Demo Admin",
            department: "Teknik Departman",
            about: "Acme Marine Hakkında",
            modalTitle: "Giriş Gerekli",
            modalDesc: "Müşteri Hizmetleri Portalı güvenli veriler içerir. Devam etmek için lütfen Acme Marine hesabınızla giriş yapın.",
            modalCancel: "İptal",
            modalLogin: "Şimdi Giriş Yap",
            toastCopy: "E-posta panoya kopyalandı!",

            globeHint: "Konumu Gör",
            compassHint: "Bayi Bul",
            dealerTitle: "Bayi Bul",
            locBtn_vn: "Tesis A",
            locBtn_tr: "Tesis B",
            mapTitle_vn: "Acme Marine · Site A",
            mapDesc_vn: "Ana üretim tesisi",
            mapPopup_vn: "<b style='color: #22d3ee;'>Acme Marine Site A</b><br>Üretim tesisi",
            mapTitle_tr: "Acme Marine · Site B",
            mapDesc_tr: "İkinci tesis",
            mapPopup_tr: "<b style='color: #22d3ee;'>Acme Marine Site B</b><br>İkinci tesis",

            btnFeedback: "Geri Bildirim Gönder",
            fbTitle: "Talep ve Geri Bildirim Gönder",
            fbType: "Talep Türü",
            fbEmail: "E-posta Adresiniz",
            fbDesc: "Ayrıntılar",
            fbBtnSubmit: "Şimdi Gönder",
            fbAttach: "Ekli Görseller (en fazla 5)",
            fbAttachBtn: "Görsel Ekle",
            fbAttachHint: "Görseller yüklenmeden önce otomatik olarak Full HD (1920px) boyutuna sıkıştırılır. Büyütmek için küçük resme tıklayın.",
            fbPlaceholderEmail: "örn. ad@example.com",
            fbPlaceholderDesc: "Sorununuzu ayrıntılı olarak açıklayın...",
            fbOptFeedback: "Geri Bildirim (Öneri)",
            fbOptIssue: "Sorun Bildir",
            fbOptOther: "Diğer",
            fbAlertNeedEmail: "Lütfen e-posta adresinizi girin!",
            fbAlertEmailDomain: "Spam'i önlemek için lütfen @example.com veya @gmail.com uzantılı bir e-posta adresi kullanın.",
            fbAlertNeedMessage: "Lütfen ayrıntıları girin!",
            fbSending: "Gönderiliyor...",
            fbSuccess: "Geri bildirim başarıyla gönderildi! Teşekkürler.",
            fbNetworkError: "Ağ hatası. Şu anda gönderilemiyor!",
            imgMaxAlert: "En fazla 5 görsel eklenebilir!",
            imgReadError: "Görsel okunamadı: ",
            imgZoomTitle: "Büyütmek için tıklayın",
            imgRemoveTitle: "Görseli kaldır",
            mailSubjectPrefix: "[Acme Portal] Geri Bildirim/Talep: ",
            qrLabel: "Açmak için tarayın",
            visitsLabel: "ziyaret\nson 7 gün",

            legacyTitle: "Acme Marine Mirası: İnovasyon Tarihi",
            legacySince: "1988'den beri",
            legacyTimeline: "Zaman Çizelgesi",
            legacyWebsite: "Resmi web sitesini ziyaret et",

            portals: [
                { id: 2, title: "Yapay Zekâ Bilgi Asistanı\n(SOP / WI / TDS / Eğitim Sistemi)", desc: "Belgelere, prosedürlere, teknik verilere ve eğitim sistemine anında erişim." },
                { id: 6, title: "Üretim Merkezi", desc: "Üretim süreçleri, takip, malzemeler ve çıktı ölçümleri." },
                { id: 7, title: "Değişiklik Talebi Yöneticisi\n(CID Sistemi)", desc: "Mühendislik değişiklik taleplerini 5 aşamalı iş akışıyla, KPI analitiği ve etkileşimli denetim raporlarıyla takip edin." },
                { id: 8, title: "İK Merkezi\n(Kapı Çıkış İzni ve İzin)", desc: "Personel kapı çıkış izni ve izin taleplerini Zalo üzerinden online yapın; hızlı onay ve İK için otomatik günlük raporlar (demo)." },
                { id: 9, title: "Tasarım Merkezi\n(Çizimler ve Talepler)", desc: "1.000'den fazla tasarım çizimini parça, model ve revizyona göre arayın; Zalo'dan açılan çizim taleplerini Kanban panosunda izleyin (giriş gerekir)." },
            ],
            footer: [
                { id: "community", icon: "globe", text: "Küresel\nTopluluk" },
                { id: "secure", icon: "lock", text: "Güvenli\nPlatform" },
                { id: "lang", icon: "languages", text: "Çoklu Dil\nDesteği" },
                { id: "ai", icon: "network", text: "Yapay Zekâ Destekli\nOperasyonlar" },
            ]
        };

        // Kart bağlantıları/görselleri dilden bağımsızdır: en bloğundan kopyalanır (tek yerde yönetilir).
        translations.tr.portals = translations.tr.portals.map(p => {
            const base = translations.en.portals.find(x => x.id === p.id) || {};
            return Object.assign({}, base, p);
        });

        // Eksik anahtar olursa İngilizceye düş (sayfa asla "undefined" göstermesin).
        Object.keys(translations.en).forEach(k => { if (translations.tr[k] === undefined) translations.tr[k] = translations.en[k]; });

        // --------------------------------------------------------------------------
        // Acme Marine Mirası zaman çizelgesi (legacy-modal.js) — yıla göre Türkçe metinler
        // --------------------------------------------------------------------------
        const legacyTr = {
            "1988": { title: "İlk Atölye", desc: "Sakin bir haliç kenarında üç kişilik bir baraka: kurucular ilk küçük plaj katamaranlarını elleriyle yapıp yerel denizcilere satar." },
            "1994": { title: "Acme Marine Kuruldu", desc: "Şirket resmen kurulur ve 24 fitlik model suya iner; aileler için bölgesel bir favori olur." },
            "1999": { title: "Açık Plan Kabin", desc: "Katlanır kapılı geniş salon, kokpit ile kabin arasındaki sınırı kaldırır ve markanın imzası olur." },
            "2003": { title: "İlk Sektör Ödülü", desc: "Orta boy bir cruiser, tasarım ve imalat kalitesiyle ilk ulusal ödülünü kazanır." },
            "2008": { title: "Güçlerin Birleşmesi", desc: "İki küçük tersane tek çatı altında birleşir; denizcilik tecrübesi kompozit mühendisliğiyle buluşur." },
            "2011": { title: "İkinci Tesis", desc: "Üretim, kendi laminasyon salonu ve boya atölyesi olan daha büyük bir tesise taşınır." },
            "2014": { title: "Daha Hafif, Daha Rijit, Daha Hızlı", desc: "Vakum infüzyon, rijitliği kaybetmeden ağırlığı beşte bir azaltır; seriye daha hafif bir kardeş model eklenir." },
            "2017": { title: "Amiral Gemisi 52", desc: "52 fitlik amiral gemisi duyurulur; ilk gövde kalıptan çıkmadan aylar önce siparişler açılır." },
            "2020": { title: "Dijitalleşme", desc: "Çizimler, iş talimatları ve değişiklik talepleri klasörlerden ve tablolardan, birbirine bağlı tek bir iç araç setine taşınır." },
            "2023": { title: "İkinci Üretim Hattı", desc: "İkinci hat kapasiteyi ikiye katlar; aynı kontroller artık iki hatta da aynı şekilde kaydedilir." },
            "2025": { title: "Atölye İçin Tek Platform", desc: "Mobil uygulama, sohbet asistanı ve canlı panolar tesis verisini her sorumlunun cebine koyar." },
            "2026": { title: "Sıradaki Gövde", desc: "Yeni nesil tasarımlar geliştirmeye girer; 3B çizilir ve ilk günden aynı platformda gözden geçirilir." },
        };

        // Zaman çizelgesi metni: dil → (varsa) Türkçe → İngilizce → Vietnamca
        function legacyText(m, field) {
            if (currentLang === 'tr') {
                const t = legacyTr[m.year];
                if (t && t[field]) return t[field];
            }
            return m[field][currentLang] || m[field].en || m[field].vi;
        }
