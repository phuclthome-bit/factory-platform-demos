        // ==========================================================================
        // ẢNH ĐÍNH KÈM: NÉN FULL HD + PREVIEW + LIGHTBOX
        // ==========================================================================
        const MAX_FEEDBACK_IMAGES = 5;
        let selectedImages = []; // { blob, previewUrl }

        // Nén ảnh về tối đa 1920px cạnh dài, xuất JPEG q=0.85 để giảm dung lượng
        function compressToFullHD(file) {
            return new Promise((resolve, reject) => {
                const img = new Image();
                const objectUrl = URL.createObjectURL(file);
                img.onload = () => {
                    URL.revokeObjectURL(objectUrl);
                    const maxDim = 1920;
                    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
                    const w = Math.max(1, Math.round(img.width * scale));
                    const h = Math.max(1, Math.round(img.height * scale));
                    const canvas = document.createElement('canvas');
                    canvas.width = w; canvas.height = h;
                    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                    canvas.toBlob(
                        (blob) => blob ? resolve(blob) : reject(new Error('compress failed')),
                        'image/jpeg', 0.85
                    );
                };
                img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('not an image')); };
                img.src = objectUrl;
            });
        }

        async function handleImageSelect(event) {
            const files = Array.from(event.target.files || []);
            event.target.value = ''; // cho phép chọn lại cùng file lần sau

            for (const file of files) {
                if (selectedImages.length >= MAX_FEEDBACK_IMAGES) {
                    alert(translations[currentLang].imgMaxAlert);
                    break;
                }
                if (!file.type.startsWith('image/')) continue;
                try {
                    const blob = await compressToFullHD(file);
                    selectedImages.push({ blob, previewUrl: URL.createObjectURL(blob) });
                } catch (err) {
                    alert(translations[currentLang].imgReadError + file.name);
                }
            }
            renderImagePreviews();
        }

        function renderImagePreviews() {
            const list = document.getElementById('image-preview-list');
            const addBtnHtml = `
                <button type="button" class="btn-add-image" id="btn-add-image" onclick="document.getElementById('imageInput').click()" ${selectedImages.length >= MAX_FEEDBACK_IMAGES ? 'disabled' : ''}>
                    <i data-lucide="image-plus" style="width: 20px; height: 20px;"></i>
                    <span id="text-fb-attach-btn">${translations[currentLang].fbAttachBtn}</span>
                </button>`;

            list.innerHTML = selectedImages.map((im, i) => `
                <div class="image-preview-item" onclick="openLightbox(${i})" title="${translations[currentLang].imgZoomTitle}">
                    <img src="${im.previewUrl}" alt="attachment ${i + 1}" />
                    <button type="button" class="image-remove-btn" onclick="removeImage(event, ${i})" title="${translations[currentLang].imgRemoveTitle}">&times;</button>
                </div>`).join('') + addBtnHtml;

            lucide.createIcons();
        }

        function removeImage(event, index) {
            event.stopPropagation(); // đừng mở lightbox khi bấm nút xóa
            URL.revokeObjectURL(selectedImages[index].previewUrl);
            selectedImages.splice(index, 1);
            renderImagePreviews();
        }

        function clearSelectedImages() {
            selectedImages.forEach(im => URL.revokeObjectURL(im.previewUrl));
            selectedImages = [];
            renderImagePreviews();
        }

        function openLightbox(index) {
            document.getElementById('lightbox-img').src = selectedImages[index].previewUrl;
            document.getElementById('lightbox-modal').classList.add('show');
        }

        function closeLightbox() {
            document.getElementById('lightbox-modal').classList.remove('show');
        }

        // ==========================================================================
        // XỬ LÝ GỬI PHẢN HỒI (FEEDBACK & REPORT)
        // ==========================================================================
        function openFeedbackModal() {
            document.getElementById('feedback-modal').classList.add('show');
            trackEvent('portal_modal_open', 'feedback', 'Feedback Form');
            lucide.createIcons();
        }

        function closeFeedbackModal() {
            document.getElementById('feedback-modal').classList.remove('show');
        }

        function submitFeedbackForm() {
            const emailInput = document.getElementById('emailInput');
            const typeInput = document.getElementById('feedbackType');
            const feedbackInput = document.getElementById('feedbackInput');

            const t = translations[currentLang];
            const userEmail = emailInput.value.trim();
            // Dùng value cố định (Feedback/Report Issue/Other) để dữ liệu backend/Grafana ổn định bất kể ngôn ngữ
            const userType = typeInput.value;
            const userMessage = feedbackInput.value.trim();

            if (!userEmail) { alert(t.fbAlertNeedEmail); emailInput.focus(); return; }

            // --- KIỂM TRA ĐỊNH DẠNG EMAIL CHỐNG SPAM ---
            const emailLower = userEmail.toLowerCase();
            if (!emailLower.endsWith('@example.com') && !emailLower.endsWith('@gmail.com')) {
                alert(t.fbAlertEmailDomain);
                emailInput.focus();
                return;
            }

            if (!userMessage) { alert(t.fbAlertNeedMessage); feedbackInput.focus(); return; }

            // Đổi giao diện nút thành Loading
            const btnSubmit = document.getElementById('btn-submit-fb');
            const originHtml = btnSubmit.innerHTML;
            btnSubmit.innerHTML = `<i data-lucide="loader-2" class="animate-spin" style="width: 16px; height: 16px;"></i> ${t.fbSending}`;
            btnSubmit.disabled = true;
            lucide.createIcons();

            // Gửi qua backend relay: server tự lưu SheetDB + gửi Telegram (kèm ảnh),
            // token nằm trong .env của api_backend, không lộ ra trình duyệt
            const formData = new FormData();
            formData.append('email', userEmail);
            formData.append('type', userType);
            formData.append('message', userMessage);
            selectedImages.forEach((im, i) => formData.append('images', im.blob, `photo_${i + 1}.jpg`));

            fetch('/api/portal-feedback', {
                method: 'POST',
                body: formData
            }).then((res) => {
                if (!res.ok) throw new Error('relay failed');
                trackEvent('portal_feedback_submit', 'feedback', userType);

                // --- TỰ ĐỘNG MỞ TRÌNH GỬI EMAIL ---
                // Hệ thống tự mở ứng dụng Mail của máy tính/điện thoại, soạn sẵn chủ đề và nội dung để người dùng ấn Gửi Đi.
                const subject = encodeURIComponent(`${t.mailSubjectPrefix}${userType}`);
                const body = encodeURIComponent(`${t.fbType}: ${userType}\n${t.fbEmail}: ${userEmail}\n${t.fbDesc}:\n${userMessage}`);
                /* demo: no mail client is opened */

                // Thành công
                setTimeout(() => {
                    alert(t.fbSuccess);
                    emailInput.value = ''; feedbackInput.value = '';
                    clearSelectedImages();
                    closeFeedbackModal();
                    btnSubmit.innerHTML = originHtml;
                    btnSubmit.disabled = false;
                    lucide.createIcons();
                }, 500);
            }).catch(() => {
                alert(t.fbNetworkError);
                btnSubmit.innerHTML = originHtml; btnSubmit.disabled = false; lucide.createIcons();
            });
        }

