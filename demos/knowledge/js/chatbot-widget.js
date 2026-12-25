/**
 * js/chatbot-widget.js
 * Floating support chatbot widget: rule-based query routing over existing app data (no external API).
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // =========================================================================
        // WIDGET CHATBOT HỖ TRỢ NGƯỜI DÙNG (RULE-BASED, DÙNG NGAY DỮ LIỆU CÓ SẴN
        // CỦA HỆ THỐNG: pdfFiles / tdsMsdsFiles / allResources — KHÔNG GỌI API NGOÀI)
        // =========================================================================
        function toggleChatbotWidget(forceOpen) {
            const panel = document.getElementById('chatbotPanel');
            if (!panel) return;
            const isHidden = panel.classList.contains('hidden');
            const shouldOpen = (forceOpen === true) ? true : (forceOpen === false ? false : isHidden);
            if (shouldOpen) {
                panel.classList.remove('hidden');
                panel.classList.add('flex');
                dismissChatbotGreeting();
                const dot = document.getElementById('chatbotUnreadDot');
                if (dot) dot.classList.add('hidden');
                if (!window._chatbotInitialized) initChatbotWidget();
                if (typeof trackAcmeAction === 'function') trackAcmeAction('OPEN_CHATBOT', 'Mở Trợ Lý Hỗ Trợ');
                setTimeout(() => { const inputEl = document.getElementById('chatbotInput'); if (inputEl) inputEl.focus(); }, 150);
            } else {
                panel.classList.add('hidden');
                panel.classList.remove('flex');
            }
        }

        function dismissChatbotGreeting() {
            const bubble = document.getElementById('chatbotGreetingBubble');
            if (bubble) bubble.classList.add('hidden');
            try { sessionStorage.setItem('chatbotGreetingShown', 'true'); } catch (e) { }
        }

        function scheduleChatbotGreeting() {
            try {
                if (sessionStorage.getItem('chatbotGreetingShown') === 'true') return;
            } catch (e) { }
            setTimeout(() => {
                const panel = document.getElementById('chatbotPanel');
                const bubble = document.getElementById('chatbotGreetingBubble');
                if (bubble && panel && panel.classList.contains('hidden')) {
                    bubble.classList.remove('hidden');
                    if (typeof lucide !== 'undefined') lucide.createIcons({ root: bubble });
                    const dot = document.getElementById('chatbotUnreadDot');
                    if (dot) dot.classList.remove('hidden');
                }
            }, 4000);
            // Tự thu gọn bong bóng sau một lúc nếu người dùng không tương tác, tránh che khuất màn hình lâu
            setTimeout(() => { dismissChatbotGreeting(); }, 20000);
        }

        function initChatbotWidget() {
            window._chatbotInitialized = true;
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            appendChatbotMessage('bot', isEn
                ? `Hi 👋 I'm your Support Assistant. I can <b>find work instructions</b> (with quick-open links), tell you <b>how many steps, what to prepare and which materials</b> a procedure needs, and explain <b>how to use every part of this portal</b> (columns, 3D map…). Just type your question or tap a suggestion below!`
                : `Chào bạn 👋 Mình là Trợ Lý Hỗ Trợ. Mình có thể <b>tìm quy trình</b> (kèm nút mở nhanh), cho biết một quy trình <b>gồm bao nhiêu bước, cần chuẩn bị gì, vật tư nào</b>, và hướng dẫn <b>cách dùng từng phần của trang</b> (các cột, bản đồ 3D…). Bạn cứ gõ câu hỏi hoặc bấm gợi ý bên dưới nhé!`);
            renderChatbotQuickChips();
        }

        function renderChatbotQuickChips() {
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            const chips = [
                { label: isEn ? '🔍 Find a process' : '🔍 Tìm quy trình', q: isEn ? 'find a process' : 'tìm quy trình' },
                { label: isEn ? "🆕 What's new?" : '🆕 Có gì mới?', q: isEn ? 'whats new' : 'có gì mới' },
                { label: isEn ? '❓ How to use' : '❓ Hướng dẫn sử dụng', q: isEn ? 'how to use' : 'hướng dẫn sử dụng' },
                { label: isEn ? '📞 Contact support' : '📞 Liên hệ hỗ trợ', q: isEn ? 'contact support' : 'liên hệ hỗ trợ' },
                { label: isEn ? '🧊 What is column 2?' : '🧊 Cột 2 làm gì?', q: isEn ? 'What is column 2 and how do I open the 3D map?' : 'Cột 2 làm gì và mở bản đồ 3D như thế nào?', ai: true },
                { label: isEn ? '🔧 Heater installation WIs' : '🔧 Quy trình lắp máy sưởi', q: isEn ? 'Which procedures cover installing the cabin heater?' : 'Quy trình lắp máy sưởi là gì? Liệt kê kèm link mở nhanh', ai: true },
                { label: isEn ? '📋 Steps & materials' : '📋 Bao nhiêu bước, cần chuẩn bị gì?', q: isEn ? 'How many steps does the cabin heating system installation have and what do I need to prepare?' : 'Quy trình lắp hệ thống sưởi cabin gồm bao nhiêu bước và cần chuẩn bị gì?', ai: true }
            ];
            const box = document.getElementById('chatbotQuickChips');
            if (!box) return;
            box.innerHTML = chips.map(c => `<button onclick="sendChatbotMessage('${c.q.replace(/'/g, "\\'")}'${c.ai ? ', true' : ''})" class="px-2.5 py-1 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-600 hover:text-blue-700 text-[10.5px] font-bold rounded-full transition shadow-xs">${c.label}</button>`).join('');
        }

        function appendChatbotMessage(sender, html) {
            const box = document.getElementById('chatbotMessages');
            if (!box) return;
            const isBot = sender === 'bot';
            const row = document.createElement('div');
            row.className = `flex ${isBot ? 'justify-start' : 'justify-end'}`;
            row.innerHTML = isBot
                ? `<div class="max-w-[85%] flex items-start gap-2">
                       <div class="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center shrink-0 mt-0.5"><i data-lucide="bot" class="w-3.5 h-3.5 text-white"></i></div>
                       <div class="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-3 py-2 text-xs text-slate-700 leading-relaxed shadow-sm">${html}</div>
                   </div>`
                : `<div class="max-w-[85%] bg-gradient-to-br from-indigo-600 to-blue-600 text-white rounded-2xl rounded-tr-sm px-3 py-2 text-xs font-medium shadow-sm">${html}</div>`;
            box.appendChild(row);
            box.scrollTop = box.scrollHeight;
            if (typeof lucide !== 'undefined') lucide.createIcons({ root: row });
        }

        function showChatbotTyping() {
            const box = document.getElementById('chatbotMessages');
            if (!box) return;
            const row = document.createElement('div');
            row.id = 'chatbotTypingRow';
            row.className = 'flex justify-start';
            row.innerHTML = `<div class="flex items-center gap-1 bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-3 py-2.5 shadow-sm">
                <span class="w-1.5 h-1.5 rounded-full bg-slate-400 chatbot-typing-dot" style="animation-delay:0s"></span>
                <span class="w-1.5 h-1.5 rounded-full bg-slate-400 chatbot-typing-dot" style="animation-delay:0.15s"></span>
                <span class="w-1.5 h-1.5 rounded-full bg-slate-400 chatbot-typing-dot" style="animation-delay:0.3s"></span>
            </div>`;
            box.appendChild(row);
            box.scrollTop = box.scrollHeight;
        }

        function hideChatbotTyping() {
            const row = document.getElementById('chatbotTypingRow');
            if (row) row.remove();
        }

        function sendChatbotMessage(presetText, forceAi) {
            const inputEl = document.getElementById('chatbotInput');
            const text = (presetText !== undefined ? presetText : (inputEl ? inputEl.value.trim() : '')).trim();
            if (!text) return;
            appendChatbotMessage('user', text.replace(/</g, '&lt;'));
            if (inputEl) inputEl.value = '';
            const quickChipsBox = document.getElementById('chatbotQuickChips');
            if (quickChipsBox) quickChipsBox.innerHTML = '';
            showChatbotTyping();
            if (typeof trackAcmeAction === 'function') trackAcmeAction('CHATBOT_QUERY', text);
            if (presetText === undefined || forceAi) {
                // Câu hỏi gõ tay -> hỏi trợ lý AI (Gemini); lỗi/không khả dụng thì rơi về tra cứu từ khóa như cũ
                chatbotAskAi(text).then(handled => {
                    hideChatbotTyping();
                    if (!handled) processChatbotQuery(text);
                });
                return;
            }
            // Gợi ý nhanh (chip) giữ nguyên cách xử lý theo quy tắc
            setTimeout(() => {
                hideChatbotTyping();
                processChatbotQuery(text);
            }, 450 + Math.random() * 350);
        }

        // ==================== TRỢ LÝ AI (GEMINI) ====================
        // Backend: POST /api/chatbot/message (công khai, giới hạn theo IP + trần lượt/ngày). Trả về true nếu đã hiển thị
        // câu trả lời của AI; false nếu cần rơi về tra cứu thường.
        let _chatbotAiHistory = [];
        function _chatbotFormatAiReply(raw) {
            const esc = (typeof escapeHtml === 'function') ? escapeHtml : (s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
            const lines = String(raw || '').split('\n').map(l => l.trimEnd());
            let html = '', inList = false;
            lines.forEach(l => {
                const m = l.match(/^\s*[-*•]\s+(.*)$/);
                const body = esc(m ? m[1] : l).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
                if (m) { if (!inList) { html += '<ul class="list-disc pl-4 space-y-0.5 my-1">'; inList = true; } html += `<li>${body}</li>`; }
                else { if (inList) { html += '</ul>'; inList = false; } html += body ? `<div>${body}</div>` : '<div class="h-1"></div>'; }
            });
            if (inList) html += '</ul>';
            return html;
        }

        async function chatbotAskAi(text) {
            const urls = (typeof getBackendApiUrls === 'function') ? getBackendApiUrls('chatbot/message') : [];
            const lang = window.uiLang || (typeof currentLang !== 'undefined' ? currentLang : 'vi');
            for (const url of urls) {
                try {
                    const ctrl = new AbortController();
                    const timer = setTimeout(() => ctrl.abort(), 30000);
                    const resp = await fetch(url, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ message: text.slice(0, 1000), history: _chatbotAiHistory.slice(-10), lang }),
                        signal: ctrl.signal
                    });
                    clearTimeout(timer);
                    if (resp.status === 429) {
                        appendChatbotMessage('bot', lang === 'vi' ? 'Bạn hỏi hơi nhanh — vui lòng đợi vài giây rồi thử lại nhé.' : (lang === 'tr' ? 'Biraz hızlı soruyorsunuz — lütfen birkaç saniye bekleyip tekrar deneyin.' : 'You are asking a bit fast — please wait a few seconds and try again.'));
                        renderChatbotQuickChips();
                        return true;
                    }
                    if (!resp.ok) continue;
                    const data = await resp.json();
                    if (data && data.reason === 'quota' && data.reply) {
                        appendChatbotMessage('bot', _chatbotFormatAiReply(data.reply));
                        return false; // vẫn tra cứu từ khóa để người dùng có kết quả
                    }
                    if (!data || !data.ok || !data.reply) return false;
                    hideChatbotTyping();
                    appendChatbotMessage('bot', _chatbotFormatAiReply(data.reply));
                    const links = Array.isArray(data.links) ? data.links : [];
                    if (links.length) {
                        const btns = links.map(l => {
                            const icon = l.kind === 'employee' ? '👤' : (l.kind === 'tds' ? '🧪' : '📄');
                            const a = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
                            return `<button type="button" class="cb-ai-link text-[11px] font-bold text-slate-700 bg-white border border-slate-200 hover:border-indigo-400 hover:text-indigo-600 px-2 py-1 rounded-lg transition text-left" data-kind="${a(l.kind)}" data-path="${a(l.path)}" data-id="${a(l.empId)}" data-title="${a(l.title)}">${icon} ${a(l.title)}</button>`;
                        }).join('');
                        appendChatbotMessage('bot', `<div class="flex flex-wrap gap-1.5">${btns}</div>`);
                    }
                    _chatbotAiHistory.push({ role: 'user', content: text }, { role: 'assistant', content: data.reply });
                    if (_chatbotAiHistory.length > 20) _chatbotAiHistory = _chatbotAiHistory.slice(-20);
                    renderChatbotQuickChips();
                    return true;
                } catch (e) {
                    console.warn('[Chatbot AI] thử', url, 'thất bại:', e && e.message);
                }
            }
            return false;
        }

        // Nút tài liệu / nhân sự do AI gợi ý — dùng event delegation (không nhúng dữ liệu vào onclick)
        document.addEventListener('click', function (ev) {
            const b = ev.target.closest && ev.target.closest('.cb-ai-link');
            if (!b) return;
            const kind = b.dataset.kind, title = b.dataset.title || '', path = b.dataset.path || '#';
            if (kind === 'employee') { closeChatbotAndOpenEmployee(b.dataset.id); return; }
            if (kind === 'wi' || kind === 'tds') {
                if (typeof openDocumentModal === 'function') openDocumentModal(path, title, kind === 'wi' ? 'VIEW_WI' : 'VIEW_TDS');
            }
        });

        // ==================== TRA MÃ PART QUA Acme ERP CHATBOT (hub.example.com) ====================
        // KHÔNG gọi API hub.example.com từ trình duyệt — API đó yêu cầu Bearer token đăng nhập cá
        // nhân/dịch vụ, tuyệt đối không được nhúng vào file client-side công khai này. Thay vì xây
        // backend proxy (cần thông tin đăng nhập bí mật, hiện chưa có), tích hợp trực tiếp GIAO DIỆN
        // WEB chính thức của Acme ERP Chatbot — chạy trên cổng 443/HTTPS chuẩn tại https://hub.example.com/
        // — mở trong 1 cửa sổ popup an toàn cho Kiosk (dùng chung cơ chế openExternalKioskPopup() đang
        // áp dụng cho NotebookLM), để người dùng tự đăng nhập & tra cứu ngay trong đó. Không cần token,
        // không cần backend, không lộ thông tin đăng nhập ra file này.
        function handleCmiPartLookupQuery(question, isEn) {
            appendChatbotMessage('bot', isEn
                ? `🔎 Part number lookup runs on the Acme ERP Chatbot. Opening it in a popup window for you now...`
                : `🔎 Tra cứu mã part được xử lý bởi Acme ERP Chatbot. Đang mở cửa sổ tra cứu cho bạn...`);
            appendChatbotMessage('bot', `<a href="#" onclick="event.preventDefault(); if (typeof openExternalKioskPopup === 'function') openExternalKioskPopup('https://hub.example.com/');" class="text-[11px] font-bold text-white bg-gradient-to-r from-indigo-600 to-cyan-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="external-link" class="w-3.5 h-3.5"></i> ${isEn ? 'Open Acme ERP Chatbot' : 'Mở Acme ERP Chatbot'}</a>`);
            if (typeof lucide !== 'undefined') lucide.createIcons();
            if (typeof openExternalKioskPopup === 'function') openExternalKioskPopup('https://hub.example.com/');
            renderChatbotQuickChips();
        }
        // ==================== HẾT TRA MÃ PART ====================

        // Quét dữ liệu WI / TDS-MSDS / Media đã có sẵn trong hệ thống để tìm kết quả khớp với câu hỏi,
        // tránh phải gọi thêm API ngoài — dùng chung nguồn dữ liệu với Cột 1/3/4.
        function chatbotFindDocuments(query) {
            if (typeof _normVN !== 'function') return [];
            const stopWords = ['tim', 'kiem', 'giup', 'cho', 'minh', 'toi', 've', 'la', 'gi', 'co', 'khong', 'giup minh', 'quy', 'trinh', 'tai', 'lieu', 'tim kiem', 'search', 'find', 'me', 'a', 'the', 'about', 'document', 'process'];
            const tokens = _normVN(query).split(/\s+/).filter(t => t && !stopWords.includes(t));
            if (tokens.length === 0) return [];
            const results = [];
            const esc = (s) => String(s || '').replace(/'/g, "\\'");
            (typeof pdfFiles !== 'undefined' ? pdfFiles : []).forEach(f => {
                if (!f || typeof f !== 'object') return;
                const target = _normVN(`${f.vi || ''} ${f.en || ''} ${f.code || ''}`);
                if (tokens.every(t => target.includes(t))) {
                    const title = f.vi || f.en || 'Tài liệu';
                    results.push({ title, action: `openDocumentModal('${esc(f.path || '#')}', '${esc(title)}', 'VIEW_WI')` });
                }
            });
            (typeof tdsMsdsFiles !== 'undefined' ? tdsMsdsFiles : []).forEach(f => {
                if (!f || typeof f !== 'object') return;
                const target = _normVN(`${f.vi || ''} ${f.en || ''}`);
                if (tokens.every(t => target.includes(t))) {
                    const title = f.vi || f.en || 'Tài liệu';
                    results.push({ title, action: `openDocumentModal('${esc(f.path || '#')}', '${esc(title)}', 'VIEW_TDS')` });
                }
            });
            (typeof allResources !== 'undefined' ? allResources : []).forEach(r => {
                if (!r || typeof r !== 'object' || !r.name) return;
                const target = _normVN(r.name);
                if (tokens.every(t => target.includes(t))) {
                    const action = r.type === 'image'
                        ? `openImageModal('${esc(r.path)}', 'VIEW_INFOGRAPHIC', '${esc(r.name)}')`
                        : `openDocumentModal('${esc(r.path)}', '${esc(r.name)}', 'VIEW_VIDEO')`;
                    results.push({ title: r.name, action });
                }
            });
            return results.slice(0, 6);
        }

        // Tra nhanh chỉ số Thợ Chính/Thợ Phụ/Chưa Đạt của 1 nhân viên để chatbot trả lời số liệu ngay
        // khi Cột 5 đang mở khóa, thay vì chỉ nói suông "vào Cột 5 mà xem".
        function chatbotGetEmpQuickStats(emp) {
            const stats = { master: 0, assist: 0, fail: 0 };
            if (!emp) return stats;
            const calcStatus = (val) => {
                if (typeof val === 'object' && val !== null) {
                    const t = Number(val.theory) || 0;
                    const p = Number(val.practice) || 0;
                    if (t <= 0 && p <= 0) return null;
                    const avg = (t + p) / 2;
                    if (avg >= 8) return 'MASTER';
                    if (avg >= 5) return 'ASSIST';
                    return 'FAIL';
                }
                if (val === 'PASS') return 'MASTER';
                if (val === 'FAIL') return 'FAIL';
                return null;
            };
            ['lamination', 'gelcoat', 'bonding', 'assembly', 'fitout', 'timber', 'plumbing', 'fabric', 'maintenance'].forEach(k => {
                const st = calcStatus(emp[k]);
                if (st === 'MASTER') stats.master++; else if (st === 'ASSIST') stats.assist++; else if (st === 'FAIL') stats.fail++;
            });
            if (Array.isArray(emp.customSkills)) {
                emp.customSkills.forEach(cs => {
                    const st = calcStatus(cs && cs.val);
                    if (st === 'MASTER') stats.master++; else if (st === 'ASSIST') stats.assist++; else if (st === 'FAIL') stats.fail++;
                });
            }
            return stats;
        }

        // Tìm nhân viên khớp với câu hỏi kiểu "hồ sơ năng lực của anh Hà" — bỏ các từ đệm thường gặp
        // rồi so khớp phần còn lại (thường chỉ còn lại tên) với danh sách nhân viên.
        function chatbotFindEmployeeMatches(rawText) {
            if (typeof _normVN !== 'function' || typeof employeeList === 'undefined' || !Array.isArray(employeeList)) return [];
            const stopWords = ['ho so', 'nang luc', 'canh bao', 'thong tin', 'tra cuu', 'xem', 'cua', 'anh', 'chi', 'em', 'ong', 'ba', 'nhan vien', 'ky nang', 'profile', 'competency', 'employee', 'staff', 'information', 'about', 'skill', 'skills', 'the', 'muc', 'cho', 'minh', 'toi', 've', 'gi', 'dashboard', 'report', 'bao cao', 'show', 'me', 'my', 'mr', 'mrs', 'ms', 'please', 'give', 'find', 'look', 'up', 'search', 'for', 'who', 'is', 'view', 'see', 'open', 'can', 'you', 'get', 'lich su', 'hoc', 'dao tao', 'qua trinh', 'phan tich', 'danh gia', 'training', 'history', 'analysis', 'analyze', 'assessment'];
            let norm = _normVN(rawText);
            stopWords.forEach(w => { norm = norm.replace(new RegExp('\\b' + w + '\\b', 'g'), ' '); });
            const tokens = norm.split(/\s+/).filter(Boolean);
            if (tokens.length === 0) return [];
            return employeeList.filter(e => {
                if (!e || !e.name) return false;
                const nameNorm = _normVN(e.name);
                const idNorm = e.empId ? _normVN(String(e.empId)) : '';
                // Word-level match: tách tên thành từng âm tiết rồi so khớp đúng từ
                // Tránh trường hợp "ha" khớp bên trong "phan", "thanh", "nhat"...
                const nameWords = nameNorm.split(/\s+/);
                const nameMatch = tokens.every(t => nameWords.some(w => w === t || w.startsWith(t)));
                const idMatch = idNorm && (idNorm === tokens.join('') || idNorm.startsWith(tokens.join('')));
                return nameMatch || idMatch;
            }).slice(0, 5);
        }

        // Đóng khung chat rồi mở thẳng hồ sơ năng lực của 1 nhân viên cụ thể
        function closeChatbotAndOpenEmployee(empId) {
            toggleChatbotWidget(false);
            setTimeout(() => { if (typeof openEmployeeDetailModal === 'function') openEmployeeDetailModal(empId); }, 200);
        }

        // Liệt kê tên các kỹ năng theo từng mức (Thợ Chính/Thợ Phụ/Chưa Đạt) để trả lời câu hỏi
        // dạng "phân tích kỹ năng của [tên]" — chi tiết hơn so với chatbotGetEmpQuickStats (chỉ đếm số lượng).
        function chatbotGetEmpSkillBreakdown(emp) {
            const breakdown = { master: [], assist: [], fail: [] };
            if (!emp) return breakdown;
            const defaultSkills = [
                { k: 'lamination', l: 'Lamination' }, { k: 'gelcoat', l: 'Gelcoat' }, { k: 'bonding', l: 'Bonding' },
                { k: 'assembly', l: 'Assembly' }, { k: 'fitout', l: 'FitOut' }, { k: 'timber', l: 'Timber' },
                { k: 'plumbing', l: 'Plumbing' }, { k: 'fabric', l: 'Fabric' }, { k: 'maintenance', l: 'Maintenance' }
            ];
            const calcStatus = (val) => {
                if (typeof val === 'object' && val !== null) {
                    const t = Number(val.theory) || 0;
                    const p = Number(val.practice) || 0;
                    if (t <= 0 && p <= 0) return null;
                    const avg = (t + p) / 2;
                    if (avg >= 8) return 'MASTER';
                    if (avg >= 5) return 'ASSIST';
                    return 'FAIL';
                }
                if (val === 'PASS') return 'MASTER';
                if (val === 'FAIL') return 'FAIL';
                return null;
            };
            defaultSkills.forEach(sk => {
                const st = calcStatus(emp[sk.k]);
                if (st === 'MASTER') breakdown.master.push(sk.l);
                else if (st === 'ASSIST') breakdown.assist.push(sk.l);
                else if (st === 'FAIL') breakdown.fail.push(sk.l);
            });
            if (Array.isArray(emp.customSkills)) {
                emp.customSkills.forEach(cs => {
                    const st = calcStatus(cs && cs.val);
                    if (!st) return;
                    const label = (typeof getSkillDisplayLabel === 'function') ? getSkillDisplayLabel(cs) : (cs.label || '');
                    if (st === 'MASTER') breakdown.master.push(label);
                    else if (st === 'ASSIST') breakdown.assist.push(label);
                    else if (st === 'FAIL') breakdown.fail.push(label);
                });
            }
            return breakdown;
        }

        // Lấy N mục lịch sử đào tạo gần nhất (emp.history đã được unshift() mới nhất lên đầu khi lưu)
        // để trả lời câu hỏi dạng "lịch sử đào tạo/lịch sử học của [tên]".
        function chatbotGetEmpHistorySummary(emp, limit) {
            if (!emp || !Array.isArray(emp.history) || emp.history.length === 0) return [];
            return emp.history.slice(0, limit || 5).map(item => ({
                date: item.date,
                course: (typeof getHistoryCourseDisplay === 'function') ? getHistoryCourseDisplay(item) : (item.courseVi || item.courseEn || ''),
                result: item.result
            }));
        }

        function _chatbotResultLabel(result, isEn) {
            if (result === 'MASTER' || result === 'PASS') return isEn ? 'Master' : 'Thợ Chính';
            if (result === 'ASSISTANT') return isEn ? 'Assistant' : 'Thợ Phụ';
            if (result === 'FAIL') return isEn ? 'Fail' : 'Chưa Đạt';
            return result || (isEn ? 'N/A' : 'Chưa xác định');
        }

        // Trả lời câu hỏi về 1 nhân viên đã khớp — chọn nội dung theo ý định của câu hỏi:
        // hỏi lịch sử đào tạo -> liệt kê lịch sử; hỏi phân tích kỹ năng -> liệt kê tên kỹ năng theo từng mức;
        // mặc định -> tóm tắt số lượng như trước đây.
        function chatbotAppendEmployeeReply(emp, norm, isEn) {
            const safeId = String(emp.empId || '').replace(/'/g, "\\'");
            const wantsHistory = /(lich su|qua trinh dao tao|training history|history)/.test(norm);
            const wantsAnalysis = !wantsHistory && /(phan tich|danh gia|analysis|analyze|assessment)/.test(norm);
            const wantsScore = !wantsHistory && !wantsAnalysis && /(\bdiem\b|\bscore\b|xep hang|thu hang|\brank\b|percentile|top 1\b)/.test(norm);

            if (wantsHistory) {
                const items = chatbotGetEmpHistorySummary(emp, 5);
                let html = isEn
                    ? `<b>${emp.name}</b> (ID: ${emp.empId}) — Training History:`
                    : `<b>${emp.name}</b> (ID: ${emp.empId}) — Lịch Sử Đào Tạo:`;
                if (items.length === 0) {
                    html += isEn
                        ? '<br><span class="text-slate-500 italic">No training history recorded yet.</span>'
                        : '<br><span class="text-slate-500 italic">Chưa có lịch sử đào tạo nào được ghi nhận.</span>';
                } else {
                    html += items.map(it => {
                        const resLabel = _chatbotResultLabel(it.result, isEn);
                        const resColor = (it.result === 'MASTER' || it.result === 'PASS') ? 'text-emerald-600' : (it.result === 'ASSISTANT' ? 'text-amber-600' : 'text-rose-600');
                        return `<div class="mt-1">📅 ${it.date} — ${it.course} <span class="${resColor} font-bold">(${resLabel})</span></div>`;
                    }).join('');
                }
                appendChatbotMessage('bot', html);
            } else if (wantsAnalysis) {
                const bd = chatbotGetEmpSkillBreakdown(emp);
                let html = isEn
                    ? `<b>${emp.name}</b> (ID: ${emp.empId}) — Skill Analysis:`
                    : `<b>${emp.name}</b> (ID: ${emp.empId}) — Phân Tích Kỹ Năng:`;
                const noneTxt = isEn ? 'None yet' : 'Chưa có';
                html += `<br>✅ <b>${isEn ? 'Master' : 'Thợ Chính'}:</b> ${bd.master.length ? bd.master.join(', ') : noneTxt}`;
                html += `<br>🟡 <b>${isEn ? 'Assistant' : 'Thợ Phụ'}:</b> ${bd.assist.length ? bd.assist.join(', ') : noneTxt}`;
                html += `<br>🔴 <b>${isEn ? 'Fail / Not yet' : 'Chưa Đạt'}:</b> ${bd.fail.length ? bd.fail.join(', ') : noneTxt}`;
                appendChatbotMessage('bot', html);
            } else if (wantsScore && typeof lbGetEmployeeSkillEntries === 'function') {
                // Điểm số chi tiết từng kỹ năng + hạng tổng thể so với toàn nhà máy, tái sử dụng cùng
                // logic tính điểm/xếp hạng của Bảng Xếp Hạng và Phân Tích AI để số liệu luôn khớp nhau.
                const entries = lbGetEmployeeSkillEntries(emp).map(e => ({ ...e, score: lbScoreOf(e.skillObj) })).filter(e => e.score !== null);
                let html = isEn
                    ? `<b>${emp.name}</b> (ID: ${emp.empId}) — Scores:`
                    : `<b>${emp.name}</b> (ID: ${emp.empId}) — Điểm Số:`;
                if (entries.length === 0) {
                    html += isEn
                        ? '<br><span class="text-slate-500 italic">No score data recorded yet.</span>'
                        : '<br><span class="text-slate-500 italic">Chưa có dữ liệu điểm nào được ghi nhận.</span>';
                } else {
                    html += entries.map(e => {
                        const label = e.isCustom ? getSkillDisplayLabel(e.skillObj) : e.skillObj.label;
                        return `<div class="mt-1">🎯 ${label}: <b>${e.score.toFixed(1)}</b></div>`;
                    }).join('');
                    const overallAvg = lbEmployeeOverallAvg(emp);
                    if (overallAvg !== null) {
                        html += isEn ? `<br><br>📈 Overall average: <b>${overallAvg.toFixed(1)}</b>` : `<br><br>📈 Điểm trung bình chung: <b>${overallAvg.toFixed(1)}</b>`;
                        const factoryRows = getActiveEmployees().map(x => ({ id: x.empId, score: lbEmployeeOverallAvg(x) })).filter(r => r.score !== null);
                        const rankInfo = lbRankPercentile(factoryRows, emp.empId);
                        if (rankInfo) {
                            const topPercent = Math.max(1, 100 - rankInfo.percentile);
                            html += isEn
                                ? ` — Rank <b>#${rankInfo.rank}/${rankInfo.total}</b> company-wide (Top ${topPercent}%).`
                                : ` — Xếp <b>hạng #${rankInfo.rank}/${rankInfo.total}</b> toàn nhà máy (Top ${topPercent}%).`;
                        }
                    }
                }
                appendChatbotMessage('bot', html);
            } else {
                const stats = chatbotGetEmpQuickStats(emp);
                appendChatbotMessage('bot', isEn
                    ? `<b>${emp.name}</b> (ID: ${emp.empId})<br>Position: <b>${emp.position || 'Worker'}</b> | Dept: <b>${getEmployeeDeptDisplay(emp, true)}</b> | Line: <b>${emp.line || 'N/A'}</b><br><br>📊 Skill snapshot: <span class="text-emerald-600 font-bold">${stats.master} Master</span>, <span class="text-amber-600 font-bold">${stats.assist} Assistant</span>, <span class="text-rose-600 font-bold">${stats.fail} Fail</span>.`
                    : `<b>${emp.name}</b> (ID: ${emp.empId})<br>Chức vụ: <b>${emp.position || 'Công Nhân'}</b> | Bộ phận: <b>${getEmployeeDeptDisplay(emp, true)}</b> | Line: <b>${emp.line || 'N/A'}</b><br><br>📊 Tóm tắt tay nghề: <span class="text-emerald-600 font-bold">${stats.master} Thợ Chính</span>, <span class="text-amber-600 font-bold">${stats.assist} Thợ Phụ</span>, <span class="text-rose-600 font-bold">${stats.fail} Chưa Đạt</span>.`);
            }
            appendChatbotMessage('bot', `<button onclick="closeChatbotAndOpenEmployee('${safeId}')" class="text-[11px] font-bold text-white bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="user" class="w-3.5 h-3.5"></i> ${isEn ? 'View Full Profile' : 'Xem Hồ Sơ Đầy Đủ'}</button>`);
        }

        // Tìm báo cáo đào tạo trong reportList khớp với ngày được nhắc tới trong câu hỏi,
        // kiểu "báo cáo ngày 4/8" — chỉ trả kết quả khi câu hỏi thực sự chứa 1 mốc ngày/tháng.
        function chatbotFindReportsByDate(rawText) {
            if (typeof reportList === 'undefined' || !Array.isArray(reportList)) return [];
            const m = rawText.match(/(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/);
            if (!m) return [];
            const day = parseInt(m[1], 10);
            const month = parseInt(m[2], 10);
            const year = m[3] ? parseInt(m[3].length === 2 ? '20' + m[3] : m[3], 10) : null;
            if (!day || !month || month > 12 || day > 31) return [];
            const results = [];
            reportList.forEach((rep, idx) => {
                if (!rep || typeof rep.date !== 'string') return;
                const parts = rep.date.split(/[-\/]/);
                if (parts.length !== 3) return;
                let d, mo, y;
                if (parts[0].length === 4) { y = parseInt(parts[0], 10); mo = parseInt(parts[1], 10); d = parseInt(parts[2], 10); }
                else { d = parseInt(parts[0], 10); mo = parseInt(parts[1], 10); y = parseInt(parts[2], 10); }
                if (d === day && mo === month && (!year || y === year)) results.push({ rep, idx });
            });
            return results;
        }

        // Đóng khung chat rồi mở thẳng thư mục báo cáo đào tạo cụ thể
        function closeChatbotAndOpenReport(index) {
            toggleChatbotWidget(false);
            setTimeout(() => { if (typeof openReportFolderModal === 'function') openReportFolderModal(index); }, 200);
        }

        // Tìm bài trắc nghiệm khớp với câu hỏi — ưu tiên khớp theo mã quy trình (VD "GWI-015") nếu câu
        // hỏi có nhắc tới, sau đó mới khớp theo từ khóa tên bài (giống chatbotFindEmployeeMatches).
        function chatbotFindQuizMatches(rawText) {
            if (typeof quizList === 'undefined' || !Array.isArray(quizList)) return [];
            const validQuiz = quizList.filter(q => q && typeof q === 'object' && q.path);
            if (validQuiz.length === 0) return [];

            const codeMatch = rawText.match(/[A-Za-z]{2,6}-\d{2,4}/);
            if (codeMatch) {
                const code = codeMatch[0].toUpperCase();
                const byCode = validQuiz.filter(q => `${q.vi || ''} ${q.en || ''}`.toUpperCase().includes(code));
                if (byCode.length > 0) return byCode.slice(0, 5);
            }

            if (typeof _normVN !== 'function') return [];
            const stopWords = ['trac nghiem', 'quiz', 'cot 5', 'mo', 'lam', 'giup', 'toi', 'minh', 'cho', 've', 'bai', 'the', 'test', 'open', 'me', 'please', 'about'];
            let norm = _normVN(rawText);
            stopWords.forEach(w => { norm = norm.replace(new RegExp('\\b' + w + '\\b', 'g'), ' '); });
            const tokens = norm.split(/\s+/).filter(Boolean);
            if (tokens.length === 0) return [];
            return validQuiz.filter(q => {
                const target = _normVN(`${q.vi || ''} ${q.en || ''}`);
                return tokens.every(t => target.includes(t));
            }).slice(0, 5);
        }

        function processChatbotQuery(rawText) {
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            const norm = typeof _normVN === 'function' ? _normVN(rawText) : rawText.toLowerCase();

            // 0. Tra mã Part — mở thẳng giao diện web Acme ERP Chatbot (hub.example.com, cổng 443/HTTPS
            // chuẩn) trong popup an toàn cho Kiosk. KHÔNG gọi API riêng của hub.example.com từ trình
            // duyệt (cần token đăng nhập bí mật không được nhúng vào file client-side công khai này).
            if (/(ma part|part number|part no\b|tra part|ma phu tung|part code|so part)/.test(norm)) {
                handleCmiPartLookupQuery(rawText, isEn);
                return;
            }

            // 1. Lời chào
            if (/^(chao|hi|hello|xin chao|alo|hey)\b/.test(norm)) {
                appendChatbotMessage('bot', isEn ? 'Hello! 😊 How can I help you today?' : 'Chào bạn! 😊 Mình có thể giúp gì cho bạn hôm nay?');
                renderChatbotQuickChips();
                return;
            }
            // 2. Cảm ơn
            if (/(cam on|thank)/.test(norm)) {
                appendChatbotMessage('bot', isEn ? "You're welcome! Let me know if you need anything else 🙌" : 'Không có gì đâu! Cần gì cứ hỏi mình tiếp nhé 🙌');
                renderChatbotQuickChips();
                return;
            }
            // 3. Liên hệ / hỗ trợ / báo lỗi
            if (/(lien he|contact|feedback|ho tro|gap loi|bao loi|support|need help|customer service)/.test(norm)) {
                appendChatbotMessage('bot', isEn
                    ? `You can scan the Zalo QR below for direct support, or use the <b>Feedback</b> button (click your avatar top-right) to send a written request.`
                    : `Bạn có thể quét mã QR Zalo bên dưới để được hỗ trợ trực tiếp ngay, hoặc dùng nút <b>Feedback</b> (bấm vào ảnh đại diện góc phải trên cùng) để gửi yêu cầu bằng văn bản.`);
                appendChatbotMessage('bot', `<div class="text-center">
                    <img src="img/zalo-qr.jpg" alt="Zalo QR Code" class="w-32 h-32 mx-auto border p-1 rounded-md shadow-sm object-contain bg-white">
                    <button onclick="closeChatbotAndOpen('openUserInfoModal')" class="mt-2 text-[11px] font-bold text-white bg-gradient-to-r from-indigo-600 to-cyan-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition">${isEn ? 'Open Feedback' : 'Mở Feedback'}</button>
                </div>`);
                renderChatbotQuickChips();
                return;
            }
            // 4. Tìm quy trình (gợi ý nhanh "Tìm quy trình" / "Find a process")
            if (norm === 'tim quy trinh' || norm === 'find a process' || /(lam sao (de )?tim quy trinh|how (do i|can i) find a process|where (can i|to) find (a )?process)/.test(norm)) {
                appendChatbotMessage('bot', isEn
                    ? `To find a process: use the search box in <b>Column 1 - Work Instructions</b> (type the process name or code), or filter by ship line using the buttons under the search box. You can also use the <b>3D WI Map (Column 2)</b> — pick a boat and click the zone on the 3D model.`
                    : `Để tìm quy trình: dùng ô tìm kiếm ở <b>Cột 1 - Hướng Dẫn Công Việc</b> (gõ tên quy trình hoặc mã số), hoặc lọc theo dòng tàu bằng các nút bên dưới ô tìm kiếm. Bạn cũng có thể dùng <b>Bản Đồ 3D WI (Cột 2)</b> — chọn tàu rồi bấm vào vùng trên mô hình 3D.`);
                appendChatbotMessage('bot', `<button onclick="closeChatbotAndFocusSearch()" class="text-[11px] font-bold text-white bg-gradient-to-r from-indigo-600 to-cyan-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="search" class="w-3.5 h-3.5"></i> ${isEn ? 'Go to Search' : 'Đi Đến Ô Tìm Kiếm'}</button>`);
                renderChatbotQuickChips();
                return;
            }
            // 5. Hướng dẫn sử dụng / tính năng
            if (/(huong dan|cach su dung|cach dung|su dung web|help|guide|tinh nang|chuc nang)/.test(norm) || norm === 'how to use' || norm === 'user guide') {
                appendChatbotMessage('bot', isEn
                    ? `Here's a quick tour of the portal:<br>
                       <b>1. Work Instructions</b> — search & filter WI documents by ship model.<br>
                       <b>2. 3D WI Map</b> — pick a boat, click a zone on the 3D model and the WI PDF opens beside it.<br>
                       <b>3. TDS & MSDS</b> — look up resin/chemical technical & safety sheets.<br>
                       <b>4. Infographics & Videos</b> — visual learning materials.<br>
                       <b>5. Quiz & Competency</b> — take quizzes and view staff skill profiles.<br><br>
                       Tip: tap the 🚨 Training tag anywhere, or the amber <b>"Weekly Training"</b> button at the top of the header, to see this week's training schedule — time, location, participants and scoring rules.`
                    : `Đây là hướng dẫn nhanh về cổng thông tin:<br>
                       <b>Cột 1 - Hướng Dẫn Công Việc</b>: tìm kiếm & lọc tài liệu WI theo model tàu.<br>
                       <b>Cột 2 - Bản Đồ 3D WI</b>: chọn tàu, bấm vào vùng trên mô hình 3D để mở PDF quy trình ngay bên cạnh.<br>
                       <b>Cột 3 - TDS & MSDS</b>: tra cứu thông số kỹ thuật & an toàn hóa chất.<br>
                       <b>Cột 4 - Bản đồ tư duy & Video</b>: tài liệu học trực quan.<br>
                       <b>Cột 5 - Kiểm Tra & Chứng Nhận</b>: làm trắc nghiệm và xem hồ sơ năng lực.<br><br>
                       Mẹo: bấm vào nhãn 🚨 Huấn Luyện ở bất kỳ đâu, hoặc bấm nút vàng <b>"Huấn Luyện Tuần"</b> trên đầu trang, để xem đầy đủ lịch huấn luyện tuần này: thời gian, địa điểm, danh sách tham gia và cơ chế tính điểm nhé.`);
                appendChatbotMessage('bot', `<div class="flex flex-wrap gap-1.5">
                    <button onclick="closeChatbotAndOpen('openTrainingScheduleModal')" class="text-[11px] font-bold text-slate-900 bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="award" class="w-3.5 h-3.5"></i> ${isEn ? 'Weekly Training' : 'Huấn Luyện Tuần'}</button>
                    <button onclick="closeChatbotAndOpen('openIntroVideo')" class="text-[11px] font-bold text-white bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="play-circle" class="w-3.5 h-3.5"></i> ${isEn ? 'Watch Guide Video' : 'Xem Video Hướng Dẫn'}</button>
                </div>`);
                renderChatbotQuickChips();
                return;
            }
            // 5.5. Hỏi về buổi huấn luyện / báo cáo theo một ngày cụ thể mà không nhất thiết phải gõ chữ "báo cáo"
            // VD: "cho tôi xem buổi huấn luyện ngày 4/8" — vẫn cần tra reportList theo ngày như nhánh Cột 5.
            if (/\d{1,2}[\/\-]\d{1,2}/.test(rawText) && /(bao cao|report|huan luyen|buoi hoc|buoi|lop hoc|khoa hoc|training|session)/.test(norm)) {
                const isCol5LockedForReport = typeof isFactoryMode !== 'undefined' ? isFactoryMode : true;

                if (isCol5LockedForReport) {
                    // Danh sách ĐẦY ĐỦ báo cáo (Cột 5) vẫn cần đăng nhập, nhưng nếu đúng ngày được hỏi có
                    // gắn 1 báo cáo cụ thể thì người dùng thường xem được luôn qua Lịch Booking (khung
                    // "Chi Tiết Ngày Đào Tạo" hiện mục Báo Cáo Đào Tạo cho ngày đó) mà KHÔNG cần đăng nhập
                    // — trước đây câu trả lời không nhắc tới lối đi này nên gây hiểu lầm là bắt buộc phải
                    // có tài khoản mới xem được báo cáo, dù thực tế vẫn xem được qua đường khác.
                    appendChatbotMessage('bot', isEn
                        ? `The full report list belongs to <b>Column 5 - Test &amp; Certification</b>, which is currently hidden because <b>Factory Mode</b> is ON 🔒 (a Manager/Admin account must sign in to browse it).<br><br>But if that date has a training report attached, you can usually view it without logging in: open <b>"Training Booking Calendar"</b> and click that date (marked with a 📄 badge) — its report shows right in the day details popup.`
                        : `Danh sách đầy đủ báo cáo thuộc <b>Cột 5 - Kiểm Tra &amp; Chứng Nhận</b>, đang bị ẩn vì màn hình đang bật <b>Chế độ Xưởng</b> 🔒 (cần tài khoản Quản lý/Admin đăng nhập mới xem hết được).<br><br>Nhưng nếu đúng ngày bạn hỏi có gắn báo cáo huấn luyện, bạn vẫn xem được ngay <b>không cần đăng nhập</b>: mở <b>"Lịch Booking &amp; Khung Giờ Huấn Luyện"</b>, bấm vào đúng ngày đó (có huy hiệu 📄) — báo cáo sẽ hiện ngay trong khung chi tiết ngày.`);
                    appendChatbotMessage('bot', `<div class="flex flex-wrap gap-1.5">
                        <button onclick="closeChatbotAndOpen('showTrainingBookingCalendar')" class="text-[11px] font-bold text-white bg-gradient-to-r from-indigo-600 to-blue-600 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="calendar-days" class="w-3.5 h-3.5"></i> ${isEn ? 'Open Booking Calendar' : 'Mở Lịch Booking'}</button>
                        <button onclick="closeChatbotAndOpenFactoryLogin()" class="text-[11px] font-bold text-white bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="unlock" class="w-3.5 h-3.5"></i> ${isEn ? 'Open Login' : 'Mở Đăng Nhập'}</button>
                    </div>`);
                    renderChatbotQuickChips();
                    return;
                }

                const reportMatchesQuick = chatbotFindReportsByDate(rawText);
                if (reportMatchesQuick.length > 0) {
                    const nameOf = (rep) => isEn ? (rep.en || rep.name || 'Training Session') : (rep.vi || rep.name || 'Báo cáo đào tạo');
                    if (reportMatchesQuick.length === 1) {
                        const { rep, idx } = reportMatchesQuick[0];
                        appendChatbotMessage('bot', isEn
                            ? `Found the training session you're looking for: <b>${nameOf(rep)}</b>.`
                            : `Mình tìm thấy buổi đào tạo bạn cần: <b>${nameOf(rep)}</b>.`);
                        appendChatbotMessage('bot', `<button onclick="closeChatbotAndOpenReport(${idx})" class="text-[11px] font-bold text-white bg-gradient-to-r from-cyan-600 to-blue-600 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="folder-open" class="w-3.5 h-3.5"></i> ${isEn ? 'Open Report Folder' : 'Mở Thư Mục Báo Cáo'}</button>`);
                        renderChatbotQuickChips();
                        return;
                    }
                    appendChatbotMessage('bot', isEn
                        ? `Found ${reportMatchesQuick.length} sessions on that date, please pick one:`
                        : `Tìm thấy ${reportMatchesQuick.length} buổi vào ngày đó, bạn chọn giúp mình nhé:`);
                    const reportButtonsHtmlQuick = reportMatchesQuick.map(({ rep, idx }) => `<button onclick="closeChatbotAndOpenReport(${idx})" class="text-[11px] font-bold text-slate-700 bg-white border border-slate-200 hover:border-cyan-400 hover:text-cyan-700 px-2.5 py-1.5 rounded-lg shadow-xs transition">${nameOf(rep)}</button>`).join('');
                    appendChatbotMessage('bot', `<div class="flex flex-wrap gap-1.5">${reportButtonsHtmlQuick}</div>`);
                    renderChatbotQuickChips();
                    return;
                }
                // Không tìm thấy báo cáo nào khớp ngày này -> để câu hỏi rơi tiếp xuống các nhánh khác bên dưới
            }
            // 6. Cột 5 (Trắc nghiệm / Báo cáo đào tạo / Tra cứu năng lực) — bị ẩn khi đang bật Chế độ Xưởng
            if (/(cot 5|cot5|kiem tra chung nhan|bao cao( dao tao)?|report|chung nhan|certification|nang luc|competency|trac nghiem|quiz|ho so nhan vien|ho so nang luc|dashboard|profile|employee|staff|heatmap|heat map|skill matrix|ma tran|matrix|xep hang|bang xep hang|leaderboard|ranking|top 10|top 1|diem cao nhat|nhieu chung chi nhat)/.test(norm)) {
                const isCol5Locked = typeof isFactoryMode !== 'undefined' ? isFactoryMode : true;

                if (isCol5Locked) {
                    // Câu hỏi về "báo cáo" nói chung: ngoài lối vào Cột 5 (cần đăng nhập, xem được TOÀN
                    // BỘ danh sách báo cáo), còn 1 lối khác KHÔNG cần đăng nhập — Lịch Booking & Khung Giờ
                    // Huấn Luyện, khung "Chi Tiết Ngày Đào Tạo" hiện sẵn báo cáo của đúng ngày đó nếu có.
                    // Trước đây câu trả lời chỉ nhắc lối phải đăng nhập, khiến người dùng tưởng nhầm không
                    // còn cách nào khác để xem báo cáo, dù thực tế cách thứ 2 vẫn xem được ngay.
                    const isReportQuestion = /(bao cao( dao tao)?|report)/.test(norm);
                    const extraReportNote = isReportQuestion
                        ? (isEn
                            ? `<br><br>💡 Tip: if you only need the report for a specific training day (not the full list), you don't need to log in — open <b>"Training Booking Calendar"</b> and click that date (marked with a 📄 badge); its report shows right in the day details popup.`
                            : `<br><br>💡 Mẹo: nếu bạn chỉ cần xem báo cáo của 1 ngày huấn luyện cụ thể (không cần xem hết danh sách), có thể xem ngay <b>không cần đăng nhập</b>: mở <b>"Lịch Booking &amp; Khung Giờ Huấn Luyện"</b>, bấm vào đúng ngày đó (có huy hiệu 📄) — báo cáo sẽ hiện ngay trong khung chi tiết ngày.`)
                        : '';
                    appendChatbotMessage('bot', (isEn
                        ? `That belongs to <b>Column 5 - Test &amp; Certification</b> (Quizzes, Training Reports, Skill Lookup). It's currently hidden because <b>Factory Mode</b> is ON 🔒.<br><br>To view it, a Manager/Admin account must sign in: click the <b>"Factory Mode"</b> button at the top-left of the header and enter valid credentials. I can't grant access directly here — this requires a registered account for security reasons.`
                        : `Mục đó thuộc <b>Cột 5 - Kiểm Tra &amp; Chứng Nhận</b> (Trắc nghiệm, Báo cáo đào tạo, Tra cứu năng lực). Cột này đang bị ẩn vì màn hình đang bật <b>Chế độ Xưởng</b> 🔒.<br><br>Để xem, cần tài khoản Quản lý/Admin đăng nhập: bấm nút <b>"Tất chế độ Xưởng"</b> ở góc trên bên trái header rồi nhập tài khoản được cấp để mở khóa nhé. Mình không thể tự cấp quyền truy cập qua đây vì lý do bảo mật.`) + extraReportNote);
                    appendChatbotMessage('bot', `<div class="flex flex-wrap gap-1.5">
                        ${isReportQuestion ? `<button onclick="closeChatbotAndOpen('showTrainingBookingCalendar')" class="text-[11px] font-bold text-white bg-gradient-to-r from-indigo-600 to-blue-600 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="calendar-days" class="w-3.5 h-3.5"></i> ${isEn ? 'Open Booking Calendar' : 'Mở Lịch Booking'}</button>` : ''}
                        <button onclick="closeChatbotAndOpenFactoryLogin()" class="text-[11px] font-bold text-white bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="unlock" class="w-3.5 h-3.5"></i> ${isEn ? 'Open Login' : 'Mở Đăng Nhập'}</button>
                    </div>`);
                    renderChatbotQuickChips();
                    return;
                }

                // Cột 5 đang MỞ (đã đăng nhập / tắt Chế độ Xưởng) — trả lời thẳng số liệu hoặc gợi ý mở đúng modal
                if (/(heatmap|heat map|skill matrix|ma tran|matrix)/.test(norm)) {
                    appendChatbotMessage('bot', isEn
                        ? `Column 5 is unlocked ✅ — here's the shortcut to the Skill Matrix (Heatmap):`
                        : `Cột 5 đang mở khóa ✅ — đây là lối tắt tới Heatmap Năng Lực (Skill Matrix):`);
                    appendChatbotMessage('bot', `<button onclick="closeChatbotAndOpen('openHeatmapModal')" class="text-[11px] font-bold text-white bg-gradient-to-r from-orange-500 to-rose-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="grid" class="w-3.5 h-3.5"></i> Heatmap</button>`);
                    renderChatbotQuickChips();
                    return;
                }

                if (/dashboard/.test(norm)) {
                    appendChatbotMessage('bot', isEn
                        ? `Column 5 is unlocked ✅ — here's the shortcut to the Training Analytics Dashboard:`
                        : `Cột 5 đang mở khóa ✅ — đây là lối tắt tới Dashboard Phân Tích Đào Tạo:`);
                    appendChatbotMessage('bot', `<button onclick="closeChatbotAndOpen('openDashboardModal')" class="text-[11px] font-bold text-white bg-gradient-to-r from-cyan-600 to-blue-600 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="layout-dashboard" class="w-3.5 h-3.5"></i> ${isEn ? 'Open Dashboard' : 'Mở Dashboard'}</button>`);
                    renderChatbotQuickChips();
                    return;
                }

                if (/(xep hang|bang xep hang|leaderboard|ranking|top 10|top 1\b|diem cao nhat|nhieu chung chi nhat)/.test(norm)) {
                    appendChatbotMessage('bot', isEn
                        ? `Column 5 is unlocked ✅ — here's the shortcut to the Skills Leaderboard (Top 10 highest scores & Top 10 most certifications, filterable by skill/quarter/year/department):`
                        : `Cột 5 đang mở khóa ✅ — đây là lối tắt tới Bảng Xếp Hạng Năng Lực (Top 10 điểm cao nhất & Top 10 nhiều chứng chỉ nhất, lọc được theo kỹ năng/quý/năm/bộ phận):`);
                    appendChatbotMessage('bot', `<button onclick="closeChatbotAndOpen('openLeaderboardModal')" class="text-[11px] font-bold text-white bg-gradient-to-r from-amber-500 to-yellow-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="trophy" class="w-3.5 h-3.5"></i> ${isEn ? 'Open Leaderboard' : 'Mở Bảng Xếp Hạng'}</button>`);
                    renderChatbotQuickChips();
                    return;
                }

                if (/(trac nghiem|quiz)/.test(norm)) {
                    const quizMatches = chatbotFindQuizMatches(rawText);
                    if (quizMatches.length === 1) {
                        const q = quizMatches[0];
                        const qName = isEn ? (q.en || q.vi || 'Quiz') : (q.vi || q.en || 'Bài Quiz');
                        const safePath = String(q.path || '#').replace(/"/g, '&quot;');
                        const safeName = String(qName).replace(/'/g, "\\'");
                        appendChatbotMessage('bot', isEn
                            ? `Found the quiz you're looking for: <b>${qName}</b>.`
                            : `Mình tìm thấy bài trắc nghiệm bạn cần: <b>${qName}</b>.`);
                        appendChatbotMessage('bot', `<a href="${safePath}" target="_blank" onclick="trackAcmeAction('VIEW_QUIZ', '${safeName}')" class="text-[11px] font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="book-open" class="w-3.5 h-3.5"></i> ${isEn ? 'Open Quiz' : 'Mở Trắc Nghiệm'}</a>`);
                        renderChatbotQuickChips();
                        if (typeof lucide !== 'undefined') lucide.createIcons();
                        return;
                    } else if (quizMatches.length > 1) {
                        appendChatbotMessage('bot', isEn
                            ? `Found ${quizMatches.length} matching quizzes, please pick one:`
                            : `Tìm thấy ${quizMatches.length} bài trắc nghiệm khớp, bạn chọn giúp mình nhé:`);
                        const quizButtonsHtml = quizMatches.map(q => {
                            const qName = isEn ? (q.en || q.vi || 'Quiz') : (q.vi || q.en || 'Bài Quiz');
                            const safePath = String(q.path || '#').replace(/"/g, '&quot;');
                            const safeName = String(qName).replace(/'/g, "\\'");
                            return `<a href="${safePath}" target="_blank" onclick="trackAcmeAction('VIEW_QUIZ', '${safeName}')" class="text-[11px] font-bold text-slate-700 bg-white border border-slate-200 hover:border-emerald-400 hover:text-emerald-700 px-2.5 py-1.5 rounded-lg shadow-xs transition">${qName}</a>`;
                        }).join('');
                        appendChatbotMessage('bot', `<div class="flex flex-wrap gap-1.5">${quizButtonsHtml}</div>`);
                        renderChatbotQuickChips();
                        return;
                    }
                    // Không tìm thấy bài trắc nghiệm nào khớp -> để câu hỏi rơi tiếp xuống các nhánh bên dưới
                    // (báo cáo/nhân viên/gợi ý chung), tránh cụt luồng hội thoại.
                }

                if (/(bao cao|report)/.test(norm)) {
                    const reportMatches = chatbotFindReportsByDate(rawText);
                    if (reportMatches.length > 0) {
                        const nameOf = (rep) => isEn ? (rep.en || rep.name || 'Training Session') : (rep.vi || rep.name || 'Báo cáo đào tạo');
                        if (reportMatches.length === 1) {
                            const { rep, idx } = reportMatches[0];
                            appendChatbotMessage('bot', isEn
                                ? `Found the training report you're looking for: <b>${nameOf(rep)}</b>.`
                                : `Mình tìm thấy báo cáo đào tạo bạn cần: <b>${nameOf(rep)}</b>.`);
                            appendChatbotMessage('bot', `<button onclick="closeChatbotAndOpenReport(${idx})" class="text-[11px] font-bold text-white bg-gradient-to-r from-cyan-600 to-blue-600 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="folder-open" class="w-3.5 h-3.5"></i> ${isEn ? 'Open Report Folder' : 'Mở Thư Mục Báo Cáo'}</button>`);
                            renderChatbotQuickChips();
                            return;
                        }
                        appendChatbotMessage('bot', isEn
                            ? `Found ${reportMatches.length} reports on that date, please pick one:`
                            : `Tìm thấy ${reportMatches.length} báo cáo vào ngày đó, bạn chọn giúp mình nhé:`);
                        const reportButtonsHtml = reportMatches.map(({ rep, idx }) => `<button onclick="closeChatbotAndOpenReport(${idx})" class="text-[11px] font-bold text-slate-700 bg-white border border-slate-200 hover:border-cyan-400 hover:text-cyan-700 px-2.5 py-1.5 rounded-lg shadow-xs transition">${nameOf(rep)}</button>`).join('');
                        appendChatbotMessage('bot', `<div class="flex flex-wrap gap-1.5">${reportButtonsHtml}</div>`);
                        renderChatbotQuickChips();
                        return;
                    }
                }

                const empMatches = chatbotFindEmployeeMatches(rawText);
                if (empMatches.length === 1) {
                    chatbotAppendEmployeeReply(empMatches[0], norm, isEn);
                    renderChatbotQuickChips();
                    return;
                } else if (empMatches.length > 1) {
                    appendChatbotMessage('bot', isEn ? `Found ${empMatches.length} matching staff, please pick one:` : `Tìm thấy ${empMatches.length} nhân sự khớp, bạn chọn giúp mình nhé:`);
                    const buttonsHtml = empMatches.map(e => {
                        const safeId = String(e.empId || '').replace(/'/g, "\\'");
                        return `<button onclick="closeChatbotAndOpenEmployee('${safeId}')" class="text-[11px] font-bold text-slate-700 bg-white border border-slate-200 hover:border-amber-400 hover:text-amber-700 px-2.5 py-1.5 rounded-lg shadow-xs transition">${e.name} (${e.empId})</button>`;
                    }).join('');
                    appendChatbotMessage('bot', `<div class="flex flex-wrap gap-1.5">${buttonsHtml}</div>`);
                    renderChatbotQuickChips();
                    return;
                }

                appendChatbotMessage('bot', isEn
                    ? `Column 5 - Test &amp; Certification is unlocked ✅ (Quizzes, Training Reports, Skill Lookup, Heatmap, Dashboard, Leaderboard). What would you like to open?`
                    : `Cột 5 - Kiểm Tra &amp; Chứng Nhận đang mở khóa ✅ (Trắc nghiệm, Báo cáo đào tạo, Tra cứu năng lực, Heatmap, Dashboard, Bảng Xếp Hạng). Bạn muốn mở mục nào?`);
                appendChatbotMessage('bot', `<div class="flex flex-wrap gap-1.5">
                    <button onclick="closeChatbotAndOpen('openHeatmapModal')" class="text-[11px] font-bold text-white bg-gradient-to-r from-orange-500 to-rose-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="grid" class="w-3.5 h-3.5"></i> Heatmap</button>
                    <button onclick="closeChatbotAndOpen('openDashboardModal')" class="text-[11px] font-bold text-white bg-gradient-to-r from-cyan-600 to-blue-600 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="layout-dashboard" class="w-3.5 h-3.5"></i> Dashboard</button>
                    <button onclick="closeChatbotAndOpen('openLeaderboardModal')" class="text-[11px] font-bold text-white bg-gradient-to-r from-amber-500 to-yellow-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="trophy" class="w-3.5 h-3.5"></i> ${isEn ? 'Leaderboard' : 'Bảng Xếp Hạng'}</button>
                </div>`);
                renderChatbotQuickChips();
                return;
            }
            // 7. Có gì mới / cập nhật gần đây
            if (/(co gi moi|gi moi|moi nhat|cap nhat|update|whats new|latest)/.test(norm)) {
                const isEnLocal = isEn;
                const latestWi = (typeof pdfFiles !== 'undefined' ? pdfFiles : []).filter(f => f && typeof f === 'object').slice(-3).reverse();
                const latestMedia = (typeof allResources !== 'undefined' ? allResources : []).filter(r => r && typeof r === 'object' && r.name).slice(-2).reverse();
                const esc = (s) => String(s || '').replace(/'/g, "\\'");
                if (latestWi.length === 0 && latestMedia.length === 0) {
                    appendChatbotMessage('bot', isEnLocal ? 'No recent updates found yet.' : 'Hiện chưa có cập nhật mới nào.');
                } else {
                    let html = (isEnLocal ? '<b>📄 Latest Work Instructions:</b><br>' : '<b>📄 Quy trình mới nhất:</b><br>');
                    html += latestWi.map(f => {
                        const title = isEnLocal ? (f.en || f.vi) : (f.vi || f.en);
                        return `<div class="mt-1"><a href="javascript:void(0)" onclick="openDocumentModal('${esc(f.path || '#')}', '${esc(title)}', 'VIEW_WI')" class="text-blue-600 hover:underline font-semibold">• ${title}</a></div>`;
                    }).join('');
                    if (latestMedia.length > 0) {
                        html += (isEnLocal ? '<br><b>🖼️ Latest Media:</b><br>' : '<br><b>🖼️ Media mới:</b><br>');
                        html += latestMedia.map(r => {
                            const action = r.type === 'image'
                                ? `openImageModal('${esc(r.path)}', 'VIEW_INFOGRAPHIC', '${esc(r.name)}')`
                                : `openDocumentModal('${esc(r.path)}', '${esc(r.name)}', 'VIEW_VIDEO')`;
                            return `<div class="mt-1"><a href="javascript:void(0)" onclick="${action}" class="text-blue-600 hover:underline font-semibold">• ${r.name}</a></div>`;
                        }).join('');
                    }
                    appendChatbotMessage('bot', html);
                }
                renderChatbotQuickChips();
                return;
            }
            // 8. Lịch / chương trình huấn luyện tuần này
            if (/(lich huan luyen|huan luyen tuan|chuong trinh huan luyen|training schedule|weekly training|lich dao tao)/.test(norm) || (/training/.test(norm) && /(week|tuan|schedule|lich)/.test(norm))) {
                const isEnLocal = isEn;
                const info = (typeof getTrainingScheduleInfo === 'function') ? getTrainingScheduleInfo() : {};
                const codes = (typeof weeklyTrainingProgram !== 'undefined' && weeklyTrainingProgram && Array.isArray(weeklyTrainingProgram.codes)) ? weeklyTrainingProgram.codes : [];
                const dt = isEnLocal ? (info.dateTimeEn || info.dateTime) : (info.dateTimeVi || info.dateTime);
                const loc = isEnLocal ? (info.locationEn || info.location) : (info.locationVi || info.location);

                let html = isEnLocal ? `<b>📅 This Week's Training Schedule:</b><br>` : `<b>📅 Lịch Huấn Luyện Tuần Này:</b><br>`;
                html += `<div class="mt-1">🕒 ${dt || (isEnLocal ? 'Not scheduled yet' : 'Chưa có lịch')}</div>`;
                if (loc) html += `<div class="mt-0.5">📍 ${loc}</div>`;

                if (codes.length > 0 && typeof _getTtSuggestionTopicsBilingual === 'function') {
                    const topics = _getTtSuggestionTopicsBilingual(codes);
                    const list = (isEnLocal ? topics.en : topics.vi).filter(Boolean);
                    if (list.length > 0) {
                        html += `<br><b>${isEnLocal ? 'Topics:' : 'Nội dung:'}</b><br>` + list.map(t => `• ${t}`).join('<br>');
                    }
                } else {
                    html += `<br>${isEnLocal ? 'No training topics configured yet.' : 'Chưa có nội dung huấn luyện được thiết lập.'}`;
                }

                appendChatbotMessage('bot', html);
                appendChatbotMessage('bot', `<button onclick="closeChatbotAndOpen('openTrainingScheduleModal')" class="text-[11px] font-bold text-white bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="calendar-clock" class="w-3.5 h-3.5"></i> ${isEnLocal ? 'View Full Schedule' : 'Xem Lịch Đầy Đủ'}</button>`);
                renderChatbotQuickChips();
                return;
            }
            // 9. Câu hỏi dạng "làm sao / như thế nào / hướng dẫn cách..." — luôn gợi ý mở Cột 2 Trợ Lý AI để hỏi chi tiết
            if (/(nhu the nao|lam sao|huong dan cach|cach lam|cach thuc hien|quy trinh lam( gi)?|how to|how do i|how can i|how does)/.test(norm)) {
                const howToMatches = chatbotFindDocuments(rawText);
                if (howToMatches.length > 0) {
                    let html = (isEn ? `<b>Found ${howToMatches.length} matching document(s):</b><br>` : `<b>Tìm thấy ${howToMatches.length} tài liệu khớp:</b><br>`);
                    html += howToMatches.map(m => `<div class="mt-1"><a href="javascript:void(0)" onclick="${m.action}" class="text-blue-600 hover:underline font-semibold">• ${m.title}</a></div>`).join('');
                    html += isEn
                        ? `<br><br>For step-by-step detailed guidance, you can also open the <b>3D WI Map (Column 2)</b> — click the zone on the 3D boat and its WI PDF opens beside it.`
                        : `<br><br>Để hỏi chi tiết từng bước, bạn cũng có thể mở <b>Bản Đồ 3D WI (Cột 2)</b> — bấm vào vùng trên tàu 3D để mở PDF quy trình ngay bên cạnh.`;
                    appendChatbotMessage('bot', html);
                } else {
                    const safeText = rawText.replace(/</g, '&lt;');
                    appendChatbotMessage('bot', isEn
                        ? `I couldn't find a specific document for "<b>${safeText}</b>". For detailed step-by-step guidance, please open the <b>3D WI Map (Column 2)</b> — pick the boat, click the zone or search a keyword to find the verified WI.`
                        : `Mình chưa tìm thấy tài liệu cụ thể cho "<b>${safeText}</b>". Để được hướng dẫn chi tiết từng bước, bạn hãy mở <b>Bản Đồ 3D WI (Cột 2)</b> — chọn tàu, bấm vùng trên mô hình hoặc gõ từ khoá để tìm đúng quy trình nhé.`);
                }
                appendChatbotMessage('bot', `<button onclick="closeChatbotAndScrollToAi()" class="text-[11px] font-bold text-white bg-gradient-to-r from-indigo-600 to-cyan-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="bot" class="w-3.5 h-3.5"></i> ${isEn ? 'Go to 3D WI Map' : 'Đi Đến Bản Đồ 3D WI'}</button>`);
                renderChatbotQuickChips();
                return;
            }
            // 10. Tìm nhân viên theo tên (kể cả khi không có từ khóa Cột 5 — VD: "Mr Ha", "Hà", "Nguyen Van An")
            // Kiểm tra trước: nếu đang bật Chế độ Xưởng thì chặn — thông tin cá nhân thuộc Cột 5
            const _empSearchLocked = typeof isFactoryMode !== 'undefined' ? isFactoryMode : true;
            const globalEmpMatches = chatbotFindEmployeeMatches(rawText);
            if (globalEmpMatches.length > 0 && _empSearchLocked) {
                appendChatbotMessage('bot', isEn
                    ? `Employee profile and skill data belong to <b>Column 5 - Test &amp; Certification</b>, which is currently hidden because <b>Factory Mode</b> is ON 🔒.<br><br>A Manager/Admin account must sign in: click the <b>"Factory Mode"</b> button at the top-left header and enter valid credentials.`
                    : `Thông tin hồ sơ và năng lực nhân viên thuộc <b>Cột 5 - Kiểm Tra &amp; Chứng Nhận</b>, đang bị ẩn vì màn hình đang bật <b>Chế độ Xưởng</b> 🔒.<br><br>Cần tài khoản Quản lý/Admin đăng nhập: bấm nút <b>"Tắt chế độ Xưởng"</b> ở góc trên bên trái header rồi nhập tài khoản được cấp để mở khóa nhé.`);
                appendChatbotMessage('bot', `<button onclick="closeChatbotAndOpenFactoryLogin()" class="text-[11px] font-bold text-white bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition inline-flex items-center gap-1"><i data-lucide="unlock" class="w-3.5 h-3.5"></i> ${isEn ? 'Open Login' : 'Mở Đăng Nhập'}</button>`);
                renderChatbotQuickChips();
                return;
            }
            if (globalEmpMatches.length === 1) {
                chatbotAppendEmployeeReply(globalEmpMatches[0], norm, isEn);
                renderChatbotQuickChips();
                return;
            } else if (globalEmpMatches.length > 1) {
                appendChatbotMessage('bot', isEn ? `Found ${globalEmpMatches.length} matching staff, please pick one:` : `Tìm thấy ${globalEmpMatches.length} nhân sự khớp, bạn chọn giúp mình nhé:`);
                const globalButtonsHtml = globalEmpMatches.map(e => {
                    const safeId = String(e.empId || '').replace(/'/g, "\\'");
                    return `<button onclick="closeChatbotAndOpenEmployee('${safeId}')" class="text-[11px] font-bold text-slate-700 bg-white border border-slate-200 hover:border-amber-400 hover:text-amber-700 px-2.5 py-1.5 rounded-lg shadow-xs transition">${e.name} (${e.empId})</button>`;
                }).join('');
                appendChatbotMessage('bot', `<div class="flex flex-wrap gap-1.5">${globalButtonsHtml}</div>`);
                renderChatbotQuickChips();
                return;
            }

            // 11. Mặc định: thử tìm tài liệu khớp với câu hỏi
            const matches = chatbotFindDocuments(rawText);
            if (matches.length > 0) {
                let html = (isEn ? `<b>Found ${matches.length} matching item(s):</b><br>` : `<b>Tìm thấy ${matches.length} kết quả:</b><br>`);
                html += matches.map(m => `<div class="mt-1"><a href="javascript:void(0)" onclick="${m.action}" class="text-blue-600 hover:underline font-semibold">• ${m.title}</a></div>`).join('');
                appendChatbotMessage('bot', html);
            } else {
                const safeText = rawText.replace(/</g, '&lt;');
                appendChatbotMessage('bot', isEn
                    ? `I couldn't find anything matching "<b>${safeText}</b>". Try a shorter keyword, or pick a suggestion below 👇`
                    : `Mình chưa tìm thấy nội dung nào khớp với "<b>${safeText}</b>". Bạn thử gõ từ khóa ngắn hơn, hoặc chọn gợi ý bên dưới nhé 👇`);
            }
            renderChatbotQuickChips();
        }

        // Đóng khung chat rồi mở modal tương ứng, để không bị 2 lớp popup chồng nhau
        function closeChatbotAndOpen(fnName) {
            toggleChatbotWidget(false);
            setTimeout(() => { if (typeof window[fnName] === 'function') window[fnName](); }, 200);
        }

        // Đóng khung chat rồi cuộn tới Cột 2 - Trợ Lý AI và làm nổi bật tạm thời để người dùng dễ nhận ra
        function closeChatbotAndScrollToAi() {
            toggleChatbotWidget(false);
            setTimeout(() => {
                const el = document.getElementById('col2Map3d');
                if (!el) return;
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.classList.add('ring-4', 'ring-cyan-400', 'ring-offset-2');
                setTimeout(() => el.classList.remove('ring-4', 'ring-cyan-400', 'ring-offset-2'), 2200);
            }, 250);
        }

        // Đóng khung chat rồi cuộn tới ô tìm kiếm Cột 1 và làm nổi bật tạm thời để người dùng dễ nhận ra
        function closeChatbotAndFocusSearch() {
            toggleChatbotWidget(false);
            setTimeout(() => {
                const input = document.getElementById('searchInput');
                if (!input) return;
                const wrapper = input.closest('div') || input;
                wrapper.scrollIntoView({ behavior: 'smooth', block: 'center' });
                wrapper.classList.add('ring-4', 'ring-cyan-400', 'ring-offset-2', 'rounded-lg');
                input.focus();
                setTimeout(() => wrapper.classList.remove('ring-4', 'ring-cyan-400', 'ring-offset-2', 'rounded-lg'), 2200);
            }, 250);
        }

        // Đóng khung chat rồi gọi toggleFactoryMode(): nếu chưa đăng nhập sẽ hiện bảng đăng nhập như bình thường;
        // nếu đã có sẵn phiên Admin (Chế độ Xưởng tự tắt trong im lặng) thì cuộn tới Cột 5 và làm nổi viền vàng
        // để người dùng thấy rõ ràng là đã mở khóa thành công, tránh cảm giác "bấm không có gì xảy ra".
        function closeChatbotAndOpenFactoryLogin() {
            toggleChatbotWidget(false);
            setTimeout(() => {
                const wasFactoryMode = (typeof isFactoryMode !== 'undefined') ? isFactoryMode : true;
                if (typeof toggleFactoryMode === 'function') toggleFactoryMode();
                setTimeout(() => {
                    const nowFactoryMode = (typeof isFactoryMode !== 'undefined') ? isFactoryMode : true;
                    if (wasFactoryMode && !nowFactoryMode) {
                        const el = document.getElementById('col5TestCert');
                        if (!el) return;
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        el.classList.add('ring-4', 'ring-amber-400', 'ring-offset-2');
                        setTimeout(() => el.classList.remove('ring-4', 'ring-amber-400', 'ring-offset-2'), 2200);
                    }
                }, 150);
            }, 250);
        }

        // HÀM TẠO THẺ VÀ IN MÃ QR CODE RIÊNG BIỆT DÁN CÔNG TRƯỜNG
        function printQRCode() {
            // 1. Lấy dữ liệu từ giao diện
            const qrSrc = document.getElementById('det-emp-qr').src;
            const empName = document.getElementById('det-emp-name').innerText;
            const empId = document.getElementById('det-emp-id').innerText;
            const dept = document.getElementById('det-emp-dept').innerText;

            // THÊM MỚI: Lấy Avatar và Line
            const avatarSrc = document.getElementById('det-emp-avatar').src;
            const lineName = document.getElementById('det-emp-line').innerText;

            // 2. Tạo cửa sổ in và đẩy nội dung vào
            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <html>
                <head>
                    <title>In mã QR - ${empName}</title>
                    <style>
                        @media print { @page { margin: 0; } }
                        body { display: flex; justify-content: center; align-items: flex-start; padding-top: 40px; height: 100vh; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; background: #fff; }
                        .card { border: 3px solid #0055b8; padding: 20px 20px; text-align: center; border-radius: 16px; width: 290px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); position: relative; }
                        .logo { height: 30px; margin-bottom: 15px; }
                        
                        /* CSS CHO AVATAR MỚI THÊM */
                        .avatar-container { margin: 0 auto 12px auto; width: 80px; height: 80px; border-radius: 50%; border: 3px solid #0ea5e9; padding: 2px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
                        .avatar { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
                        
                        h2 { margin: 0; font-size: 20px; color: #1e293b; text-transform: uppercase; font-weight: 900; line-height: 1.2; }
                        p.id { margin: 6px 0 0 0; font-size: 15px; font-weight: bold; color: #0055b8; }
                        p.dept-line { margin: 4px 0 0 0; font-size: 13px; font-weight: 600; color: #475569; line-height: 1.4; }
                        
                        img.qr { width: 190px; height: 190px; margin: 15px 0; border: 1px solid #ddd; border-radius: 8px; padding: 5px; }
                        p.hint { font-size: 11px; margin-top: 10px; font-weight: bold; color: #ef4444; background: #fef2f2; padding: 8px; border-radius: 6px; border: 1px dashed #f87171;}
                        
                        @media print { 
                            body { padding-top: 0; }
                            .card { box-shadow: none; border: 2px solid #000; break-inside: avoid; } 
                            .avatar-container { border-color: #000; }
                        }
                    </style>
                </head>
                <body>
                    <div class="card">
                        <!-- Logo Công ty -->
                        <img src="img/logo-acme-catamarans.png" class="logo" alt="Logo">
                        
                        <!-- THÊM MỚI: Khung chứa Avatar -->
                        <div class="avatar-container">
                            <img src="${avatarSrc}" class="avatar" alt="Avatar">
                        </div>

                        <!-- Thông tin cá nhân -->
                        <h2>${empName}</h2>
                        <p class="id">ID: ${empId}</p>
                        
                        <!-- THÊM MỚI: Gộp Dept và Line vào một khối -->
                        <p class="dept-line">
                            Dept: ${dept}<br>
                            Line: ${lineName}
                        </p>
                        
                        <!-- Mã QR -->
                        <img src="${qrSrc}" class="qr" onload="setTimeout(function(){ window.print(); window.close(); }, 800);" />
                        <p class="hint">QUÉT ĐỂ XEM HỒ SƠ NĂNG LỰC<br>(SCAN TO VIEW SKILL PROFILE)</p>
                    </div>
                </body>
                </html>
            `);
            printWindow.document.close();
        }

