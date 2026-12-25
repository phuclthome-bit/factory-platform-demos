        // ==========================================================================
        // Chuỗi giao diện cho: (1) thuyền trưởng AI (chatbot), (2) đăng nhập Microsoft 365 + chỉnh thanh thông báo.
        // Nạp SAU i18n-translations.js và i18n-tr.js. Thiếu khóa ở ngôn ngữ nào thì rơi về en.
        // (Bản Thổ Nhĩ Kỳ cần được người bản ngữ xem lại.)
        // ==========================================================================
        Object.assign(translations.vi, {
            chatTitle: "Thuyền trưởng Acme Marine", chatSub: "Trợ lý AI của Portal",
            chatHello: "Xin chào! Tôi là thuyền trưởng của Acme Portal ⚓ Bạn muốn làm gì hôm nay? Tôi sẽ gợi ý cổng phù hợp.",
            chatSuggestions: ["Giới thiệu trang này", "Tra cứu bản vẽ", "Xin nghỉ phép / giấy ra cổng", "Xem SOP & đào tạo"],
            chatPlaceholder: "Hỏi thuyền trưởng...", chatSend: "Gửi", chatClose: "Đóng", chatBubble: "Hỏi tôi nhé!",
            chatThinking: "Đang suy nghĩ", chatGo: "Vào cổng", chatShow: "Xem thẻ",
            chatOffline: "Thuyền trưởng đang nghỉ ngơi. Gợi ý tạm thời:", chatNoMatch: "Bạn thử chọn một thẻ bên dưới nhé.",
            msLogin: "Đăng nhập Microsoft 365 (quản trị)", msLogout: "Đăng xuất", msDenied: "Tài khoản này chưa có quyền chỉnh thông báo.",
            msFailed: "Đăng nhập không thành công", annEdit: "Chỉnh sửa thông báo", annTitle: "Chỉnh sửa thanh thông báo",
            annHint: "Thay đổi hiện ngay trên trang. Bật/tắt từng thông báo; nhiều thông báo đang bật sẽ chạy luân phiên.",
            annAdd: "Thêm thông báo", annSave: "Lưu", annDelete: "Xóa", annActive: "Đang hiện", annType: "Loại",
            annInfo: "Thông tin", annWarning: "Cảnh báo", annSuccess: "Tin vui", annUp: "Lên", annDown: "Xuống",
            annLangVi: "Tiếng Việt", annLangEn: "English", annLangTr: "Türkçe", annEmpty: "Chưa có thông báo nào.",
            annTranslate: "Dịch tự động", annTranslating: "Đang dịch...", annTransDone: "Đã dịch tự động — kiểm tra lại rồi Lưu", annTransError: "Không dịch được, bạn có thể nhập tay.", annSaved: "Đã lưu", annDeleted: "Đã xóa", annConfirmDelete: "Xóa thông báo này?", annNeedText: "Nhập nội dung ít nhất một ngôn ngữ.",
            annExpired: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.", annError: "Có lỗi, thử lại sau."
        });
        Object.assign(translations.en, {
            chatTitle: "Acme Marine Captain", chatSub: "The Portal's AI guide",
            chatHello: "Ahoy! I'm the captain of the Acme Portal ⚓ What would you like to do today? I'll point you to the right portal.",
            chatSuggestions: ["Introduce this page", "Find a drawing", "Leave / gate pass request", "SOPs & training"],
            chatPlaceholder: "Ask the captain...", chatSend: "Send", chatClose: "Close", chatBubble: "Ask me!",
            chatThinking: "Thinking", chatGo: "Open portal", chatShow: "Show card",
            chatOffline: "The captain is resting. Quick suggestions:", chatNoMatch: "Try picking one of the cards below.",
            msLogin: "Sign in with Microsoft 365 (admin)", msLogout: "Sign out", msDenied: "This account is not allowed to edit announcements.",
            msFailed: "Sign-in failed", annEdit: "Edit announcements", annTitle: "Edit announcement bar",
            annHint: "Changes appear on the page immediately. Switch items on/off; several active items rotate.",
            annAdd: "Add announcement", annSave: "Save", annDelete: "Delete", annActive: "Visible", annType: "Type",
            annInfo: "Info", annWarning: "Warning", annSuccess: "Good news", annUp: "Up", annDown: "Down",
            annLangVi: "Tiếng Việt", annLangEn: "English", annLangTr: "Türkçe", annEmpty: "No announcements yet.",
            annTranslate: "Auto-translate", annTranslating: "Translating...", annTransDone: "Auto-translated — review, then Save", annTransError: "Could not translate; you can type it manually.", annSaved: "Saved", annDeleted: "Deleted", annConfirmDelete: "Delete this announcement?", annNeedText: "Enter text in at least one language.",
            annExpired: "Session expired, please sign in again.", annError: "Something went wrong, please try again."
        });
        Object.assign(translations.tr, {
            chatTitle: "Acme Marine Kaptanı", chatSub: "Portal'ın yapay zekâ rehberi",
            chatHello: "Merhaba! Ben Acme Portal'ın kaptanıyım ⚓ Bugün ne yapmak istersiniz? Size doğru portalı göstereyim.",
            chatSuggestions: ["Bu sayfayı tanıt", "Teknik çizim bul", "İzin / kapı çıkış talebi", "SOP ve eğitim"],
            chatPlaceholder: "Kaptana sorun...", chatSend: "Gönder", chatClose: "Kapat", chatBubble: "Bana sorun!",
            chatThinking: "Düşünüyor", chatGo: "Portala git", chatShow: "Kartı göster",
            chatOffline: "Kaptan şu an dinleniyor. Hızlı öneriler:", chatNoMatch: "Aşağıdaki kartlardan birini seçmeyi deneyin.",
            msLogin: "Microsoft 365 ile giriş (yönetici)", msLogout: "Çıkış yap", msDenied: "Bu hesabın duyuruları düzenleme yetkisi yok.",
            msFailed: "Giriş başarısız", annEdit: "Duyuruları düzenle", annTitle: "Duyuru çubuğunu düzenle",
            annHint: "Değişiklikler sayfada hemen görünür. Duyuruları açıp kapatabilirsiniz; birden fazla aktif duyuru sırayla döner.",
            annAdd: "Duyuru ekle", annSave: "Kaydet", annDelete: "Sil", annActive: "Görünür", annType: "Tür",
            annInfo: "Bilgi", annWarning: "Uyarı", annSuccess: "İyi haber", annUp: "Yukarı", annDown: "Aşağı",
            annLangVi: "Tiếng Việt", annLangEn: "English", annLangTr: "Türkçe", annEmpty: "Henüz duyuru yok.",
            annTranslate: "Otomatik çevir", annTranslating: "Çevriliyor...", annTransDone: "Otomatik çevrildi — kontrol edip Kaydedin", annTransError: "Çevrilemedi; elle yazabilirsiniz.", annSaved: "Kaydedildi", annDeleted: "Silindi", annConfirmDelete: "Bu duyuru silinsin mi?", annNeedText: "En az bir dilde metin girin.",
            annExpired: "Oturum süresi doldu, lütfen tekrar giriş yapın.", annError: "Bir hata oluştu, lütfen tekrar deneyin."
        });
