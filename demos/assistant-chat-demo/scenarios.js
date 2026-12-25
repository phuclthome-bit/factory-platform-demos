/* ===========================================================================
   Kịch bản demo cho Zalo Bot – dữ liệu MẪU (hư cấu), mô phỏng đúng cách bot trả lời.
   Cú pháp tin của bot:  "# Tiêu đề"  |  "**đậm**"  |  "• gạch đầu dòng"  |  "> chữ nhỏ"
                         "[img:chú thích]" ảnh  |  "[file:tên.xlsx]" tệp  |  "[qr]" mã QR
   Mỗi kịch bản: { id, cat, mod, cmd, tags, t:{vi,en}, d:{vi,en}, who:{vi,en}, chat:{vi:[[me|bot|sys, text],..], en:[..]} }
   =========================================================================== */
const L = (a) => a.join("\n");

const CATS = [
  { id: "know",  icon: "graduation-cap", c: "#34d399", t: { vi: "Huấn luyện & Nhân sự", en: "Training & People" } },
  { id: "erp",   icon: "package",        c: "#22d3ee", t: { vi: "ERP – Part, Mua hàng, Kho", en: "ERP – Parts, Purchasing, Stock" } },
  { id: "ai",    icon: "sparkles",       c: "#a78bfa", t: { vi: "Trợ lý AI (hỏi tự nhiên)", en: "AI Assistant (ask naturally)" } },
  { id: "cid",   icon: "git-pull-request", c: "#fbbf24", t: { vi: "CID – Yêu cầu thay đổi (CR)", en: "CID – Change Requests" } },
  { id: "sys",   icon: "server",         c: "#60a5fa", t: { vi: "Máy chủ & Thống kê", en: "Server & Statistics" } },
  { id: "base",  icon: "settings-2",     c: "#9ca3af", t: { vi: "Phân quyền & Tiện ích", en: "Access & Utilities" } },
];

const SC = [];
const add = (o) => SC.push(o);

/* ───────────────────────── HUẤN LUYỆN & NHÂN SỰ ───────────────────────── */
add({ id: "nv", cat: "know", mod: "acme", cmd: "/nv 9001", tags: "nhan vien ho so chung chi diem employee profile certificate score",
  t: { vi: "Hồ sơ nhân viên", en: "Employee profile" },
  d: { vi: "Tra theo mã NV hoặc tên: điểm lý thuyết/thực hành, chứng chỉ, ngày hết hạn, kèm mã QR mở hồ sơ trên web.", en: "Look up by employee ID or name: theory/practical scores, certificates, expiry dates, plus a QR code that opens the profile on the web." },
  who: { vi: "Quyền Acme Marine", en: "Acme Marine access" },
  chat: {
    vi: [["me", "/nv 9001"], ["bot", L(["# 👤 HỒ SƠ NHÂN VIÊN", "**Nguyễn Văn A** • Mã NV **9001**", "🏢 Gelcoat • Công nhân", "", "# 🎓 KỸ NĂNG & CHỨNG CHỈ (3)", "• ✅ **Sửa Chữa Gelcoat** — LT 10 | TH 9 → **9.5**", "   📅 Đạt 02/10/2026 • Hết hạn 02/04/2027 (còn 178 ngày)", "• ✅ **Sử Dụng Duralac** — LT 9 | TH 8 → **8.5**", "   📅 Đạt 18/09/2026 • Hết hạn 18/03/2027", "• 🟠 **Dán Sợi Thứ Cấp** — LT 8 | TH 7 → **7.5** (Thợ Phụ)", "", "[qr]", "> Quét mã QR để mở hồ sơ đầy đủ trên Knowledge"])]],
    en: [["me", "/nv 9001"], ["bot", L(["# 👤 EMPLOYEE PROFILE", "**Nguyen Van A** • ID **9001**", "🏢 Gelcoat • Worker", "", "# 🎓 SKILLS & CERTIFICATES (3)", "• ✅ **Gelcoat Repair** — Theory 10 | Practical 9 → **9.5**", "   📅 Passed 02/10/2026 • Expires 02/04/2027 (178 days left)", "• ✅ **Duralac Application** — Theory 9 | Practical 8 → **8.5**", "   📅 Passed 18/09/2026 • Expires 18/03/2027", "• 🟠 **Secondary Bonding** — Theory 8 | Practical 7 → **7.5** (Assistant)", "", "[qr]", "> Scan the QR code to open the full profile on Knowledge"])]] } });

add({ id: "nv2", cat: "know", mod: "acme", cmd: "/nv an", tags: "tim ten nhieu nguoi search name",
  t: { vi: "Tìm nhân viên theo tên", en: "Find an employee by name" },
  d: { vi: "Gõ một phần tên (không cần dấu). Nhiều người khớp thì bot liệt kê để bạn chọn.", en: "Type part of a name (accents optional). If several people match, the bot lists them so you can pick." },
  who: { vi: "Quyền Acme Marine", en: "Acme Marine access" },
  chat: {
    vi: [["me", "/nv an"], ["bot", L(["# 🔍 3 NGƯỜI KHỚP \"an\"", "1. **Nguyễn Văn A** | 9001 | Gelcoat", "2. **Trần Thị Ân** | 9014 | Fit Out 2", "3. **Bùi Văn H** | 9027 | Lamination", "", "👉 Gõ /nv 9001 để xem hồ sơ"])]],
    en: [["me", "/nv an"], ["bot", L(["# 🔍 3 PEOPLE MATCH \"an\"", "1. **Nguyen Van A** | 9001 | Gelcoat", "2. **Tran Thi I** | 9014 | Fit Out 2", "3. **Bui Van H** | 9027 | Lamination", "", "👉 Send /nv 9001 to open the profile"])]] } });

add({ id: "wi", cat: "know", mod: "acme", cmd: "/wi gelcoat", tags: "quy trinh huong dan cong viec wi gwi sop procedure work instruction",
  t: { vi: "Quy trình / Hướng dẫn công việc", en: "Procedures / Work instructions" },
  d: { vi: "Tìm GWI/WI/SOP theo mã hoặc từ khoá; trả tên tiếng Việt + Anh và link mở tài liệu.", en: "Find GWI/WI/SOP by code or keyword; returns Vietnamese + English names and a link to the document." },
  who: { vi: "Quyền Acme Marine", en: "Acme Marine access" },
  chat: {
    vi: [["me", "/wi gelcoat"], ["bot", L(["# 📄 QUY TRÌNH (1 kết quả cho \"gelcoat\")", "📄 **GWI-005 Sửa Chữa Gelcoat**", "   GWI-005 Gelcoat Repair", "   🔗 https://…sharepoint.com/…/GWI-005", "> (Link SharePoint: mở bằng mạng công ty / tài khoản công ty)"])]],
    en: [["me", "/wi gelcoat"], ["bot", L(["# 📄 PROCEDURES (1 result for \"gelcoat\")", "📄 **GWI-005 Gelcoat Repair**", "   GWI-005 Sửa Chữa Gelcoat", "   🔗 https://…sharepoint.com/…/GWI-005", "> (SharePoint link: open with the company network / company account)"])]] } });

add({ id: "baocao", cat: "know", mod: "acme", cmd: "/baocao 02/10", tags: "bao cao dao tao video ket qua kiem tra report training video",
  t: { vi: "Báo cáo đào tạo & video buổi học", en: "Training reports & session video" },
  d: { vi: "Báo cáo từng buổi: nội dung, kết quả kiểm tra, link video YouTube; gõ đúng ngày thì kèm tóm tắt điểm.", en: "Per-session report: content, test results, YouTube video link; give an exact date to also get a score summary." },
  who: { vi: "Quyền Acme Marine", en: "Acme Marine access" },
  chat: {
    vi: [["me", "/baocao 02/10"], ["bot", L(["# 📑 BÁO CÁO ĐÀO TẠO 02/10/2026", "📚 **GWI-005 Sửa Chữa Gelcoat**", "👥 Sĩ số 9 • Đạt 9/9 • Điểm TB 9.1", "🎬 Video: https://youtu.be/xxxxxxxxxxx", "", "👉 Bảng điểm đầy đủ: /tongket 02/10"])]],
    en: [["me", "/report 02/10"], ["bot", L(["# 📑 TRAINING REPORT 02/10/2026", "📚 **GWI-005 Gelcoat Repair**", "👥 Attendees 9 • Passed 9/9 • Avg score 9.1", "🎬 Video: https://youtu.be/xxxxxxxxxxx", "", "👉 Full score table: /summary 02/10"])]] } });

add({ id: "tongket", cat: "know", mod: "acme", cmd: "/tongket 02/10", tags: "tong ket lop bang diem diem 10 summary class score",
  t: { vi: "Tổng kết lớp / bảng điểm", en: "Class summary / scores" },
  d: { vi: "Bảng điểm cả lớp, xếp hạng, người đạt điểm 10, người vắng.", en: "Whole-class score table, ranking, perfect-10 achievers, absentees." },
  who: { vi: "Quyền Acme Marine", en: "Acme Marine access" },
  chat: {
    vi: [["me", "/tongket 02/10"], ["bot", L(["# 📊 TỔNG KẾT LỚP 02/10/2026", "📚 GWI-005 Sửa Chữa Gelcoat • 👥 9 người", "", "# 🏆 XẾP HẠNG", "• 🥇 **Nguyễn Văn A** (9001) — 10 | 10 → **10**", "• 🥈 **Trần Văn B** (9033) — 10 | 9 → **9.5**", "• 🥉 **Hoàng Thị E** (9040) — 9 | 9 → **9**", "", "📌 Đạt điểm 10: 1 người • Vắng: 0", "> Điểm TB lớp 9.1"])]],
    en: [["me", "/summary 02/10"], ["bot", L(["# 📊 CLASS SUMMARY 02/10/2026", "📚 GWI-005 Gelcoat Repair • 👥 9 people", "", "# 🏆 RANKING", "• 🥇 **Nguyen Van A** (9001) — 10 | 10 → **10**", "• 🥈 **Tran Van B** (9033) — 10 | 9 → **9.5**", "• 🥉 **Hoang Thi E** (9040) — 9 | 9 → **9**", "", "📌 Perfect 10: 1 person • Absent: 0", "> Class average 9.1"])]] } });

add({ id: "lich", cat: "know", mod: "acme", cmd: "/lich", tags: "lich huan luyen 7 ngay schedule training",
  t: { vi: "Lịch huấn luyện 7 ngày tới", en: "Training schedule – next 7 days" },
  d: { vi: "Các buổi sắp tới: giờ, địa điểm, nội dung, danh sách tham dự. Buổi hôm nay được đánh dấu.", en: "Upcoming sessions: time, place, content, attendee list. Today's session is highlighted." },
  who: { vi: "Quyền Acme Marine", en: "Acme Marine access" },
  chat: {
    vi: [["me", "/lich"], ["bot", L(["# 📅 LỊCH HUẤN LUYỆN 7 NGÀY TỚI", "📅 **06/10/2026 (Thứ Ba) • HÔM NAY**", "⏰ 16:00 - 17:20 • 📍 Phòng Huấn Luyện - Site B", "📚 GWI-005 Sửa Chữa Gelcoat", "👥 10 người: Nguyễn Văn A, Trần Văn B, Hoàng Thị E…", "", "📅 **08/10/2026 (Thứ Năm)**", "⏰ 16:00 - 17:20 • 📍 Phòng Huấn Luyện - Site B", "📚 Sử Dụng Duralac • 👥 8 người"])]],
    en: [["me", "/schedule"], ["bot", L(["# 📅 TRAINING SCHEDULE — NEXT 7 DAYS", "📅 **06/10/2026 (Tue) • TODAY**", "⏰ 16:00 - 17:20 • 📍 Site B - Training Room", "📚 GWI-005 Gelcoat Repair", "👥 10 people: Nguyen Van A, Tran Van B, Hoang Thi E…", "", "📅 **08/10/2026 (Thu)**", "⏰ 16:00 - 17:20 • 📍 Site B - Training Room", "📚 Duralac Application • 👥 8 people"])]] } });

add({ id: "lophoc", cat: "know", mod: "acme", cmd: "/lophoc duralac", tags: "lop hoc lich su khoa class history course",
  t: { vi: "Lịch sử lớp học", en: "Class history" },
  d: { vi: "Tìm các lớp đã qua / sắp tới theo tên khoá hoặc mã.", en: "Find past/upcoming classes by course name or code." },
  who: { vi: "Quyền Acme Marine", en: "Acme Marine access" },
  chat: {
    vi: [["me", "/lophoc duralac"], ["bot", L(["# 📚 LỚP HỌC \"duralac\" (3)", "• ✅ 18/09/2026 — Sử Dụng Duralac • 8 người", "• ✅ 02/09/2026 — Sử Dụng Duralac • 7 người", "• 📅 08/10/2026 — Sử Dụng Duralac • 8 người (sắp tới)", "", "👉 /tongket 18/09 xem bảng điểm • /baocao 18/09 xem báo cáo"])]],
    en: [["me", "/classes duralac"], ["bot", L(["# 📚 CLASSES \"duralac\" (3)", "• ✅ 18/09/2026 — Duralac Application • 8 people", "• ✅ 02/09/2026 — Duralac Application • 7 people", "• 📅 08/10/2026 — Duralac Application • 8 people (upcoming)", "", "👉 /summary 18/09 for scores • /report 18/09 for the report"])]] } });

add({ id: "hethan", cat: "know", mod: "acme", cmd: "/hethan gelcoat", tags: "het han chung chi sap het han excel expiry certificate",
  t: { vi: "Chứng chỉ sắp hết hạn (+ Excel)", en: "Expiring certificates (+ Excel)" },
  d: { vi: "Toàn xưởng hoặc theo bộ phận; hiển thị 15 dòng đầu, kèm file Excel đầy đủ để in/nhắc việc.", en: "Plant-wide or by department; first 15 rows plus a full Excel file to print or follow up." },
  who: { vi: "Quyền Acme Marine", en: "Acme Marine access" },
  chat: {
    vi: [["me", "/hethan gelcoat"], ["bot", L(["# ⏳ CHỨNG CHỈ SẮP HẾT HẠN — Gelcoat (4)", "• 🔴 **Phạm Văn D** (9901) — Sửa Gelcoat • còn **12 ngày** (18/10)", "• 🟠 **Vũ Văn F** (9902) — Sửa Gelcoat • còn **35 ngày**", "• 🟠 **Đặng Văn G** (9903) — Duralac • còn **41 ngày**", "• 🟡 **Ngô Văn K** (9005) — Dán sợi • còn **58 ngày**", "[file:chung-chi-sap-het-han.xlsx]"])]],
    en: [["me", "/certexpiry gelcoat"], ["bot", L(["# ⏳ CERTIFICATES EXPIRING SOON — Gelcoat (4)", "• 🔴 **Alex Moreno** (9901) — Gelcoat Repair • **12 days** left (18/10)", "• 🟠 **Sam Ortega** (9902) — Gelcoat Repair • **35 days** left", "• 🟠 **Chris Lang** (9903) — Duralac • **41 days** left", "• 🟡 **Danh Van K** (9005) — Bonding • **58 days** left", "[file:expiring-certificates.xlsx]"])]] } });

/* ───────────────────────── ERP ───────────────────────── */
add({ id: "part", cat: "erp", mod: "erp", cmd: "/part 28542", tags: "part ma tra cuu ton kho gia anh ban ve link part lookup stock price photo drawing",
  t: { vi: "Tra cứu part (kèm ảnh / bản vẽ / link)", en: "Part lookup (with photo / drawing / link)" },
  d: { vi: "Giá, cost, tồn kho, đang đặt, nhu cầu, net, bin. Kèm ảnh part trong hệ thống; không có ảnh thì gửi bản vẽ PDF (bản REV mới nhất trước) hoặc link tài liệu.", en: "Price, cost, stock, on order, demand, net, bin. Sends the part photo from the system; if none, the PDF drawing (latest REV first) or the document link." },
  who: { vi: "Quyền ERP (đầy đủ)", en: "ERP access (full)" },
  chat: {
    vi: [["me", "/part 28542"], ["bot", L(["# 📦 28542 — HEATER EXHAUST CONNECTOR", "🏷 Product line RM • 🟢 Active", "", "# 💲 GIÁ", "List price: 0 • Cost: **100.0000** (mẫu)", "", "# 📊 SỐ LƯỢNG", "Tồn kho: **0 ST** • Nhu cầu: 7,00", "Net: **-7,00** ⚠️ THIẾU", "Đang đặt: PO 7 | WO 0", "📍 Bin: LSS1-1 • Lead time 75 ngày", "", "🔗 Chi tiết trên web: https://intranet.example.com/parts/28542"]), ], ["bot", L(["📐 Part 28542 chưa có ảnh nhưng có 2 bản vẽ: 28542 -REV2.PDF, 28542.PDF — bản mới nhất (REV cao nhất) gửi trước", "[file:28542_-REV2.pdf]", "[file:28542.pdf]"])]],
    en: [["me", "/part 28542"], ["bot", L(["# 📦 28542 — HEATER EXHAUST CONNECTOR", "🏷 Product line RM • 🟢 Active", "", "# 💲 PRICE", "List price: 0 • Cost: **100.0000** (sample)", "", "# 📊 QUANTITY", "On hand: **0 ST** • Requirements: 7.00", "Net: **-7.00** ⚠️ SHORT", "On order: PO 7 | WO 0", "📍 Bin: LSS1-1 • Lead time 75 days", "", "🔗 Details on the web: https://intranet.example.com/parts/28542"])], ["bot", L(["📐 Part 28542 has no photo but 2 drawings: 28542 -REV2.PDF, 28542.PDF — the latest revision is sent first", "[file:28542_-REV2.pdf]", "[file:28542.pdf]"])]] } });

add({ id: "part2", cat: "erp", mod: "erp", cmd: "/part cleaner", tags: "tim part tu khoa search keyword nhieu ket qua",
  t: { vi: "Tìm part theo từ khoá", en: "Search parts by keyword" },
  d: { vi: "Gõ tên/loại vật tư; nhiều kết quả thì liệt kê mã + mô tả để chọn, một kết quả thì hiện thẻ chi tiết + ảnh.", en: "Type a material name/type; several matches are listed with codes and descriptions, a single match shows the detail card + photo." },
  who: { vi: "Quyền ERP (đầy đủ)", en: "ERP access (full)" },
  chat: {
    vi: [["me", "/part cleaner"], ["bot", L(["# 🔍 4 part khớp \"cleaner\"", "1. **28676** — THREAD CLEANER", "2. **10521** — CLEANER AND DEGREASER", "3. **11948** — GLASS CLEANER 1L", "4. **31200** — PANEL CLEANER SPRAY", "", "👉 Gõ /part 28676 để xem chi tiết"])]],
    en: [["me", "/part cleaner"], ["bot", L(["# 🔍 4 parts match \"cleaner\"", "1. **28676** — THREAD CLEANER", "2. **10521** — CLEANER AND DEGREASER", "3. **11948** — GLASS CLEANER 1L", "4. **31200** — PANEL CLEANER SPRAY", "", "👉 Send /part 28676 for details"])]] } });

add({ id: "erplite", cat: "erp", mod: "erplite", cmd: "/ma 28542", tags: "ma co ban cong nhan nhom truong khong gia erplite basic worker no price",
  t: { vi: "Tra part cơ bản (không có giá)", en: "Basic part lookup (no price)" },
  d: { vi: "Dành cho công nhân/nhóm trưởng/quản đốc: tồn kho, vị trí kệ, tình trạng — KHÔNG hiển thị giá/cost, kể cả khi hỏi AI.", en: "For workers/team leaders/foremen: stock, shelf location, status — NO price/cost, even through the AI." },
  who: { vi: "Quyền ERP cơ bản", en: "Basic ERP access" },
  chat: {
    vi: [["me", "/ma 28542"], ["bot", L(["# 📦 28542 — HEATER EXHAUST CONNECTOR", "🟢 Active", "# 📊 TỒN KHO", "Tồn kho: **0 ST** • Đang đặt: PO 7", "📍 Vị trí kệ (bin): **LSS1-1**", "> Quyền của bạn không xem giá/cost."]), ], ["me", "giá part này bao nhiêu?"], ["bot", "Tài khoản của bạn chỉ có quyền tra part cơ bản nên mình không có thông tin giá. Bạn cần giá thì liên hệ bộ phận Mua hàng hoặc admin."]],
    en: [["me", "/ma 28542"], ["bot", L(["# 📦 28542 — HEATER EXHAUST CONNECTOR", "🟢 Active", "# 📊 STOCK", "On hand: **0 ST** • On order: PO 7", "📍 Shelf location (bin): **LSS1-1**", "> Your access does not include price/cost."])], ["me", "how much is this part?"], ["bot", "Your account only has basic part lookup, so I have no price information. Please ask Purchasing or the admin."]] } });

add({ id: "bom", cat: "erp", mod: "erp", cmd: "/bom 1370-21-06", tags: "bom router cum lap assembly cost",
  t: { vi: "BOM / Router (có giá cost)", en: "BOM / Router (with cost)" },
  d: { vi: "Cấu trúc BOM của một mã cụm: từng dòng, số lượng, nguồn, cost; xuất Excel. Nếu cổng cost không truy cập được, bot tự dùng bản BOM không có cost và báo rõ.", en: "BOM structure of an assembly: lines, quantity, source, cost; Excel export. If the cost source is unavailable the bot falls back to a no-cost BOM and says so." },
  who: { vi: "Quyền ERP (đầy đủ)", en: "ERP access (full)" },
  chat: {
    vi: [["me", "/bom 1370-21-06"], ["bot", L(["# 🧩 BOM 1370-21-06 — GREY WATER TANK SYSTEM", "Gói tuỳ chọn hệ thống • 9 dòng", "• 10 | **40211** TANK FITTING 1\" • SL 2 • M • cost 12.50", "• 20 | **40219** HOSE 1\" X 3M • SL 1 • M • cost 18.00", "• 30 | **14137** AFT WASTE TANK 31 GAL • SL 1 • M • cost 210.00", "… (xem đủ trong file)", "💲 Tổng cost: **1,240.00** (mẫu)", "[file:BOM-1370-21-06.xlsx]"])]],
    en: [["me", "/bom 1370-21-06"], ["bot", L(["# 🧩 BOM 1370-21-06 — GREY WATER TANK SYSTEM", "Optional system package • 9 lines", "• 10 | **40211** TANK FITTING 1\" • Qty 2 • M • cost 12.50", "• 20 | **40219** HOSE 1\" X 3M • Qty 1 • M • cost 18.00", "• 30 | **14137** AFT WASTE TANK 31 GAL • Qty 1 • M • cost 210.00", "… (see the full file)", "💲 Total cost: **1,240.00** (sample)", "[file:BOM-1370-21-06.xlsx]"])]] } });

add({ id: "whereused", cat: "erp", mod: "erp", cmd: "/whereused 28542", tags: "dung o dau where used bom cha parent assembly",
  t: { vi: "Part dùng ở đâu (where-used)", en: "Where a part is used" },
  d: { vi: "Các BOM/cụm cha có chứa part này, kèm số lượng; dùng để biết part ảnh hưởng đến model nào.", en: "Parent BOMs/assemblies containing this part, with quantities — shows which models are affected." },
  who: { vi: "Quyền ERP (cả ERP cơ bản)", en: "ERP access (incl. basic)" },
  chat: {
    vi: [["me", "/whereused 28542"], ["bot", L(["# 🔗 28542 DÙNG Ở 6 BOM", "• **1370-14-05** — HEATER INSTALL KIT • SL 1", "• **1370-14-06** — HEATER INSTALL KIT (2 CABIN) • SL 1", "• **1260-14-02** — WEBASTO PREP • SL 1", "• …", "> Hiển thị 15 dòng đầu."])]],
    en: [["me", "/whereused 28542"], ["bot", L(["# 🔗 28542 USED IN 6 BOMs", "• **1370-14-05** — HEATER INSTALL KIT • Qty 1", "• **1370-14-06** — HEATER INSTALL KIT (2 CABIN) • Qty 1", "• **1260-14-02** — WEBASTO PREP • Qty 1", "• …", "> First 15 rows shown."])]] } });

add({ id: "po", cat: "erp", mod: "erp", cmd: "/po 0076861", tags: "don mua hang po purchase order nha cung cap",
  t: { vi: "Đơn mua hàng (PO)", en: "Purchase order (PO)" },
  d: { vi: "Nhà cung cấp, ngày đặt/giao, từng dòng, tổng tiền.", en: "Vendor, order/due dates, each line, total amount." },
  who: { vi: "Quyền ERP (đầy đủ)", en: "ERP access (full)" },
  chat: {
    vi: [["me", "/po 0076861"], ["bot", L(["# 🧾 PO 0076861 — CTY ABC (mẫu)", "📅 Đặt 30/09/2026 • ETA **09/10/2026**", "• Dòng 10 | **28542** HEATER EXHAUST CONNECTOR • SL 7 ST • 100.00", "💲 Tổng: **700.00**", "🟡 Đang mở: 7/7 ST chưa nhận"])]],
    en: [["me", "/po 0076861"], ["bot", L(["# 🧾 PO 0076861 — ABC Co. (sample)", "📅 Ordered 30/09/2026 • ETA **09/10/2026**", "• Line 10 | **28542** HEATER EXHAUST CONNECTOR • Qty 7 ST • 100.00", "💲 Total: **700.00**", "🟡 Open: 7/7 ST not received"])]] } });

add({ id: "lichsupo", cat: "erp", mod: "erp", cmd: "/lichsupo 28542", tags: "lich su mua part purchase history gia",
  t: { vi: "Lịch sử mua của part", en: "Part purchase history" },
  d: { vi: "Các lần đặt mua gần nhất: nhà cung cấp, số lượng, đã nhận/còn mở, giá.", en: "Latest purchases: vendor, quantity, received/open, price." },
  who: { vi: "Quyền ERP (đầy đủ)", en: "ERP access (full)" },
  chat: {
    vi: [["me", "/lichsupo 28542"], ["bot", L(["# 📜 LỊCH SỬ MUA 28542 — 18 PO (2 đang mở)", "• 🟡 **AM-4410-10** 30/09/2026 • 7 ST • 100.00 • Đang mở", "• ✅ **AM-4388-30** 12/08/2026 • 5 ST • 98.50", "• ✅ **AM-4352-10** 03/06/2026 • 10 ST • 97.00"])]],
    en: [["me", "/pohistory 28542"], ["bot", L(["# 📜 PURCHASE HISTORY 28542 — 18 POs (2 open)", "• 🟡 **AM-4410-10** 30/09/2026 • 7 ST • 100.00 • Open", "• ✅ **AM-4388-30** 12/08/2026 • 5 ST • 98.50", "• ✅ **AM-4352-10** 03/06/2026 • 10 ST • 97.00"])]] } });

add({ id: "baogia", cat: "erp", mod: "erp", cmd: "/baogia 28542", tags: "bao gia nha cung cap quote vendor",
  t: { vi: "Báo giá nhà cung cấp", en: "Supplier quotes" },
  d: { vi: "Giá theo mức số lượng, lead time, ngày báo giá.", en: "Price per quantity break, lead time, quote date." },
  who: { vi: "Quyền ERP (đầy đủ)", en: "ERP access (full)" },
  chat: {
    vi: [["me", "/baogia 28542"], ["bot", L(["# 💲 BÁO GIÁ 28542", "🏭 **CTY ABC** • báo ngày 15/09/2026 • Lead time 75 ngày", "• SL 1-9: **100.00**", "• SL 10-49: **94.00**", "• SL ≥ 50: **88.00**"])]],
    en: [["me", "/quote 28542"], ["bot", L(["# 💲 QUOTES 28542", "🏭 **ABC Co.** • quoted 15/09/2026 • Lead time 75 days", "• Qty 1-9: **100.00**", "• Qty 10-49: **94.00**", "• Qty ≥ 50: **88.00**"])]] } });

add({ id: "lichsukho", cat: "erp", mod: "erp", cmd: "/lichsukho 28542", tags: "lich su kho nhap xuat ton inventory history",
  t: { vi: "Lịch sử kho của part", en: "Part inventory history" },
  d: { vi: "Nhập / xuất / tồn theo ngày, 15 dòng mới nhất.", en: "Receipts / issues / balance by day, latest 15 lines." },
  who: { vi: "Quyền ERP (đầy đủ)", en: "ERP access (full)" },
  chat: {
    vi: [["me", "/lichsukho 28542"], ["bot", L(["# 🏬 LỊCH SỬ KHO 28542", "• 06/03/2026 📤 Xuất **-3** • Tồn 0 • WO 11245", "• 02/03/2026 📤 Xuất **-2** • Tồn 3 • WO 11190", "• 21/02/2026 📥 Nhập **+5** • Tồn 5 • PO 0075420"])]],
    en: [["me", "/invhistory 28542"], ["bot", L(["# 🏬 INVENTORY HISTORY 28542", "• 06/03/2026 📤 Issue **-3** • Balance 0 • WO 11245", "• 02/03/2026 📤 Issue **-2** • Balance 3 • WO 11190", "• 21/02/2026 📥 Receipt **+5** • Balance 5 • PO 0075420"])]] } });

add({ id: "thieu", cat: "erp", mod: "erp", cmd: "/thieu <PO khách>", tags: "vat tu thieu don khach missing materials customer po",
  t: { vi: "Vật tư thiếu theo PO khách", en: "Missing materials by customer PO" },
  d: { vi: "Tình trạng vật tư của một đơn khách: part nào thiếu, thiếu bao nhiêu, bao giờ có hàng.", en: "Material status of a customer order: which parts are short, how many, and when they arrive." },
  who: { vi: "Quyền ERP (đầy đủ)", en: "ERP access (full)" },
  chat: {
    vi: [["me", "/thieu SC710"], ["bot", L(["# 🚧 VẬT TƯ THIẾU — ĐƠN SC710", "Thiếu 3 / 148 dòng", "• 🔴 **28542** HEATER EXHAUST CONNECTOR — thiếu **2**, về 09/10", "• 🟠 **40211** TANK FITTING 1\" — thiếu **1**, về 12/10", "• 🟠 **14137** AFT WASTE TANK — thiếu **1**, chưa có PO"])]],
    en: [["me", "/missing SC710"], ["bot", L(["# 🚧 MISSING MATERIALS — ORDER SC710", "3 short of 148 lines", "• 🔴 **28542** HEATER EXHAUST CONNECTOR — short **2**, arrives 09/10", "• 🟠 **40211** TANK FITTING 1\" — short **1**, arrives 12/10", "• 🟠 **14137** AFT WASTE TANK — short **1**, no PO yet"])]] } });

add({ id: "theodoi", cat: "erp", mod: "erp", cmd: "/theodoi 28542", tags: "theo doi part canh bao watch alert",
  t: { vi: "Theo dõi part (bot nhắn khi có thay đổi)", en: "Watch a part (bot alerts you)" },
  d: { vi: "Đăng ký một part: bot nhắn riêng khi part thiếu hàng, hết thiếu hoặc có PO về. Huỷ bằng /boqua.", en: "Subscribe to a part: the bot messages you when it goes short, is no longer short, or a PO arrives. Cancel with /unwatch." },
  who: { vi: "Quyền ERP (đầy đủ)", en: "ERP access (full)" },
  chat: {
    vi: [["me", "/theodoi 28542"], ["bot", "👀 Đã theo dõi **28542** — HEATER EXHAUST CONNECTOR. Mình sẽ nhắn khi có thay đổi."], ["sys", "… hôm sau …"], ["bot", L(["# 🔔 PART 28542 CÓ PO VỀ", "📥 Đã nhận **7 ST** theo PO 0076861", "Net hiện tại: **0,00** ✅ hết thiếu", "> Gõ /boqua 28542 để ngừng theo dõi"])]],
    en: [["me", "/watch 28542"], ["bot", "👀 Now watching **28542** — HEATER EXHAUST CONNECTOR. I'll message you on changes."], ["sys", "… next day …"], ["bot", L(["# 🔔 PART 28542 — PO RECEIVED", "📥 Received **7 ST** on PO 0076861", "Current net: **0.00** ✅ no longer short", "> Send /unwatch 28542 to stop watching"])]] } });

add({ id: "hoi", cat: "erp", mod: "erp", cmd: "/hoi ...", tags: "hoi chatbot erp cau hoi ask erp chatbot",
  t: { vi: "Hỏi chatbot ERP", en: "Ask the ERP chatbot" },
  d: { vi: "Chatbot ERP riêng: tồn kho, đơn hàng, nhà cung cấp, BOM bằng câu hỏi tự do.", en: "The dedicated ERP chatbot: stock, orders, vendors, BOM with free-form questions." },
  who: { vi: "Quyền ERP (đầy đủ)", en: "ERP access (full)" },
  chat: {
    vi: [["me", "/hoi nhà cung cấp nào giao keo Sikaflex nhiều nhất?"], ["bot", L(["# 🤖 CHATBOT ERP", "❓ nhà cung cấp nào giao keo Sikaflex nhiều nhất?", "> ─────────", "Trong 12 tháng qua, **CTY ABC (mẫu)** giao nhiều nhất (14 PO, 320 hộp), tiếp theo là **CTY XYZ** (9 PO)."])]],
    en: [["me", "/ask which vendor delivers the most Sikaflex?"], ["bot", L(["# 🤖 ERP CHATBOT", "❓ which vendor delivers the most Sikaflex?", "> ─────────", "Over the last 12 months **ABC Co. (sample)** delivered the most (14 POs, 320 cartridges), followed by **XYZ Co.** (9 POs)."])]] } });

/* ───────────────────────── TRỢ LÝ AI ───────────────────────── */
add({ id: "ai_part", cat: "ai", mod: "erp", cmd: "(chat tự nhiên)", tags: "hoi tu nhien ai ton kho po bao gio ve natural language stock",
  t: { vi: "Hỏi tự nhiên về part", en: "Ask naturally about parts" },
  d: { vi: "Không cần nhớ lệnh: hỏi như nói chuyện, bot tự tra ERP và trả lời có cấu trúc, kèm ảnh/bản vẽ part nếu có.", en: "No commands to remember: ask like you speak; the bot queries the ERP and answers in a structured way, with the part photo/drawing when available." },
  who: { vi: "Quyền ERP", en: "ERP access" },
  chat: {
    vi: [["me", "tồn kho part 28542 ở đâu, PO bao giờ về"], ["bot", L(["Part **28542** (HEATER EXHAUST CONNECTOR) hiện **hết hàng**, PO dự kiến về **09/10/2026**.", "", "• 📦 **Tồn kho:** 0 ST", "• 📍 **Vị trí:** LSS1-1", "• 🧾 **PO đang mở:** AM-4410-10 — 7 ST, ETA 09/10/2026", "• ⚠️ **Lưu ý:** nhu cầu mở 7 → hiện đang thiếu 7"]), ], ["bot", "[img:📷 Ảnh part 28542 trong hệ thống — đối chiếu xem đúng hàng chưa]"]],
    en: [["me", "stock of part 28542, where is it and when does the PO arrive"], ["bot", L(["Part **28542** (HEATER EXHAUST CONNECTOR) is **out of stock**, PO expected **09/10/2026**.", "", "• 📦 **On hand:** 0 ST", "• 📍 **Location:** LSS1-1", "• 🧾 **Open PO:** AM-4410-10 — 7 ST, ETA 09/10/2026", "• ⚠️ **Note:** open demand 7 → currently short 7"])], ["bot", "[img:📷 System photo of part 28542 — compare to check it's the right item]"]] } });

add({ id: "ai_photo", cat: "ai", mod: "erp", cmd: "(gửi ảnh)", tags: "chup anh tim part nhan dien anh photo identify vision follow up bo nho",
  t: { vi: "Chụp ảnh tìm part + hỏi tiếp", en: "Photo part search + follow-up" },
  d: { vi: "Chụp vật tư gửi cho bot: AI nhận diện, đề xuất mã part, gửi ảnh hệ thống để so sánh. Bot nhớ ngữ cảnh nên hỏi tiếp \"dùng cho tàu 1370?\" vẫn đúng chủ đề.", en: "Send a photo of a material: the AI identifies it, suggests part numbers and sends the system photo to compare. The bot remembers context, so a follow-up like \"used on the 1370?\" stays on topic." },
  who: { vi: "Quyền ERP / ERP cơ bản", en: "ERP / basic ERP access" },
  chat: {
    vi: [["me", "[img:📷 ảnh chốt chữ U (toggle fitting) chụp từ điện thoại]"], ["bot", L(["Có vẻ đây là **chốt chữ U (clevis jaw / toggle)** dùng với chốt clevis và chốt chẻ.", "", "**Các mã part liên quan:**", "• **13937** — TOGGLE JAW SS 5/32\" X 1/4\"", "• **14866** — PIN CLEVIS 5/8\"X35MM - S/S", "• **12277** — COTTER PINS 5/32\" x 2\" SS316"]), ], ["bot", "[img:📷 Ảnh part 13937 trong hệ thống — đối chiếu xem đúng hàng chưa]"], ["me", "dùng cho tàu 1370 thì sao?"], ["bot", L(["Mã **13937** và **12277** nằm trong các BOM lifelines/assembly của dòng AM1260/1370.", "", "👉 Bạn cho mình biết đang lắp ở vị trí nào để chọn đúng mã nhé."])]],
    en: [["me", "[img:📷 photo of a clevis jaw (toggle fitting) taken on a phone]"], ["bot", L(["This looks like a **clevis jaw / toggle fitting** used with a clevis pin and cotter pin.", "", "**Related part numbers:**", "• **13937** — TOGGLE JAW SS 5/32\" X 1/4\"", "• **14866** — PIN CLEVIS 5/8\"X35MM - S/S", "• **12277** — COTTER PINS 5/32\" x 2\" SS316"])], ["bot", "[img:📷 System photo of part 13937 — compare to check it's the right item]"], ["me", "what about the 1370?"], ["bot", L(["Parts **13937** and **12277** appear in the lifelines/assembly BOMs of the AM1260/1370 range.", "", "👉 Tell me where it is fitted so I can pick the right one."])]] } });

add({ id: "ai_policy", cat: "ai", mod: "hse", cmd: "(chat tự nhiên)", tags: "chinh sach nghi phep thai san tang ca hse forklift xe nang trich dan policy leave maternity overtime citation",
  t: { vi: "Hỏi chính sách HR / HSE (có trích dẫn)", en: "HR / HSE policy Q&A (with citations)" },
  d: { vi: "Trả lời từ các file PDF chính sách trong thư mục HR & HSE (đã OCR), ghi rõ file và trang. Thêm/bớt file thì bot tự cập nhật. Bạn bè chưa cấp quyền vẫn hỏi được mục này.", en: "Answers from the HR & HSE policy PDFs (OCR'd), citing file and page. Add/remove files and the bot updates itself. Friends without other access can still ask this." },
  who: { vi: "Mọi bạn bè của bot", en: "Every friend of the bot" },
  chat: {
    vi: [["me", "lái forklift cần điều kiện gì?"], ["bot", L(["Người vận hành xe nâng phải **được đào tạo và cấp phép nội bộ** trước khi lái.", "", "**Điều kiện chính:**", "1. Đủ tuổi lao động, sức khoẻ phù hợp", "2. Hoàn thành khoá đào tạo an toàn xe nâng và được cấp giấy phép", "3. Kiểm tra xe trước ca (phanh, còi, đèn, càng nâng)", "4. Không sử dụng điện thoại, không chở người trên càng", "", "(Nguồn: Acme_HSE_Forklift Safety Guideline_Rev01.pdf, trang 3)"])]],
    en: [["me", "what are the requirements to drive a forklift?"], ["bot", L(["Operators must be **trained and internally licensed** before driving.", "", "**Key conditions:**", "1. Legal working age, suitable health", "2. Completed forklift safety training and licensed", "3. Pre-shift check (brakes, horn, lights, forks)", "4. No phone use, no passengers on the forks", "", "(Source: Acme_HSE_Forklift Safety Guideline_Rev01.pdf, page 3)"])]] } });

add({ id: "ai_directory", cat: "ai", mod: "hse", cmd: "(chat tự nhiên)", tags: "danh ba so dien thoai email so do to chuc directory phone org chart",
  t: { vi: "Danh bạ & sơ đồ tổ chức", en: "Phone directory & org chart" },
  d: { vi: "Hỏi số điện thoại, email, máy lẻ, chức danh, \"ai là trưởng bộ phận X\" từ file danh bạ công ty (đã OCR).", en: "Ask for phone, email, extension, job title, \"who heads department X\" from the company directory file (OCR'd)." },
  who: { vi: "Có ít nhất 1 quyền", en: "At least one access" },
  chat: {
    vi: [["me", "trưởng phòng nhân sự là ai, số máy lẻ và email"], ["bot", L(["**HR Manager** của công ty là chị Nguyễn Thị L.", "", "• 📞 **Điện thoại:** 0900 000 000", "• ☎️ **Máy lẻ:** Ext 100", "• 📧 **Email:** hr.manager@example.com", "", "(Nguồn: Telephone directory_2026.pdf, trang 1)"])], ["me", "sơ đồ tổ chức của công ty?"], ["bot", L(["# 🏢 SƠ ĐỒ TỔ CHỨC", "**Ban điều hành (BOM):** CEO, COO, Director Global Sales", "**Khối văn phòng:** Finance & Accounting • Supply Chain (Purchasing/Logistics/Warehouse) • Marketing • Customer Service • IT • HR", "**Khối xưởng:** Production Management • Lamination • Technical • QA/QC • Electrical • HSE & Maintenance • các line AM1160/1260/1370/1600/Trimaran"])]],
    en: [["me", "who is the HR manager, extension and email"], ["bot", L(["The company's **HR Manager** is Ms. Nguyen Thi L.", "", "• 📞 **Phone:** 0900 000 000", "• ☎️ **Extension:** Ext 100", "• 📧 **Email:** hr.manager@example.com", "", "(Source: Telephone directory_2026.pdf, page 1)"])], ["me", "company org chart?"], ["bot", L(["# 🏢 ORGANISATION CHART", "**Executive (BOM):** CEO, COO, Director Global Sales", "**Office:** Finance & Accounting • Supply Chain (Purchasing/Logistics/Warehouse) • Marketing • Customer Service • IT • HR", "**Factory:** Production Management • Lamination • Technical • QA/QC • Electrical • HSE & Maintenance • AM1160/1260/1370/1600/Trimaran lines"])]] } });

add({ id: "ai_scoring", cat: "ai", mod: "acme", cmd: "(chat tự nhiên)", tags: "cach cham diem thuc hanh ly thuyet tho chinh tho phu scoring rubric master assistant",
  t: { vi: "Cách chấm điểm huấn luyện", en: "How training is scored" },
  d: { vi: "Giải thích công thức điểm, tiêu chí thực hành, mức Thợ Chính/Thợ Phụ; gửi lại ảnh bảng tiêu chí nếu bạn xin.", en: "Explains the score formula, practical criteria, Master/Assistant levels; sends the rubric images on request." },
  who: { vi: "Quyền Acme Marine", en: "Acme Marine access" },
  chat: {
    vi: [["me", "cách tính điểm thực hành và lý thuyết như thế nào? gửi mình xem bảng tiêu chí"], ["bot", L(["**Điểm tổng kết** = (Lý thuyết + Thực hành) / 2.", "", "• 📘 **Lý thuyết:** quiz 10 câu, mỗi câu đúng 1 điểm (+ tối đa 2 điểm thưởng, trần 10)", "• 🛠 **Thực hành:** 8 tiêu chí (PPE, chuẩn bị khu vực, hiểu quy trình, dụng cụ, thao tác đúng, tự kiểm tra QC, chất lượng, an toàn–môi trường)", "• 🥇 **Thợ Chính:** ≥ 8.0 • 🥈 **Thợ Phụ:** 5.0–7.9 • ❌ **Trượt:** < 5.0"]), ], ["bot", "[img:📎 Tài liệu chấm điểm huấn luyện (3 ảnh)]"]],
    en: [["me", "how is practical and theory scored? send me the criteria sheets"], ["bot", L(["**Final score** = (Theory + Practical) / 2.", "", "• 📘 **Theory:** 10-question quiz, 1 point each (+ up to 2 bonus, capped at 10)", "• 🛠 **Practical:** 8 criteria (PPE, area prep, procedure, tools, correct technique, QC self-check, quality, safety–environment)", "• 🥇 **Master:** ≥ 8.0 • 🥈 **Assistant:** 5.0–7.9 • ❌ **Fail:** < 5.0"])], ["bot", "[img:📎 Training scoring documents (3 images)]"]] } });

add({ id: "ai_wi", cat: "ai", mod: "acme", cmd: "(chat tự nhiên)", tags: "co quy trinh nao ve trang xem quy trinh link website portal quy trinh ai",
  t: { vi: "Tìm quy trình & link các trang web", en: "Find procedures & website links" },
  d: { vi: "\"Có quy trình nào về gelcoat không?\", \"trang xem quy trình là gì?\", \"link portal\" — bot trả quy trình và link đúng trang.", en: "\"Is there a procedure for gelcoat?\", \"which page shows procedures?\", \"portal link\" — the bot returns the procedure and the right page link." },
  who: { vi: "Quyền Acme Marine / có quyền bất kỳ", en: "Acme Marine / any access" },
  chat: {
    vi: [["me", "có quy trình nào về gelcoat không?"], ["bot", L(["Có: **GWI-005 Sửa Chữa Gelcoat** (Gelcoat Repair).", "🔗 https://…sharepoint.com/…/GWI-005", "> Link SharePoint cần mạng/tài khoản công ty."])], ["me", "trang xem quy trình là gì?"], ["bot", L(["Trang xem quy trình (WI/GWI/SOP), TDS/MSDS, lịch & kết quả huấn luyện là **Knowledge**:", "🔗 https://intranet.example.com/Acme Marine_Knowledge/"])]],
    en: [["me", "is there a procedure for gelcoat?"], ["bot", L(["Yes: **GWI-005 Gelcoat Repair**.", "🔗 https://…sharepoint.com/…/GWI-005", "> SharePoint links need the company network/account."])], ["me", "which page shows procedures?"], ["bot", L(["Procedures (WI/GWI/SOP), TDS/MSDS, training schedule & results are on **Knowledge**:", "🔗 https://intranet.example.com/Acme Marine_Knowledge/"])]] } });

add({ id: "ai_tds", cat: "ai", mod: "erp", cmd: "(chat tự nhiên)", tags: "tds msds keo hoa chat an toan hoa chat data sheet",
  t: { vi: "TDS / MSDS hoá chất, keo", en: "TDS / MSDS for chemicals, adhesives" },
  d: { vi: "Hỏi tên keo/hoá chất, bot đưa link tài liệu TDS/MSDS chính thức.", en: "Ask for an adhesive/chemical by name; the bot gives the official TDS/MSDS link." },
  who: { vi: "Quyền ERP", en: "ERP access" },
  chat: {
    vi: [["me", "TDS của keo Sikaflex 295"], ["bot", L(["Tài liệu **TDS Sikaflex 295 UV**:", "🔗 https://…sharepoint.com/…/Sikaflex-295-UV-TDS", "> Có MSDS: hỏi \"MSDS Sikaflex 295\"."])]],
    en: [["me", "TDS for Sikaflex 295"], ["bot", L(["**TDS for Sikaflex 295 UV**:", "🔗 https://…sharepoint.com/…/Sikaflex-295-UV-TDS", "> MSDS also available: ask \"MSDS Sikaflex 295\"."])]] } });

add({ id: "ai_lang", cat: "base", mod: "any", cmd: "/lang en", tags: "ngon ngu tieng anh tieng viet english vietnamese language lang doi ngon ngu",
  t: { vi: "Đổi ngôn ngữ Việt ⇄ Anh (/lang)", en: "Switch language Vietnamese ⇄ English (/lang)" },
  d: { vi: "Mỗi người chọn ngôn ngữ riêng bằng /lang vi hoặc /lang en; lệnh, thông báo tự động và cả câu trả lời của AI đều theo ngôn ngữ đã chọn. Dùng được ngay cả khi chưa xác minh danh tính (lời chào kết bạn có nhắc sẵn câu lệnh này).", en: "Everyone picks their own language with /lang vi or /lang en; commands, automatic alerts and AI answers all follow it. It works even before identity verification (the friend welcome message reminds you of this command)." },
  who: { vi: "Mọi người dùng", en: "All users" },
  chat: {
    vi: [["me", "/lang en"], ["bot", L(["🌐 Current language: English", "Switch back to Vietnamese: /lang vi"])], ["sys", "Từ giờ bot trả lời bằng tiếng Anh"], ["me", "what is the lead time of part 28542?"], ["bot", "The lead time of part **28542** is **75 days**."], ["me", "/lang vi"], ["bot", L(["🌐 Ngôn ngữ hiện tại: Tiếng Việt", "Đổi sang tiếng Anh: /lang en"])], ["me", "lead time của part 28542 là bao lâu?"], ["bot", "Lead time của part **28542** là **75 ngày**."]],
    en: [["me", "/lang vi"], ["bot", L(["🌐 Ngôn ngữ hiện tại: Tiếng Việt", "Đổi sang tiếng Anh: /lang en"])], ["sys", "From now on the bot answers in Vietnamese"], ["me", "lead time của part 28542 là bao lâu?"], ["bot", "Lead time của part **28542** là **75 ngày**."], ["me", "/lang en"], ["bot", L(["🌐 Current language: English", "Switch back to Vietnamese: /lang vi"])], ["me", "what is the lead time of part 28542?"], ["bot", "The lead time of part **28542** is **75 days**."]] } });

/* ───────────────────────── CID ───────────────────────── */
add({ id: "cid_cr", cat: "cid", mod: "cid", cmd: "/cid cr CR-268", tags: "cr change request chi tiet anh minh chung",
  t: { vi: "Chi tiết một CR (kèm ảnh minh chứng)", en: "CR details (with evidence photos)" },
  d: { vi: "Theo số CR hoặc từ khoá (cả tiếng Việt lẫn Anh): giai đoạn, trạng thái, quyết định, vấn đề, đề xuất, task; gửi ảnh minh chứng thật.", en: "By CR number or keyword (Vietnamese or English): stage, status, decision, problem, proposal, tasks; sends the real evidence photos." },
  who: { vi: "Quyền CID", en: "CID access" },
  chat: {
    vi: [["me", "/cid cr CR-268"], ["bot", L(["# 📝 CR-268", "**Flex Solar panel air bubbles**", "🟡 Giai đoạn 2/5: **Quyết định** ●●○○○", "Trạng thái: Đang xử lý • Ưu tiên: Standard", "", "# ❗ VẤN ĐỀ", "Sau khi áp dụng quy trình dán tấm pin mới, lỗi bọt khí gây bong tróc vẫn tiếp diễn.", "# 📷 ẢNH MINH CHỨNG (6)", "Ảnh được gửi kèm ngay bên dưới tin này.", "🔗 https://intranet.example.com/CID_System/"]), ], ["bot", "[img:📷 6 ảnh minh chứng CR-268]"]],
    en: [["me", "/cid cr CR-268"], ["bot", L(["# 📝 CR-268", "**Flex Solar panel air bubbles**", "🟡 Stage 2/5: **Decision** ●●○○○", "Status: Active • Priority: Standard", "", "# ❗ PROBLEM", "After applying the new solar panel bonding procedure, air-bubble delamination still persists.", "# 📷 EVIDENCE (6)", "Photos are sent right below this message.", "🔗 https://intranet.example.com/CID_System/"])], ["bot", "[img:📷 6 evidence photos for CR-268]"]] } });

add({ id: "cid_list", cat: "cid", mod: "cid", cmd: "/cid list", tags: "danh sach cr cho quyet dinh pending task qua han thong ke list overdue stats",
  t: { vi: "Danh sách CR, chờ quyết định, quá hạn, thống kê", en: "CR lists, pending, overdue, statistics" },
  d: { vi: "/cid list (lọc theo giai đoạn/ưu tiên), /cid pending (chờ Board quyết định), /cid tasks, /cid overdue, /cid stats.", en: "/cid list (filter by stage/priority), /cid pending (awaiting the Board), /cid tasks, /cid overdue, /cid stats." },
  who: { vi: "Quyền CID", en: "CID access" },
  chat: {
    vi: [["me", "/cid pending"], ["bot", L(["# ⏳ CR CHỜ QUYẾT ĐỊNH (3)", "Giai đoạn 2 – Decision, chờ Board quyết định", "• ⚡ **CR-268** | 🟡 Quyết định | Flex Solar panel air bubbles", "   Gửi bởi Nguyễn Văn A • 02/10/2026", "• **CR-260** | 🟡 Quyết định | Long term storage of engines", "• **CR-264** | 🟡 Quyết định | Engine step bolts sheared off"])], ["me", "/cid stats"], ["bot", L(["# 📊 THỐNG KÊ CID", "Tổng 16 CR • Mở 11 • Đã đóng 5", "Theo giai đoạn: Problem 0 • Decision 9 • Solution 1 • Validation 1 • Closed 5", "⚠️ Quá hạn: 0 • Task chưa xong: 14"])]],
    en: [["me", "/cid pending"], ["bot", L(["# ⏳ CRs AWAITING DECISION (3)", "Stage 2 – Decision, waiting for the Board", "• ⚡ **CR-268** | 🟡 Decision | Flex Solar panel air bubbles", "   By Nguyen Van A • 02/10/2026", "• **CR-260** | 🟡 Decision | Long term storage of engines", "• **CR-264** | 🟡 Decision | Engine step bolts sheared off"])], ["me", "/cid stats"], ["bot", L(["# 📊 CID STATISTICS", "Total 16 CRs • Open 11 • Closed 5", "By stage: Problem 0 • Decision 9 • Solution 1 • Validation 1 • Closed 5", "⚠️ Overdue: 0 • Open tasks: 14"])]] } });

add({ id: "cid_ai", cat: "cid", mod: "cid", cmd: "(chat tự nhiên)", tags: "co cr nao lien quan hoi tu nhien tam nang luong mat troi solar",
  t: { vi: "Hỏi tự nhiên về CR", en: "Ask naturally about CRs" },
  d: { vi: "\"Có CR nào liên quan tấm NLMT không?\" — bot hiểu từ đồng nghĩa Việt/Anh (NLMT = solar), trả CR và gửi ảnh minh chứng.", en: "\"Is there any CR about solar panels?\" — the bot understands Vietnamese/English synonyms and returns the CR with its photos." },
  who: { vi: "Quyền CID", en: "CID access" },
  chat: {
    vi: [["me", "có CR nào liên quan tấm NLMT không?"], ["bot", L(["Có **1 CR** liên quan tấm năng lượng mặt trời:", "", "• 🔖 **Số CR:** CR-268", "• 🏷 **Tiêu đề:** Flex Solar panel air bubbles", "• 📍 **Giai đoạn:** Decision (đang chờ quyết định)", "• ❗ **Vấn đề:** lỗi bọt khí gây bong tróc vẫn tiếp diễn sau khi áp dụng quy trình mới", "", "Ảnh minh chứng gửi kèm bên dưới."]), ], ["bot", "[img:📷 Ảnh minh chứng CR-268]"]],
    en: [["me", "any CR related to solar panels?"], ["bot", L(["There is **1 CR** about solar panels:", "", "• 🔖 **CR number:** CR-268", "• 🏷 **Title:** Flex Solar panel air bubbles", "• 📍 **Stage:** Decision (awaiting decision)", "• ❗ **Problem:** air-bubble delamination persists after the new procedure", "", "Evidence photos are attached below."])], ["bot", "[img:📷 Evidence photos CR-268]"]] } });

add({ id: "cr_create", cat: "cid", mod: "cid", cmd: "(mô tả vấn đề)", tags: "tao cr moi de xuat thay doi draft form xac nhan new change request create",
  t: { vi: "Tạo yêu cầu CR ngay trên Zalo", en: "Create a CR request on Zalo" },
  d: { vi: "Mô tả vấn đề + đề xuất bằng câu thường: bot dựng form CR, bạn gửi thêm ảnh/sửa nội dung, gõ \"xác nhận\" → bot chuyển (kèm ảnh) cho người phụ trách tạo CR trên CID và báo lại kết quả sau Technical Review.", en: "Describe the problem + proposal in plain words: the bot builds the CR form, you add photos/edits, type \"confirm\" → the bot forwards it (with photos) to the CR owner, then reports the result after Technical Review." },
  who: { vi: "Quyền CID", en: "CID access" },
  chat: {
    vi: [["me", "tàu 1270 hull 776 sau khi dán tấm pin mới vẫn bị bong bóng khi gây rộp tấm, đề xuất đổi quy trình"], ["bot", L(["# 📝 BẢN NHÁP YÊU CẦU THAY ĐỔI (CR)", "**TIÊU ĐỀ:** Lỗi bong bóng tấm pin mặt trời sau quy trình mới (Hull 776)", "**SỐ HULL:** Hull 776 • **MODEL:** AM1270", "**VẤN ĐỀ:** Sau khi áp dụng quy trình dán mới vẫn xảy ra bong bóng khi gây rộp tấm.", "**ĐỀ XUẤT:** Xem xét đổi lại quy trình dán.", "🖼 Ảnh đính kèm: 0", "> 👉 Gửi thêm ảnh • gõ nội dung cần sửa • \"xác nhận\" để gửi • \"hủy\" để bỏ"])], ["me", "[img:📷 gửi thêm ảnh minh chứng]"], ["bot", "🖼 Đã đính kèm ảnh (1). Gửi thêm ảnh, hoặc gõ \"xác nhận\"."], ["me", "xác nhận"], ["bot", "✅ Đã gửi yêu cầu tạo CR (kèm ảnh) tới người phụ trách.\n⏳ Trong 14 ngày, khi CR được thông qua (kèm mã CR) hoặc bị bãi bỏ (kèm lý do), mình sẽ báo lại cho bạn."]],
    en: [["me", "hull 776 on the 1270, bubbles still appear after the new solar panel bonding, propose changing the procedure"], ["bot", L(["# 📝 DRAFT CHANGE REQUEST (CR)", "**TITLE:** Solar panel bubbles after new procedure (Hull 776)", "**HULL:** Hull 776 • **MODEL:** AM1270", "**PROBLEM:** After applying the new bonding procedure, bubbles still form during rolling.", "**PROPOSAL:** Review and change the bonding procedure.", "🖼 Attached photos: 0", "> 👉 Send photos • type edits • \"confirm\" to send • \"cancel\" to discard"])], ["me", "[img:📷 send an evidence photo]"], ["bot", "🖼 Photo attached (1). Send more, or type \"confirm\"."], ["me", "confirm"], ["bot", "✅ Your CR request (with photos) was sent to the person in charge.\n⏳ Within 14 days, once the CR is approved (with its number) or withdrawn (with the reason), I'll notify you."]] } });

add({ id: "cr_result", cat: "cid", mod: "cid", cmd: "(tự động)", tags: "thong bao ket qua cr duoc duyet bi tu choi ly do dich",
  t: { vi: "Báo kết quả CR cho người đề xuất", en: "CR outcome notification to the requester" },
  d: { vi: "Sau khi CR được Technical Review chấp nhận (có mã chính thức) bot báo kèm mã + link; bị từ chối thì báo kèm lý do, tự dịch sang ngôn ngữ của người nhận.", en: "Once Technical Review accepts the CR (official number) the bot notifies with the number + link; if rejected, it sends the reason, auto-translated to the recipient's language." },
  who: { vi: "Người đã gửi yêu cầu CR", en: "Whoever submitted the CR request" },
  chat: {
    vi: [["sys", "✅ Trường hợp được duyệt"], ["bot", L(["✅ Yêu cầu CR của bạn đã được Technical Review chấp nhận và tạo trên CID", "📝 Flex Solar panel air bubbles", "🔖 Mã CR: **CR-268**", "👉 Tra cứu nhanh: /cid cr CR-268"])], ["sys", "❌ Trường hợp bị từ chối"], ["bot", L(["❌ Yêu cầu CR của bạn không được thông qua / đã bị bãi bỏ", "📝 …", "💬 Lý do / ghi chú: Sika 295UV hiện còn hạn theo nhà cung cấp đến tháng 12; vui lòng nộp lại kèm bảng dữ liệu kỹ thuật của primer mới.", "> (đã tự dịch từ tiếng Anh)"])]],
    en: [["sys", "✅ When approved"], ["bot", L(["✅ Your CR request passed Technical Review and has been created on CID", "📝 Flex Solar panel air bubbles", "🔖 CR number: **CR-268**", "👉 Quick lookup: /cid cr CR-268"])], ["sys", "❌ When rejected"], ["bot", L(["❌ Your CR request was not approved / has been withdrawn", "📝 …", "💬 Reason / notes: Sika 295UV is still valid per supplier until December; please resubmit with the new primer data sheet.", "> (auto-translated)"])]] } });

/* ───────────────────────── MÁY CHỦ & THỐNG KÊ ───────────────────────── */
add({ id: "server", cat: "sys", mod: "server", cmd: "/server", tags: "may chu cpu ram o dia docker dich vu server status",
  t: { vi: "Tình trạng máy chủ", en: "Server status" },
  d: { vi: "CPU, RAM, ổ đĩa, uptime, container Docker, dịch vụ lỗi và kiểm tra các trang web còn sống không.", en: "CPU, RAM, disk, uptime, Docker containers, failed services and a liveness check of the websites." },
  who: { vi: "Quyền Server", en: "Server access" },
  chat: {
    vi: [["me", "/server"], ["bot", L(["# 🖥 TÌNH TRẠNG MÁY CHỦ", "🟢 CPU **18%** ░░░░░░░░░░ • 🟢 RAM **43%** (6.8/15.6 GB)", "🟢 Ổ đĩa **60%** (57.6/96.1 GB) • ⏱ Uptime 74 ngày", "🐳 Docker: 20/21 container đang chạy", "", "# 🌐 CÁC TRANG WEB", "🟢 Portal • 🟢 Knowledge • 🟢 CID • 🟢 MES • 🟢 Grafana • 🟢 Chatbot"])]],
    en: [["me", "/server"], ["bot", L(["# 🖥 SERVER STATUS", "🟢 CPU **18%** • 🟢 RAM **43%** (6.8/15.6 GB)", "🟢 Disk **60%** (57.6/96.1 GB) • ⏱ Uptime 74 days", "🐳 Docker: 20/21 containers running", "", "# 🌐 WEBSITES", "🟢 Portal • 🟢 Knowledge • 🟢 CID • 🟢 MES • 🟢 Grafana • 🟢 Chatbot"])]] } });

add({ id: "truycap", cat: "sys", mod: "server", cmd: "/truycap tuần", tags: "luu luong truy cap loi dang nhap traffic visits errors",
  t: { vi: "Lưu lượng truy cập & lỗi web", en: "Website traffic & errors" },
  d: { vi: "Lượt truy cập, giờ cao điểm, lỗi 4xx/5xx và đăng nhập thất bại theo từng trang (hôm nay / hôm qua / tuần / một ngày). Hỏi tự nhiên cũng được.", en: "Visits, peak hours, 4xx/5xx errors and failed logins per site (today / yesterday / week / a date). Natural questions work too." },
  who: { vi: "Quyền Server", en: "Server access" },
  chat: {
    vi: [["me", "tuần rồi server xảy ra bao nhiêu lỗi"], ["bot", L(["Trong 7 ngày qua:", "• ❗ **Lỗi 5xx (lỗi máy chủ):** 0", "• ⚠️ **Lỗi 4xx:** 197 (chủ yếu 404 của /csp-report và favicon — request tự động, không ảnh hưởng người dùng)", "• 🌐 **Lượt xem:** Knowledge 1,420 • Portal 610 • CID 215"])]],
    en: [["me", "how many errors did the server have last week"], ["bot", L(["Over the last 7 days:", "• ❗ **5xx errors (server errors):** 0", "• ⚠️ **4xx errors:** 197 (mostly 404 for /csp-report and favicon — automated requests, no user impact)", "• 🌐 **Page views:** Knowledge 1,420 • Portal 610 • CID 215"])]] } });

/* ───────────────────────── PHÂN QUYỀN & TIỆN ÍCH ───────────────────────── */
add({ id: "help", cat: "base", mod: "any", cmd: "/help", tags: "tro giup help lenh menu huong dan commands",
  t: { vi: "Menu lệnh /help", en: "/help command menu" },
  d: { vi: "Mỗi người chỉ thấy các bộ lệnh mình được cấp; /help <bộ lệnh> xem chi tiết kèm ví dụ.", en: "Everyone only sees the modules they have; /help <module> shows details with examples." },
  who: { vi: "Mọi người dùng", en: "All users" },
  chat: {
    vi: [["me", "/help"], ["bot", L(["# 🤖 TRA CỨU ACME MARINE", "📚 Knowledge — /help acme", "   Nhân viên, quy trình, báo cáo, lịch, tổng kết, chứng chỉ", "📦 ERP — /help erp", "   Part, giá, tồn kho, BOM, PO, báo giá, vật tư thiếu", "📝 CID – Change Request — /help cid", "🌐 Ngôn ngữ: /lang en • /lang vi", "💡 Hoặc cứ gõ câu hỏi bình thường — mình sẽ trả lời."])]],
    en: [["me", "/help"], ["bot", L(["# 🤖 ACME MARINE LOOKUP", "📚 Knowledge — /help acme", "   Employees, procedures, reports, schedule, summaries, certificates", "📦 ERP — /help erp", "   Parts, prices, stock, BOM, PO, quotes, missing materials", "📝 CID – Change Request — /help cid", "🌐 Language: /lang en • /lang vi", "💡 Or just type a normal question — I'll answer."])]] } });

add({ id: "typo", cat: "base", mod: "any", cmd: "/bomm", tags: "go sai lenh goi y y ban la typo suggestion did you mean",
  t: { vi: "Gõ sai lệnh → bot gợi ý", en: "Mistyped command → suggestion" },
  d: { vi: "Gõ nhầm tên lệnh hoặc hỏi kiểu chung chung thì bot gợi ý lệnh phù hợp (chỉ trong các lệnh bạn được dùng).", en: "Mistype a command or ask something vague and the bot suggests the right command (only among those you can use)." },
  who: { vi: "Mọi người dùng", en: "All users" },
  chat: {
    vi: [["me", "/bomm 1370-21-06"], ["bot", "🤔 Không có lệnh /bomm. Ý bạn là /bom?\nGõ /help để xem tất cả lệnh."], ["me", "tra nhân viên 9001"], ["bot", L(["# 💡 GỢI Ý CHO BẠN", "Có phải bạn muốn dùng:", "👤 **Hồ sơ nhân viên** → /nv 9001"])]],
    en: [["me", "/bomm 1370-21-06"], ["bot", "🤔 There is no command /bomm. Did you mean /bom?\nSend /help to see all commands."], ["me", "look up employee 9001"], ["bot", L(["# 💡 SUGGESTION", "Did you mean:", "👤 **Employee profile** → /nv 9001"])]] } });

add({ id: "noaccess", cat: "base", mod: "any", cmd: "(thiếu quyền)", tags: "khong co quyen lien he admin no access permission denied",
  t: { vi: "Thiếu quyền → hướng dẫn liên hệ admin", en: "No access → how to reach the admin" },
  d: { vi: "Dùng lệnh/hỏi mảng chưa được cấp: bot từ chối rõ ràng kèm cách liên hệ admin. Người chưa kết bạn bị bỏ qua.", en: "Using a command/area you don't have: the bot declines clearly and shows how to contact the admin. People who aren't friends are ignored." },
  who: { vi: "Mọi người dùng", en: "All users" },
  chat: {
    vi: [["me", "/cid pending"], ["bot", "⛔ Bạn không có quyền dùng lệnh này. Bộ lệnh của bạn: acme.\nĐể xin cấp quyền, nhắn: xin quyền <tên quyền> (ví dụ: xin quyền acme erp) — bot sẽ chuyển yêu cầu cho admin."], ["me", "nghỉ phép thì làm sao?"], ["bot", "Thủ tục xin nghỉ phép: báo trước cho quản lý trực tiếp… (Nguồn: Acme_NQLD_General Company Policy.pdf, trang 23)"]],
    en: [["me", "/cid pending"], ["bot", "⛔ You do not have access to this command. Your modules: acme.\nTo request access, message: request access <module> (e.g. request access acme erp) — the bot will forward it to the admin."], ["me", "how do I request leave?"], ["bot", "Leave procedure: notify your direct manager in advance… (Source: Acme_NQLD_General Company Policy.pdf, page 23)"]] } });


/* ───────────────────────── BỔ SUNG: CID & AI hỏi tự nhiên (tình huống thực tế) ───────────────────────── */
add({ id: "cid_tasks", cat: "cid", mod: "cid", cmd: "/cid tasks", tags: "task chua xong bo phan action task overdue qua han",
  t: { vi: "Task CR chưa xong theo bộ phận", en: "Open CR tasks by department" },
  d: { vi: "Action task của các CR đang mở, gom theo bộ phận phụ trách, kèm hạn và trạng thái.", en: "Action tasks of open CRs grouped by owning department with due date and status." },
  who: { vi: "Quyền CID", en: "CID access" },
  chat: {
    vi: [["me", "/cid tasks"], ["bot", L(["# ✅ ACTION TASK CHƯA XONG (14)", "**Technical (6)**", "• CR-268 | Review lại WI dán pin • hạn 12/10 • 🔄 Đang làm", "• CR-260 | Thiết kế giá đỡ động cơ • hạn 20/10 • ⏳ Chưa bắt đầu", "**QA/QC (3)**", "• CR-264 | Kiểm tra torque bu lông • hạn 10/10 • 🔄 Đang làm", "**Production (5)**", "• CR-257 | Thử nghiệm trên 1 tàu • hạn 25/10 • ⏳ Chưa bắt đầu", "👉 /cid tasks technical để lọc theo bộ phận"])], ["me", "/cid overdue"], ["bot", "✅ Không có CR nào quá hạn."]],
    en: [["me", "/cid tasks"], ["bot", L(["# ✅ OPEN ACTION TASKS (14)", "**Technical (6)**", "• CR-268 | Review the solar-panel bonding WI • due 12/10 • 🔄 In progress", "• CR-260 | Engine mount design • due 20/10 • ⏳ Not started", "**QA/QC (3)**", "• CR-264 | Bolt torque check • due 10/10 • 🔄 In progress", "**Production (5)**", "• CR-257 | Trial on one boat • due 25/10 • ⏳ Not started", "👉 /cid tasks technical to filter by department"])], ["me", "/cid overdue"], ["bot", "✅ No CRs are overdue."]] } });

add({ id: "cid_follow", cat: "cid", mod: "cid", cmd: "(chat tự nhiên)", tags: "cr dang o giai doan nao task nao chua xong hoi tiep context follow up",
  t: { vi: "Hỏi liền mạch về một CR", en: "Follow-up questions about one CR" },
  d: { vi: "Bot nhớ chủ đề trước đó: hỏi \"CR-268 đang ở đâu\" rồi hỏi tiếp \"task nào chưa xong\" không cần nhắc lại mã CR.", en: "The bot remembers context: ask \"where is CR-268\" then \"which tasks are open\" without repeating the CR number." },
  who: { vi: "Quyền CID", en: "CID access" },
  chat: {
    vi: [["me", "CR-268 đang ở giai đoạn nào rồi?"], ["bot", L(["**CR-268** (Flex Solar panel air bubbles) đang ở **giai đoạn 2/5 – Quyết định**.", "", "• 📍 **Trạng thái:** Đang xử lý, chờ Board quyết định", "• 👤 **Gửi bởi:** Nguyễn Văn A (02/10/2026)", "• ⏱ **Quá hạn:** chưa"])], ["me", "task nào chưa xong?"], ["bot", L(["CR-268 còn **2 task** chưa xong:", "", "• 🔄 **Review lại WI dán pin** — Technical • hạn 12/10", "• ⏳ **Thử nghiệm trên 1 tàu** — Production • hạn 25/10"])]],
    en: [["me", "what stage is CR-268 at?"], ["bot", L(["**CR-268** (Flex Solar panel air bubbles) is at **stage 2/5 – Decision**.", "", "• 📍 **Status:** Active, awaiting the Board's decision", "• 👤 **Submitted by:** Nguyen Van A (02/10/2026)", "• ⏱ **Overdue:** no"])], ["me", "which tasks are still open?"], ["bot", L(["CR-268 has **2 open tasks**:", "", "• 🔄 **Review the bonding WI** — Technical • due 12/10", "• ⏳ **Trial on one boat** — Production • due 25/10"])]] } });

add({ id: "cid_model", cat: "cid", mod: "cid", cmd: "(chat tự nhiên)", tags: "tau 1370 co cr nao dang mo model open crs",
  t: { vi: "Tìm CR theo model tàu", en: "Find CRs by boat model" },
  d: { vi: "\"Tàu 1370 có CR nào đang mở?\" — bot lọc theo model, hiện giai đoạn và ai đang chờ.", en: "\"Which CRs are open on the 1370?\" — the bot filters by model and shows stage and who is waiting." },
  who: { vi: "Quyền CID", en: "CID access" },
  chat: {
    vi: [["me", "tàu 1370 có CR nào đang mở?"], ["bot", L(["Model **AM1370** có **3 CR đang mở**:", "", "• **CR-264** — Engine step bolts sheared off • 🟡 Quyết định", "• **CR-257** — STBD D1 inner shroud failure • 🟡 Quyết định", "• **CR-193** — Alternator bolt failure • 🟣 Xác nhận (đã được duyệt, đang kiểm chứng)", "", "👉 Hỏi \"CR-264 chi tiết\" để xem vấn đề và ảnh minh chứng."])]],
    en: [["me", "which CRs are open on the 1370?"], ["bot", L(["Model **AM1370** has **3 open CRs**:", "", "• **CR-264** — Engine step bolts sheared off • 🟡 Decision", "• **CR-257** — STBD D1 inner shroud failure • 🟡 Decision", "• **CR-193** — Alternator bolt failure • 🟣 Validation (approved, being verified)", "", "👉 Ask \"CR-264 details\" to see the problem and evidence photos."])]] } });

add({ id: "ai_today", cat: "ai", mod: "acme", cmd: "(chat tự nhiên)", tags: "hom nay hoc lop gi may gio ngay mai co huan luyen khong lich today tomorrow training",
  t: { vi: "\"Hôm nay / ngày mai tôi học gì?\"", en: "\"What training do I have today / tomorrow?\"" },
  d: { vi: "Bot biết ngày hôm nay nên hiểu \"hôm nay, ngày mai, tuần này\" đúng; chỉ liệt kê buổi từ nay trở đi.", en: "The bot knows today's date, so \"today, tomorrow, this week\" are understood correctly; only upcoming sessions are listed." },
  who: { vi: "Quyền Acme Marine", en: "Acme Marine access" },
  chat: {
    vi: [["me", "hôm nay tôi học lớp gì mấy giờ?"], ["bot", L(["Hôm nay (**Thứ Ba, 06/10/2026**) có 1 buổi:", "", "• 📚 **Nội dung:** GWI-005 Sửa Chữa Gelcoat", "• ⏰ **Giờ:** 16:00 – 17:20", "• 📍 **Địa điểm:** Phòng Huấn Luyện - Site B", "• ⏰ Vui lòng có mặt trước 5 phút"])], ["me", "ngày mai có huấn luyện không?"], ["bot", L(["Ngày mai (**Thứ Tư, 07/10**) **không có** buổi huấn luyện nào.", "Buổi gần nhất tiếp theo: **08/10/2026** — Sử Dụng Duralac, 16:00."])]],
    en: [["me", "what training do I have today and when?"], ["bot", L(["Today (**Tuesday 06/10/2026**) there is 1 session:", "", "• 📚 **Content:** GWI-005 Gelcoat Repair", "• ⏰ **Time:** 16:00 – 17:20", "• 📍 **Place:** Site B - Training Room", "• ⏰ Please arrive 5 minutes early"])], ["me", "is there training tomorrow?"], ["bot", L(["Tomorrow (**Wednesday 07/10**) there is **no** training session.", "The next one is **08/10/2026** — Duralac Application, 16:00."])]] } });

add({ id: "ai_cert_me", cat: "ai", mod: "acme", cmd: "(chat tự nhiên)", tags: "chung chi cua toi con han khong ma nhan vien ai sap het han bo phan certificate valid",
  t: { vi: "Chứng chỉ của tôi còn hạn không? Ai sắp hết hạn?", en: "Is my certificate still valid? Who is expiring?" },
  d: { vi: "Hỏi bằng mã nhân viên hoặc theo bộ phận; bot tra hồ sơ hoặc danh sách sắp hết hạn.", en: "Ask by employee ID or by department; the bot checks the profile or the expiring list." },
  who: { vi: "Quyền Acme Marine", en: "Acme Marine access" },
  chat: {
    vi: [["me", "chứng chỉ của mình mã 9001 còn hạn không?"], ["bot", L(["**Nguyễn Văn A** (9001) hiện có **3 chứng chỉ còn hạn**:", "", "• ✅ **Sửa Chữa Gelcoat** — hết hạn 02/04/2027 (còn 178 ngày)", "• ✅ **Sử Dụng Duralac** — hết hạn 18/03/2027", "• 🟠 **Dán Sợi Thứ Cấp** — Thợ Phụ, cần thi sát hạch để lên Thợ Chính"])], ["me", "ai sắp hết hạn chứng chỉ ở bộ phận Gelcoat?"], ["bot", L(["Trong 60 ngày tới, bộ phận **Gelcoat** có **3 người** sắp hết hạn:", "", "• 🔴 **Phạm Văn D** — còn 12 ngày", "• 🟠 **Vũ Văn F** — còn 35 ngày", "• 🟠 **Đặng Văn G** — còn 41 ngày"])]],
    en: [["me", "is my certificate still valid? my ID is 9001"], ["bot", L(["**Nguyen Van A** (9001) currently holds **3 valid certificates**:", "", "• ✅ **Gelcoat Repair** — expires 02/04/2027 (178 days left)", "• ✅ **Duralac Application** — expires 18/03/2027", "• 🟠 **Secondary Bonding** — Assistant level, needs the upgrade exam for Master"])], ["me", "who is about to expire in Gelcoat?"], ["bot", L(["In the next 60 days, **Gelcoat** has **3 people** expiring:", "", "• 🔴 **Alex Moreno** — 12 days left", "• 🟠 **Sam Ortega** — 35 days left", "• 🟠 **Chris Lang** — 41 days left"])]] } });

add({ id: "ai_class_yday", cat: "ai", mod: "acme", cmd: "(chat tự nhiên)", tags: "tong ket lop hom qua ai duoc diem 10 doi nao chua dat class yesterday perfect score",
  t: { vi: "Kết quả lớp hôm qua, ai điểm 10?", en: "Yesterday's class results, who scored 10?" },
  d: { vi: "Bot tìm đúng buổi theo \"hôm qua\" hoặc tên môn rồi trả bảng điểm, người đạt 10, người chưa đạt.", en: "The bot finds the right session from \"yesterday\" or a course name and returns the scores, perfect-10s and anyone who failed." },
  who: { vi: "Quyền Acme Marine", en: "Acme Marine access" },
  chat: {
    vi: [["me", "tổng kết lớp hôm qua, ai được điểm 10?"], ["bot", L(["Lớp **GWI-005 Sửa Chữa Gelcoat** (hôm qua 05/10) có **9 người**, **đạt 9/9**, điểm trung bình **9.1**.", "", "• 🏆 **Điểm 10:** Nguyễn Văn A", "• 🥈 **9.5:** Trần Văn B", "• 📌 Thấp nhất: 8.0 (vẫn đạt Thợ Chính)", "", "👉 Gõ /tongket 05/10 để xem bảng đầy đủ."])]],
    en: [["me", "summary of yesterday's class, who scored 10?"], ["bot", L(["The **GWI-005 Gelcoat Repair** class (yesterday 05/10) had **9 people**, **9/9 passed**, average **9.1**.", "", "• 🏆 **Score 10:** Nguyen Van A", "• 🥈 **9.5:** Tran Van B", "• 📌 Lowest: 8.0 (still Master level)", "", "👉 Send /summary 05/10 for the full table."])]] } });

add({ id: "ai_missing", cat: "ai", mod: "erp", cmd: "(chat tự nhiên)", tags: "vat tu thieu don sc710 bao gio du hang missing materials order when complete",
  t: { vi: "\"Đơn SC710 thiếu gì, bao giờ đủ hàng?\"", en: "\"What is missing for order SC710, when complete?\"" },
  d: { vi: "Bot đọc tình trạng vật tư của đơn khách, nêu thiếu gì, bao nhiêu, và PO nào sẽ bù.", en: "The bot reads the customer order's material status: what is short, how many, and which PO will cover it." },
  who: { vi: "Quyền ERP", en: "ERP access" },
  chat: {
    vi: [["me", "đơn SC710 còn thiếu vật tư gì, bao giờ đủ hàng?"], ["bot", L(["Đơn **SC710** thiếu **3 / 148 dòng**:", "", "• 🔴 **28542** — HEATER EXHAUST CONNECTOR: thiếu **2**, PO về **09/10**", "• 🟠 **40211** — TANK FITTING 1\": thiếu **1**, PO về **12/10**", "• 🟠 **14137** — AFT WASTE TANK: thiếu **1**, **chưa có PO**", "", "👉 Dòng **14137** chưa có PO — nên báo Mua hàng đặt ngay để kịp tiến độ."])]],
    en: [["me", "what materials are short for order SC710 and when will it be complete?"], ["bot", L(["Order **SC710** is short on **3 of 148 lines**:", "", "• 🔴 **28542** — HEATER EXHAUST CONNECTOR: short **2**, PO arrives **09/10**", "• 🟠 **40211** — TANK FITTING 1\": short **1**, PO arrives **12/10**", "• 🟠 **14137** — AFT WASTE TANK: short **1**, **no PO yet**", "", "👉 Line **14137** has no PO — tell Purchasing to order now to keep the schedule."])]] } });

add({ id: "ai_whichmodel", cat: "ai", mod: "erp", cmd: "(chat tự nhiên)", tags: "keo sikaflex dung cho model nao part dung o dau which models bom",
  t: { vi: "\"Part này dùng cho model nào?\"", en: "\"Which models use this part?\"" },
  d: { vi: "Bot tra where-used rồi tóm tắt theo model, thay vì bắt bạn đọc từng BOM.", en: "The bot runs where-used and summarises by model instead of making you read each BOM." },
  who: { vi: "Quyền ERP / ERP cơ bản", en: "ERP / basic ERP access" },
  chat: {
    vi: [["me", "part 13937 dùng cho những model nào?"], ["bot", L(["Part **13937** (TOGGLE JAW SS 5/32\" X 1/4\") nằm trong **9 BOM**:", "", "• **AM1260** — 4 BOM (lifelines, bow rail)", "• **AM1370** — 3 BOM (lifelines, stern rail)", "• **AM1600** — 2 BOM (lifelines)", "", "👉 Cần xem cụm cụ thể thì hỏi \"13937 dùng ở BOM nào của 1370\"."])]],
    en: [["me", "which models use part 13937?"], ["bot", L(["Part **13937** (TOGGLE JAW SS 5/32\" X 1/4\") appears in **9 BOMs**:", "", "• **AM1260** — 4 BOMs (lifelines, bow rail)", "• **AM1370** — 3 BOMs (lifelines, stern rail)", "• **AM1600** — 2 BOMs (lifelines)", "", "👉 For the exact assemblies ask \"which 1370 BOMs use 13937\"."])]] } });

add({ id: "ai_nomatch", cat: "ai", mod: "erp", cmd: "(chat tự nhiên)", tags: "thung nuoc ban laminate khong tim thay ma part thanh that khong doan not found honest",
  t: { vi: "Không tìm thấy thì nói thẳng (không đoán)", en: "Says so when nothing matches (no guessing)" },
  d: { vi: "Khi không có mã khớp (vd chi tiết tự đúc laminate), bot không đưa mã gần giống; phân biệt mã gói hệ thống với mã part và hỏi lại thông tin còn thiếu.", en: "When nothing matches (e.g. an in-house laminated item) the bot won't offer a look-alike; it separates system-package codes from part codes and asks for what's missing." },
  who: { vi: "Quyền ERP", en: "ERP access" },
  chat: {
    vi: [["me", "thùng nước bẩn laminate của tàu 1370 mã part nào?"], ["bot", L(["Mình **chưa tìm thấy mã part khớp** với thùng laminate này.", "", "• ⚠️ **1370-21-06** là **mã gói/hệ thống** (GREY WATER TANK SYSTEM), không phải mã của thùng.", "• ❓ \"Nước bẩn\" là **nước đen** (toilet) hay **nước xám** (bồn rửa, vòi sen)?", "", "👉 Cho mình biết loại nước và vị trí lắp (mạn trái/phải) hoặc hỏi bộ phận Kỹ thuật/Kho — chi tiết laminate đóng thủ công thường không có mã mua ngoài."])]],
    en: [["me", "what part number is the laminated dirty-water tank on the 1370?"], ["bot", L(["I **couldn't find a part number** that matches this laminated tank.", "", "• ⚠️ **1370-21-06** is a **system/package code** (GREY WATER TANK SYSTEM), not the tank's part number.", "• ❓ Is \"dirty water\" **black water** (toilet) or **grey water** (sink, shower)?", "", "👉 Tell me the water type and location (port/starboard) or ask Technical/Warehouse — hand-laminated items often have no purchased part number."])]] } });

add({ id: "ai_policy2", cat: "ai", mod: "hse", cmd: "(chat tự nhiên)", tags: "tang ca tinh luong hut thuoc xu phat ky luat overtime pay smoking penalty",
  t: { vi: "Chính sách: tăng ca, kỷ luật (có trích dẫn)", en: "Policy: overtime, discipline (cited)" },
  d: { vi: "Các câu hỏi đời thường về lương, phụ cấp, nội quy; công thức viết dạng chữ dễ đọc, kèm tên file và số trang.", en: "Everyday questions on pay, allowances, work rules; formulas are written in plain text with file name and page." },
  who: { vi: "Mọi bạn bè của bot", en: "Every friend of the bot" },
  chat: {
    vi: [["me", "tăng ca tính lương thế nào?"], ["bot", L(["Tiền lương làm thêm giờ được tính theo **hệ số** so với lương giờ bình thường:", "", "• 🌤 **Ngày thường:** 150%", "• 📅 **Ngày nghỉ hằng tuần:** 200%", "• 🎉 **Ngày lễ, Tết:** 300% (chưa kể lương ngày lễ)", "", "**Công thức:** Lương giờ × hệ số × số giờ tăng ca.", "", "(Nguồn: Acme_NQLD_General Company Policy.pdf, trang 41)"])], ["me", "hút thuốc trong xưởng bị xử phạt sao?"], ["bot", L(["Hút thuốc hoặc vứt tàn thuốc tại **khu vực cấm / dễ cháy nổ** là vi phạm nghiêm trọng:", "", "• 1️⃣ **Lần đầu:** khiển trách bằng văn bản", "• 2️⃣ **Tái phạm:** kỷ luật nặng hơn, có thể chuyển sang buộc thôi việc nếu gây nguy hiểm", "", "(Nguồn: Acme_HSE_Environmental and Hygiene Management Guideline_Rev01.pdf, trang 7)"])]],
    en: [["me", "how is overtime pay calculated?"], ["bot", L(["Overtime is paid at a **multiple** of the normal hourly rate:", "", "• 🌤 **Normal day:** 150%", "• 📅 **Weekly day off:** 200%", "• 🎉 **Public holiday:** 300% (excluding holiday pay)", "", "**Formula:** hourly rate × multiplier × overtime hours.", "", "(Source: Acme_NQLD_General Company Policy.pdf, page 41)"])], ["me", "what is the penalty for smoking in the workshop?"], ["bot", L(["Smoking or throwing cigarette butts in **no-smoking / flammable areas** is a serious violation:", "", "• 1️⃣ **First offence:** written warning", "• 2️⃣ **Repeat:** heavier discipline, up to dismissal if it creates danger", "", "(Source: Acme_HSE_Environmental and Hygiene Management Guideline_Rev01.pdf, page 7)"])]] } });

add({ id: "ai_policyfile", cat: "ai", mod: "hse", cmd: "(chat tự nhiên)", tags: "gui file tai lieu goc pdf nguon policy chinh sach xem ban goc send file source document original",
  t: { vi: "Xin xem / nhận file tài liệu gốc (PDF)", en: "Ask for the original document (PDF)" },
  d: { vi: "Mỗi câu trả lời chính sách đều ghi nguồn (tên file + trang). Muốn đọc bản gốc chỉ cần nói \"gửi mình file đó\": bot gửi đúng file PDF kèm dung lượng. Danh bạ và danh sách nhân viên có dữ liệu cá nhân nên không gửi file gốc.", en: "Every policy answer cites its source (file + page). To read the original just say \"send me that file\": the bot sends the exact PDF with its size. The directory and employee list contain personal data, so their originals are never sent." },
  who: { vi: "Mọi bạn bè của bot (đã xác minh)", en: "Every verified friend of the bot" },
  chat: {
    vi: [["me", "phụ cấp công tác phí khi đi công tác nước ngoài là bao nhiêu?"], ["bot", L(["# 🌏 CÔNG TÁC NƯỚC NGOÀI", "• **Công tác phí:** 500.000 vnđ / đêm (hỗ trợ thêm thức ăn, đồ uống, tiêu vặt không cần hóa đơn).", "", "(Nguồn: Acme-HR-SOP-04_Travel & Expense Policy_VNese version_29012024.pdf, trang 2)"])], ["me", "gửi mình file tài liệu đó để đọc"], ["bot", "[file:Acme-HR-SOP-04_Travel & Expense Policy_VNese version_29012024.pdf]\n📎 Tài liệu gốc: Acme-HR-SOP-04_Travel & Expense Policy_VNese version_29012024.pdf (1,6 MB)"], ["me", "gửi cả file danh sách nhân viên luôn"], ["bot", "Danh sách nhân viên và danh bạ có thông tin cá nhân nên mình không gửi file gốc. Anh/chị cần số điện thoại hay chức danh của ai, cứ hỏi mình (cần có ít nhất một quyền) hoặc nhắn \"xin quyền <tên quyền>\" nếu chưa có quyền nào."]],
    en: [["me", "what is the allowance for overseas business trips?"], ["bot", L(["# 🌏 OVERSEAS TRIPS", "• **Per-diem:** 500,000 VND / night (covers extra food, drinks and small expenses without receipts).", "", "(Source: Acme-HR-SOP-04_Travel & Expense Policy_English Version_29012024.pdf, page 2)"])], ["me", "send me that document to read"], ["bot", "[file:Acme-HR-SOP-04_Travel & Expense Policy_English Version_29012024.pdf]\n📎 Original document: Acme-HR-SOP-04_Travel & Expense Policy_English Version_29012024.pdf (1.5 MB)"], ["me", "also send the employee list file"], ["bot", "The employee list and phone directory contain personal data, so I don't send the original files. Ask me for anyone's phone number or job title (you need at least one access module), or reply \"request access <module>\" if you have none yet."]] } });

add({ id: "friend_verify", cat: "base", mod: "any", cmd: "(kết bạn với bot)", tags: "ket ban zalo xac minh danh tinh msnv ho ten chao mung quyen xin quyen friend verify identity welcome request access",
  t: { vi: "Kết bạn Zalo → xác minh nhân viên → xin quyền", en: "Add on Zalo → verify identity → request access" },
  d: { vi: "Quét mã QR kết bạn, bot tự đồng ý và hỏi MSNV + họ tên, đối chiếu danh sách nhân viên (và danh bạ để ra đúng phòng ban, chức danh). Xác nhận xong bot chào mừng, liệt kê các quyền và nhận yêu cầu xin thêm quyền. Chưa xác minh thì bot không trả lời gì khác.", en: "Scan the QR to add the bot; it auto-accepts and asks for your employee ID + full name, checked against the employee list (and phone directory for the exact department and job title). Once confirmed the bot welcomes you, lists the access modules and takes requests for more. Until verified the bot answers nothing else." },
  who: { vi: "Mọi nhân viên Acme", en: "Every Acme employee" },
  chat: {
    vi: [["sys", "Bạn quét mã QR của bot và gửi lời mời kết bạn"], ["sys", "Bot tự động đồng ý kết bạn"], ["bot", L(["👋 Xin chào Văn A! Mình là trợ lý Zalo của Acme Marine Catamarans (Acme).", "🔐 Để dùng bot, vui lòng xác nhận bạn là nhân viên Acme: trả lời tin này bằng MSNV và Họ tên (ví dụ: 145 Lê Văn C).", "⏳ Tài khoản chưa xác nhận trong 24 giờ sẽ tự động bị hủy kết bạn.", "🌐 Đổi ngôn ngữ: gõ /lang vi (tiếng Việt) hoặc /lang en (English)."])],
      ["me", "tồn kho part 28542 còn không?"], ["bot", L(["Mình chưa đọc được MSNV và họ tên đầy đủ.", "🔐 Để dùng bot, vui lòng xác nhận bạn là nhân viên Acme: trả lời tin này bằng MSNV và Họ tên (ví dụ: 145 Lê Văn C)."])],
      ["me", "mã số 9001 Nguyễn Văn A"], ["bot", L(["Có phải anh/chị Nguyễn Văn A (MSNV 9001), phòng Gelcoat – Công nhân không ạ?", "Trả lời \"đúng\" để xác nhận, hoặc \"không\" nếu chưa đúng."])],
      ["me", "đúng"], ["bot", L(["✅ Cảm ơn anh/chị! Chào mừng anh/chị Nguyễn Văn A (Gelcoat) đến với Zalo bot của Acme Marine Catamarans (Acme).", "• Anh/chị có thể hỏi ngay về quy định công ty: an toàn lao động, nội quy, nghỉ phép, thai sản, tăng ca…", "• Các mảng khác cần được cấp quyền: xem danh sách quyền ở tin kế tiếp rồi nhắn \"xin quyền <tên quyền>\" (ví dụ: xin quyền acme erp).", "• Gõ /help để xem lệnh • Đổi ngôn ngữ: /lang vi hoặc /lang en."])],
      ["bot", L(["🔑 CÁC QUYỀN CỦA BOT", "• 📜 Chính sách công ty (HR/HSE) — anh/chị ĐÃ CÓ", "• 📚 acme — hồ sơ nhân viên, quy trình, báo cáo, lịch & tổng kết huấn luyện, chứng chỉ", "• 📦 erp — ERP đầy đủ: part, giá/cost, tồn kho, BOM, PO…", "• 📦 erplite — ERP cơ bản (không giá): tra part, tồn kho, vị trí kệ", "• 📝 cid — tra cứu CR, tạo yêu cầu CR", "• 🖥 server — tình trạng máy chủ", "👉 Cần quyền nào, nhắn: xin quyền acme erp"])],
      ["sys", "→ Admin nhận thông báo \"nhân viên mới đã xác minh\" kèm MSNV, phòng ban, UID"],
      ["me", "xin quyền acme erplite"], ["bot", "✅ Mình đã gửi yêu cầu cấp quyền 📚 Knowledge, 📦 ERP cơ bản cho admin. Khi được cấp bot sẽ nhắn báo."]],
    en: [["sys", "You scan the bot's QR code and send a friend request"], ["sys", "The bot accepts automatically"], ["bot", L(["👋 Hello Van An! I'm the Zalo assistant of Acme Marine Catamarans (Acme).", "🔐 To use the bot, please confirm you are a Acme employee: reply with your employee ID and full name (e.g. 145 Le Van C).", "⏳ Accounts not verified within 24 hours are automatically unfriended.", "🌐 Change language: send /lang vi (Vietnamese) or /lang en (English)."])],
      ["me", "is part 28542 in stock?"], ["bot", L(["I couldn't read an employee ID and full name.", "🔐 To use the bot, please confirm you are a Acme employee: reply with your employee ID and full name (e.g. 145 Le Van C)."])],
      ["me", "my ID is 9001 Nguyen Van A"], ["bot", L(["Are you Nguyen Van A (ID 9001), department Gelcoat – Worker?", "Reply \"yes\" to confirm or \"no\" if not."])],
      ["me", "yes"], ["bot", L(["✅ Thank you! Welcome Nguyen Van A (Gelcoat) to the Acme Marine Catamarans (Acme) Zalo bot.", "• You can ask about company policy right away: safety, work rules, leave, maternity, overtime…", "• Other areas need access: see the list in the next message, then reply \"request access <module>\" (e.g. request access acme erp).", "• Send /help for commands • Change language: /lang vi or /lang en."])],
      ["bot", L(["🔑 BOT ACCESS MODULES", "• 📜 Company policy (HR/HSE) — you ALREADY HAVE this", "• 📚 acme — employee profiles, procedures, reports, training schedule & summaries, certificates", "• 📦 erp — full ERP: parts, price/cost, stock, BOM, PO…", "• 📦 erplite — basic ERP (no price): part lookup, stock, shelf location", "• 📝 cid — CR lookup, create CR requests", "• 🖥 server — server status", "👉 To request access, message: request access acme erp"])],
      ["sys", "→ The admin gets a \"new employee verified\" notice with ID, department and UID"],
      ["me", "request access acme erplite"], ["bot", "✅ I've sent your request for 📚 Knowledge, 📦 Basic ERP to the admin. You'll be notified when it is granted."]] } });

add({ id: "friend_unverified", cat: "base", mod: "any", cmd: "(không xác minh)", tags: "khong xac minh 24 gio huy ket ban nhac nho sai thong tin unverified unfriend reminder wrong details",
  t: { vi: "Không xác minh trong 24 giờ → bot nhắc rồi hủy kết bạn", en: "Not verified in 24h → reminder, then unfriended" },
  d: { vi: "Khai sai thì được thử lại (3 lần, sau đó chuyển admin). Sau 12 giờ bot nhắc; quá 24 giờ bot gửi cảnh báo rồi tự hủy kết bạn. Người lạ có mã QR cũng không dùng được bot.", en: "Wrong details can be retried (3 tries, then handed to the admin). After 12 hours the bot reminds; after 24 hours it sends a warning and unfriends automatically. A stranger with the QR code can't use the bot." },
  who: { vi: "Mọi người mới kết bạn", en: "Everyone who just added the bot" },
  chat: {
    vi: [["me", "mã 123 Người Lạ Mặt"], ["bot", "Mình chưa thấy MSNV và họ tên này trong danh sách nhân viên. Anh/chị kiểm tra lại giúp (còn 2 lần), ví dụ: 145 Lê Văn C."], ["sys", "… 12 giờ sau, vẫn chưa xác minh …"], ["bot", "⏰ Nhắc: bạn còn khoảng 12 giờ để xác nhận danh tính, sau đó bot sẽ tự hủy kết bạn.\n🔐 Để dùng bot, vui lòng xác nhận bạn là nhân viên Acme: trả lời tin này bằng MSNV và Họ tên."], ["sys", "… quá 24 giờ …"], ["bot", "⛔ Đã quá 24 giờ mà tài khoản chưa được xác nhận là nhân viên Acme nên bot tự động hủy kết bạn. Nếu cần dùng bot, hãy kết bạn lại và trả lời MSNV + Họ tên."]],
    en: [["me", "ID 123 Random Stranger"], ["bot", "I can't find this ID and name in the employee list. Please check and try again (2 left), e.g. 145 Le Van C."], ["sys", "… 12 hours later, still not verified …"], ["bot", "⏰ Reminder: about 12 hours left to verify, after which the bot will unfriend you.\n🔐 To use the bot, please confirm you are a Acme employee: reply with your employee ID and full name."], ["sys", "… after 24 hours …"], ["bot", "⛔ 24 hours have passed without verification as a Acme employee, so the bot is removing you from its friends. To use the bot, add it again and reply with your employee ID + full name."]] } });

/* ───────────────────────── TỰ ĐỘNG (không cần hỏi) ───────────────────────── */
const AUTO = [
  { id: "a_remind", icon: "alarm-clock", when: { vi: "Trước mỗi buổi huấn luyện", en: "Before each training session" }, t: { vi: "Nhắc lịch huấn luyện vào nhóm", en: "Training reminder to the group" },
    msg: { vi: L(["# ⏰ NHẮC LỊCH HUẤN LUYỆN HÔM NAY", "⏰ 16:00 - 17:20 • 📍 Phòng Huấn Luyện - Site B", "📚 GWI-005 Sửa Chữa Gelcoat", "👥 DANH SÁCH THAM DỰ (10 người)", " 1. Nguyễn Văn A | 9001 | Công nhân | Gelcoat", "⏰ Vui lòng có mặt trước giờ huấn luyện 5 phút."]),
           en: L(["# ⏰ TODAY'S TRAINING REMINDER", "⏰ 16:00 - 17:20 • 📍 Site B - Training Room", "📚 GWI-005 Gelcoat Repair", "👥 ATTENDEES (10)", " 1. Nguyen Van A | 9001 | Worker | Gelcoat", "⏰ Please arrive 5 minutes before the session."]) } },
  { id: "a_results", icon: "bar-chart-3", when: { vi: "Sau mỗi buổi học", en: "After each session" }, t: { vi: "Tổng kết điểm tự động", en: "Automatic score summary" },
    msg: { vi: L(["# 📊 TỔNG KẾT LỚP 02/10/2026", "📚 GWI-005 Sửa Chữa Gelcoat • 9 người • Đạt 9/9", "🏆 Điểm 10: Nguyễn Văn A"]), en: L(["# 📊 CLASS SUMMARY 02/10/2026", "📚 GWI-005 Gelcoat Repair • 9 people • Passed 9/9", "🏆 Perfect 10: Nguyen Van A"]) } },
  { id: "a_video", icon: "film", when: { vi: "Khi có báo cáo/video mới", en: "When a new report/video appears" }, t: { vi: "Tự đăng video buổi huấn luyện", en: "Auto-post the training video" },
    msg: { vi: L(["🎬 VIDEO BUỔI HUẤN LUYỆN", "📅 02/10/2026", "━━━━━━━━", "🇻🇳 Sửa Chữa Gelcoat", "🇬🇧 GWI-005 Gelcoat Repair", "https://www.youtube.com/watch?v=xxxxxxxxxxx"]), en: L(["🎬 TRAINING SESSION VIDEO", "📅 02/10/2026", "━━━━━━━━", "🇻🇳 Sửa Chữa Gelcoat", "🇬🇧 GWI-005 Gelcoat Repair", "https://www.youtube.com/watch?v=xxxxxxxxxxx"]) } },
  { id: "a_expiry", icon: "hourglass", when: { vi: "Định kỳ", en: "Periodically" }, t: { vi: "Cảnh báo chứng chỉ sắp hết hạn", en: "Certificate expiry alerts" },
    msg: { vi: L(["# ⏳ CHỨNG CHỈ SẮP HẾT HẠN", "• 🔴 Phạm Văn D — Sửa Gelcoat — còn 12 ngày", "> Nhân viên đã nghỉ việc được loại khỏi cảnh báo."]), en: L(["# ⏳ CERTIFICATES EXPIRING SOON", "• 🔴 Alex Moreno — Gelcoat Repair — 12 days left", "> Resigned employees are excluded from alerts."]) } },
  { id: "a_cid", icon: "git-pull-request", when: { vi: "Mỗi 5 phút quét CID", en: "CID scanned every 5 minutes" }, t: { vi: "Thông báo CR mới / đổi giai đoạn / quá hạn", en: "New CR / stage change / overdue alerts" },
    msg: { vi: L(["# 🆕 CR MỚI: CR-270", "**Replace hatch seal** • ⚡ Major", "Gửi bởi Trần Văn B • Giai đoạn 1/5: Vấn đề", "🔗 https://intranet.example.com/CID_System/"]), en: L(["# 🆕 NEW CR: CR-270", "**Replace hatch seal** • ⚡ Major", "By Tran Van B • Stage 1/5: Problem", "🔗 https://intranet.example.com/CID_System/"]) } },
  { id: "a_cidrem", icon: "bell", when: { vi: "Thứ 3 & thứ 5 08:00 • Thứ 2 08:00", en: "Tue & Thu 08:00 • Mon 08:00" }, t: { vi: "Nhắc CR chờ quyết định & tổng hợp tuần", en: "Pending-decision reminders & weekly roll-up" },
    msg: { vi: L(["# 🔔 NHẮC: CR CHỜ QUYẾT ĐỊNH (3)", "• CR-268 | Flex Solar panel air bubbles", "• CR-260 | Long term storage of engines", "Xem bảng theo dõi: https://intranet.example.com/CID_System/"]), en: L(["# 🔔 REMINDER: CRs AWAITING DECISION (3)", "• CR-268 | Flex Solar panel air bubbles", "• CR-260 | Long term storage of engines", "Dashboard: https://intranet.example.com/CID_System/"]) } },
  { id: "a_watch", icon: "eye", when: { vi: "Khi part thay đổi", en: "When a watched part changes" }, t: { vi: "Cảnh báo part đang theo dõi", en: "Watched-part alerts" },
    msg: { vi: L(["# 🔔 PART 28542 CÓ PO VỀ", "📥 Đã nhận 7 ST • Net 0,00 ✅ hết thiếu"]), en: L(["# 🔔 PART 28542 — PO RECEIVED", "📥 Received 7 ST • Net 0.00 ✅ no longer short"]) } },
  { id: "a_weekly", icon: "file-bar-chart", when: { vi: "Hàng tuần", en: "Weekly" }, t: { vi: "Báo cáo tuần: truy cập, lỗi, sử dụng bot", en: "Weekly report: traffic, errors, bot usage" },
    msg: { vi: L(["# 📈 BÁO CÁO TUẦN", "🌐 Lượt truy cập: 2,245 • ❗ Lỗi 5xx: 0", "🤖 Bot: 312 lượt • 41 người dùng"]), en: L(["# 📈 WEEKLY REPORT", "🌐 Visits: 2,245 • ❗ 5xx errors: 0", "🤖 Bot: 312 requests • 41 users"]) } },
  { id: "a_health", icon: "heart-pulse", when: { vi: "Liên tục", en: "Continuously" }, t: { vi: "Giám sát sức khoẻ hệ thống → cảnh báo Telegram", en: "System health monitoring → Telegram alerts" },
    msg: { vi: L(["🔴 Zalo bot: dịch vụ CID không phản hồi 3 lần liên tiếp", "🟢 Đã phục hồi sau 4 phút"]), en: L(["🔴 Zalo bot: CID service not responding 3 times in a row", "🟢 Recovered after 4 minutes"]) } },
  { id: "a_welcome", icon: "hand-heart", when: { vi: "Khi có thành viên mới vào nhóm", en: "When a new member joins a group" }, t: { vi: "Chào thành viên mới & hướng dẫn dùng bot", en: "Welcome new members & how to use the bot" },
    msg: { vi: L(["👋 Chào mừng **Trần Văn B** vào nhóm Acme-Phòng Huấn Luyện!", "💡 Kết bạn với bot để hỏi quy định công ty, lịch huấn luyện…"]), en: L(["👋 Welcome **Tran Van B** to the Acme-Training Room group!", "💡 Add the bot to ask about company policies, the training schedule…"]) } },
];


/* Thứ tự hiển thị: nhóm "Phân quyền & Tiện ích" (kết bạn, xác minh, /help…) đứng ĐẦU danh sách vì là bước đầu tiên của người mới */
{
  const i = CATS.findIndex((c) => c.id === "base");
  if (i > 0) CATS.unshift(...CATS.splice(i, 1));
  const BASE_ORDER = ["friend_verify", "friend_unverified", "ai_lang", "help", "typo", "noaccess"];
  const rank = (s) => CATS.findIndex((c) => c.id === s.cat) * 1000 + (s.cat === "base" ? (BASE_ORDER.indexOf(s.id) + 1 || 99) : 0);
  SC.sort((a, b) => rank(a) - rank(b));
}

/* Ma trận phân quyền: [tính năng vi, en, friend, acme, erp, erplite, cid, server, admin] — 1 = có */
const MATRIX = [
  [["Hỏi chính sách HR/HSE (có trích dẫn)", "HR/HSE policy Q&A (cited)"], 1, 1, 1, 1, 1, 1],
  [["Danh bạ, sơ đồ tổ chức, link các trang web", "Directory, org chart, website links"], 0, 1, 1, 1, 1, 1],
  [["Hồ sơ nhân viên, quy trình, báo cáo, tổng kết, lịch, chứng chỉ", "Profiles, procedures, reports, summaries, schedule, certificates"], 0, 1, 0, 0, 0, 0],
  [["Tra part (tồn kho, vị trí, ảnh/bản vẽ) & where-used", "Part lookup (stock, location, photo/drawing) & where-used"], 0, 0, 1, 1, 0, 0],
  [["Giá, cost, PO, báo giá, BOM, vật tư thiếu, theo dõi part", "Price, cost, PO, quotes, BOM, missing materials, part watch"], 0, 0, 1, 0, 0, 0],
  [["Chụp ảnh tìm part", "Photo part search"], 0, 0, 1, 1, 0, 0],
  [["CID: tra CR, tạo yêu cầu CR, nhận thông báo CR", "CID: CR lookup, create CR request, CR notifications"], 0, 0, 0, 0, 1, 0],
  [["Tình trạng máy chủ, lưu lượng & lỗi web", "Server status, traffic & web errors"], 0, 0, 0, 0, 0, 1],
];
