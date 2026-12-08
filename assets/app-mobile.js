/* 校園 APP 雛型（手機版型）：中越雙語、角色切換、底部分頁。無後端、無真實功能。 */
(function () {
  var T = {
    appName: ['臺校 Campus', 'Campus Trường Đài'], school: ['胡志明市臺灣學校', 'Trường Đài Bắc TP.HCM'],
    proto: ['雛型／無功能', 'Bản mẫu / Không có chức năng'], role: ['示範角色', 'Vai trò mẫu'],
    r_student: ['學生', 'Học sinh'], r_parent: ['家長', 'Phụ huynh'], r_teacher: ['教師（導師）', 'Giáo viên (GVCN)'], r_staff: ['行政主管', 'Quản lý hành chính'], r_guard: ['警衛／校門讀卡', 'Bảo vệ / Đầu đọc thẻ cổng'],
    n_student: ['林子晴', 'Lâm Tử Tình'], n_parent: ['林子晴的家長', 'Phụ huynh của Lâm Tử Tình'], n_teacher: ['陳怡君 老師', 'Cô Trần Di Quân'], n_staff: ['王主任（總務處）', 'Chủ nhiệm Vương (Phòng Tổng vụ)'], n_guard: ['東側校門 讀卡機', 'Đầu đọc thẻ cổng Đông'],
    cls: ['八年二班', 'Lớp 8/2'],
    t_home: ['首頁', 'Trang chủ'], t_inbox: ['訊息', 'Tin nhắn'], t_profile: ['個人', 'Cá nhân'], t_records: ['紀錄', 'Hồ sơ'], t_approve: ['簽核', 'Phê duyệt'], t_board: ['看板', 'Bảng số liệu'], t_reader: ['讀卡', 'Đọc thẻ'], t_log: ['進出', 'Ra vào'],
    p_gate: ['到離校紀錄', 'Giờ đến / về trường'], p_attendance: ['出缺勤查詢', 'Tra cứu chuyên cần'], p_leave: ['線上請假', 'Xin nghỉ trực tuyến'], p_leaveList: ['請假紀錄', 'Lịch sử xin nghỉ'],
    p_notices: ['校園公告', 'Thông báo trường'], p_calendar: ['行事曆', 'Lịch học vụ'], p_fees: ['繳費查詢', 'Tra cứu học phí'], p_card: ['學生證資訊', 'Thẻ học sinh'], p_contact: ['緊急聯絡資料', 'Liên hệ khẩn cấp'],
    p_inbox: ['通知中心', 'Trung tâm thông báo'], p_profile: ['個人設定', 'Cài đặt cá nhân'], p_rollcall: ['每日點名', 'Điểm danh hằng ngày'], p_makeup: ['異常補登', 'Bổ sung bất thường'],
    p_leaveApprove: ['學生假單審核', 'Duyệt đơn nghỉ học sinh'], p_approvals: ['簽核待辦', 'Chờ phê duyệt'], p_apply: ['行政申請', 'Đơn hành chính'], p_mayo: ['個人差勤／請假', 'Chấm công / Nghỉ phép cá nhân'],
    p_dashboard: ['即時數據看板', 'Bảng số liệu tức thời'], p_reader: ['校門讀卡機示範', 'Mô phỏng đầu đọc thẻ cổng'], p_gateLog: ['今日進出紀錄', 'Ra vào hôm nay'],
    today: ['今日到離校', 'Đến / về hôm nay'], arrive: ['到校', 'Đến trường'], leaveSchool: ['離校', 'Về'], viaCard: ['學生證感應・東側校門', 'Quẹt thẻ học sinh · Cổng Đông'],
    noRecord: ['尚無感應紀錄', 'Chưa có lượt quẹt thẻ'], seeAll: ['查看全部', 'Xem tất cả'], back: ['返回', 'Quay lại'],
    cardSlogan: ['一張學生證，連起每一天的安心。', 'Một chiếc thẻ học sinh, an tâm mỗi ngày.'],
    nt1: ['校園運動會 11 月 6 日舉行，歡迎親師生參與。', 'Hội thao trường diễn ra ngày 6/11, kính mời phụ huynh tham gia.'], nt2: ['期中評量 11 月 10 日起，請同學提前準備。', 'Kiểm tra giữa kỳ từ ngày 10/11, các em chuẩn bị trước.'], nt3: ['12 月 1 日起冬季制服換季。', 'Từ 1/12 chuyển sang đồng phục mùa đông.'],
    ev1: ['11/06 校園運動會', '06/11 Hội thao trường'], ev2: ['11/10–11/12 期中評量', '10/11–12/11 Kiểm tra giữa kỳ'], ev3: ['11/20 親師座談', '20/11 Họp phụ huynh'], ev4: ['12/25 耶誕活動', '25/12 Hoạt động Giáng sinh'],
    present: ['出席', 'Có mặt'], late: ['遲到', 'Đi trễ'], onLeave: ['請假', 'Nghỉ phép'], absent: ['缺曠', 'Vắng'], early: ['早退', 'Về sớm'], thisMonth: ['本月統計', 'Thống kê tháng này'],
    child: ['子女', 'Con'], leaveType: ['假別', 'Loại nghỉ'], sick: ['病假', 'Nghỉ ốm'], personal: ['事假', 'Nghỉ việc riêng'], official: ['公假', 'Nghỉ công vụ'], date: ['日期', 'Ngày'], periods: ['節次', 'Tiết'], allDay: ['全天', 'Cả ngày'],
    reason: ['事由', 'Lý do'], reasonPh: ['例：發燒就醫', 'VD: Sốt, đi khám'], attach: ['附件（證明）', 'Đính kèm (giấy tờ)'], choose: ['選擇檔案', 'Chọn tệp'], submit: ['送出申請', 'Gửi đơn'],
    track: ['審核進度', 'Tiến độ duyệt'], s_apply: ['家長申請', 'Phụ huynh gửi'], s_teacher: ['導師核准', 'GVCN duyệt'], s_office: ['學務處備查', 'Phòng Học vụ ghi nhận'],
    pending: ['待審核', 'Chờ duyệt'], approved: ['已核准', 'Đã duyệt'], rejected: ['已退回', 'Bị trả lại'], paid: ['已繳', 'Đã đóng'], unpaid: ['未繳', 'Chưa đóng'],
    f1: ['115 學年第 1 學期 學雜費', 'Học phí HK1 năm học 115'], f2: ['營養午餐費（11 月）', 'Tiền ăn trưa (tháng 11)'], f3: ['家長費', 'Phí phụ huynh'], viewBill: ['查看收費單', 'Xem phiếu thu'],
    cardNo: ['卡號', 'Số thẻ'], cardOk: ['卡片狀態：正常', 'Trạng thái thẻ: Bình thường'], reportLost: ['申請掛失', 'Báo mất thẻ'],
    c1: ['父親 林大明（手機 09xx-xxx-123）', 'Cha: Lâm Đại Minh (ĐT 09xx-xxx-123)'], c2: ['母親 阮氏蘭（手機 09xx-xxx-456）', 'Mẹ: Nguyễn Thị Lan (ĐT 09xx-xxx-456)'], contactNote: ['聯絡地址變更請洽學務處。', 'Thay đổi địa chỉ vui lòng liên hệ Phòng Học vụ.'],
    m1: ['林子晴 07:32 已到校（學生證感應）', 'Lâm Tử Tình đã đến trường lúc 07:32 (quẹt thẻ)'], m2: ['請假申請已由導師核准', 'Đơn xin nghỉ đã được GVCN duyệt'], m3: ['11 月營養午餐費收費單已開立', 'Đã lập phiếu thu tiền ăn trưa tháng 11'], m4: ['您有 3 筆單據待簽核', 'Bạn có 3 đơn chờ phê duyệt'], m5: ['預算警示：教學設備科目已使用 92%', 'Cảnh báo ngân sách: mục thiết bị dạy học đã dùng 92%'],
    unread: ['未讀', 'Chưa đọc'], lang: ['介面語言', 'Ngôn ngữ'], account: ['帳號', 'Tài khoản'], bind: ['綁定子女', 'Con đã liên kết'], logout: ['登出', 'Đăng xuất'], pushSet: ['推播設定', 'Cài đặt thông báo'],
    markAll: ['全部出席', 'Tất cả có mặt'], saveRoll: ['送出點名', 'Gửi điểm danh'], rollNote: ['已感應到校者自動帶入「出席」，導師可修正。', 'Học sinh đã quẹt thẻ tự động ghi “Có mặt”, GVCN có thể sửa.'],
    student: ['學生', 'Học sinh'], forgotCard: ['忘帶學生證', 'Quên thẻ học sinh'], readerFail: ['讀卡失敗', 'Đọc thẻ lỗi'], type: ['類型', 'Loại'], time: ['時間', 'Thời gian'], makeupNote: ['送出後由學務處審核，核准才寫入紀錄。', 'Sau khi gửi, Phòng Học vụ duyệt rồi mới ghi nhận.'],
    approve: ['核准', 'Duyệt'], reject: ['退回', 'Trả lại'], addSign: ['加簽', 'Thêm người ký'],
    a1: ['請購單 PR-115-0231 教學投影機 2 台', 'Phiếu đề nghị mua PR-115-0231: 2 máy chiếu'], a2: ['報修單 RP-115-0102 三樓飲水機漏水', 'Phiếu sửa chữa RP-115-0102: máy nước tầng 3 rò rỉ'], a3: ['場地借用 VN-115-0045 禮堂 11/20', 'Mượn địa điểm VN-115-0045: Hội trường 20/11'], a4: ['資產異動 AS-115-0019 筆電移轉', 'Điều chuyển tài sản AS-115-0019: laptop'], a5: ['物品請領 RQ-115-0077 白板筆 20 支', 'Lĩnh vật tư RQ-115-0077: 20 bút lông bảng'],
    budgetOk: ['預算可用', 'Còn ngân sách'], budgetWarn: ['超過警示門檻，需加簽', 'Vượt ngưỡng cảnh báo, cần thêm người ký'],
    ap_repair: ['報修申請', 'Yêu cầu sửa chữa'], ap_pr: ['請購申請', 'Đề nghị mua sắm'], ap_req: ['物品請領', 'Lĩnh vật tư'], ap_venue: ['場地借用', 'Mượn địa điểm'], apNote: ['送出後進入簽核流程，可於「簽核待辦」追蹤。', 'Sau khi gửi sẽ vào quy trình duyệt, theo dõi tại “Chờ phê duyệt”.'],
    mayoTitle: ['人事考勤採用 Mayo 系統', 'Nhân sự & chấm công dùng hệ thống Mayo'], mayoBody: ['教職員個人請假、打卡查詢、假別餘額與薪資明細由 Mayo 系統提供，不在本雛型範圍。正式版將以連結或單一登入導向。', 'Nghỉ phép cá nhân, tra cứu chấm công, số ngày phép và bảng lương của giáo viên/nhân viên do hệ thống Mayo cung cấp, không nằm trong bản mẫu này. Bản chính thức sẽ liên kết hoặc đăng nhập một lần (SSO).'], openMayo: ['前往 Mayo（示意）', 'Mở Mayo (minh họa)'],
    rate: ['到校率', 'Tỷ lệ đến trường'], lateN: ['遲到人數', 'Số đi trễ'], absN: ['缺曠人數', 'Số vắng'], pendN: ['待審假單', 'Đơn nghỉ chờ duyệt'], byGrade: ['各學部到校率', 'Tỷ lệ theo cấp học'], kg: ['幼兒園', 'Mầm non'], pri: ['小學部', 'Tiểu học'], sec: ['中學部', 'Trung học'],
    readerNote: ['模擬校門讀卡機收到實體學生證卡號；APP 不提供手機打卡。', 'Mô phỏng đầu đọc thẻ ở cổng nhận số thẻ học sinh; ứng dụng không chấm công bằng điện thoại.'],
    tapIn: ['感應入校', 'Quẹt thẻ vào'], tapOut: ['感應離校', 'Quẹt thẻ ra'], online: ['設備連線中', 'Thiết bị trực tuyến'], offline: ['設備離線（暫存）', 'Thiết bị ngoại tuyến (lưu tạm)'], toggleNet: ['切換連線狀態', 'Chuyển trạng thái mạng'],
    evIn: ['入校', 'Vào'], evOut: ['離校', 'Ra'], queued: ['暫存待回補', 'Lưu tạm chờ đồng bộ'], synced: ['已同步・已推播家長', 'Đã đồng bộ · Đã báo phụ huynh'], selCard: ['學生證', 'Thẻ học sinh'],
    gl1: ['07:32 林子晴 入校', '07:32 Lâm Tử Tình vào'], gl2: ['07:35 黃家豪 入校', '07:35 Hoàng Gia Hào vào'], gl3: ['07:41 阮明安 入校（遲到）', '07:41 Nguyễn Minh An vào (trễ)'], gl4: ['16:05 林子晴 離校', '16:05 Lâm Tử Tình ra'],
    protoMsg: ['雛型／無功能：此操作僅示意', 'Bản mẫu: thao tác này chỉ minh họa'], sentMsg: ['雛型：已模擬送出，正式版將進入簽核流程', 'Bản mẫu: đã mô phỏng gửi, bản chính thức sẽ vào quy trình duyệt'],
    caseNo: ['案號 TS11501001・網頁雛型 v0.2', 'Mã gói thầu TS11501001 · Bản mẫu web v0.2'], toBack: ['學務後台（網頁）', 'Quản trị Học vụ (web)'], toPortal: ['回雛型入口', 'Về trang chính bản mẫu'],
    /* v0.2：外框說明面板、標題（HCM-02） */
    docTitle: ['校園 APP｜臺校人會總系統 雛型', 'APP trường học | Bản mẫu hệ thống Trường Đài Bắc'],
    si_title: ['APP 雛型說明', 'Giới thiệu bản mẫu APP'],
    si_p1: ['手機版型（390×844）。右上可切換<b>繁中／Tiếng Việt</b>與<b>示範角色</b>（學生、家長、教師、行政主管、警衛／校門讀卡）。', 'Giao diện điện thoại (390×844). Góc trên bên phải có thể chuyển <b>繁中／Tiếng Việt</b> và <b>vai trò mẫu</b> (học sinh, phụ huynh, giáo viên, quản lý hành chính, bảo vệ / đầu đọc thẻ cổng).'],
    si_p2: ['到校／離校採<b>實體學生證感應校門讀卡機</b>，APP 不做手機打卡。', 'Giờ đến / về trường ghi nhận bằng <b>thẻ học sinh quẹt tại đầu đọc thẻ ở cổng trường</b>; ứng dụng không chấm công bằng điện thoại.'],
    si_p3: ['教職員個人差勤、請假、薪資採用 <b>Mayo</b>，不在本雛型。', 'Chấm công, nghỉ phép và lương cá nhân của giáo viên/nhân viên dùng hệ thống <b>Mayo</b>, không nằm trong bản mẫu này.'],
    si_portal: ['‹ 回雛型入口', '‹ Về trang chính bản mẫu'], si_back: ['學務後台（網頁）', 'Quản trị Học vụ (web)'], si_flow: ['APP 流程', 'Quy trình APP'], si_cov: ['需求覆蓋', 'Độ phủ yêu cầu'], si_cmn: ['共用平台', 'Nền tảng dùng chung'],
    si_quick: ['快速切換', 'Chuyển nhanh'], q_student: ['學生首頁', 'Trang chủ học sinh'], q_parent: ['家長首頁', 'Trang chủ phụ huynh'], q_teacher: ['教師首頁', 'Trang chủ giáo viên'], q_staff: ['行政主管', 'Quản lý hành chính'], q_guard: ['校門讀卡', 'Đầu đọc thẻ cổng'], q_notify: ['通知家長', 'Thông báo phụ huynh'], q_parentVi: ['家長（越文）', 'Phụ huynh (tiếng Việt)'],
    /* v0.2：示範學生姓名（HCM-04） */
    sn1: ['林子晴', 'Lâm Tử Tình'], sn2: ['黃家豪', 'Hoàng Gia Hào'], sn3: ['阮明安', 'Nguyễn Minh An'], sn4: ['陳品妤', 'Trần Phẩm Dư'], sn5: ['張宇翔', 'Trương Vũ Tường'], sn6: ['黎氏香', 'Lê Thị Hương'],
    /* v0.2：通知家長（G03） */
    p_notifyParent: ['通知家長', 'Thông báo phụ huynh'], np_target: ['通知對象（學生）', 'Người nhận (học sinh)'], np_type: ['通知類型', 'Loại thông báo'], np_abs: ['缺曠／未到校', 'Vắng / chưa đến trường'], np_health: ['身體不適', 'Không khỏe'], np_other: ['其他事項', 'Việc khác'],
    np_msg: ['訊息內容', 'Nội dung'], np_msgPh: ['例：今日 08:00 尚未到校，請協助確認。', 'VD: Đến 08:00 hôm nay con chưa đến trường, xin phụ huynh xác nhận.'], np_channel: ['送出方式：APP 推播＋站內通知；家長端依其語系顯示中文或越南文。', 'Gửi qua thông báo đẩy APP + tin nhắn trong ứng dụng; phụ huynh nhận theo ngôn ngữ đã chọn.'],
    np_send: ['送出通知', 'Gửi thông báo'], np_quick: ['點名異常一鍵通知', 'Thông báo nhanh học sinh bất thường'], np_sent: ['雛型：已模擬送出通知給家長', 'Bản mẫu: đã mô phỏng gửi thông báo cho phụ huynh'], np_history: ['近期通知紀錄', 'Thông báo gần đây'], np_read: ['家長已讀', 'Phụ huynh đã đọc'], np_unread: ['家長未讀', 'Phụ huynh chưa đọc'], np_all: ['全班家長', 'Tất cả phụ huynh trong lớp']
  };
  var ROLES = ['student', 'parent', 'teacher', 'staff', 'guard'];
  var TABS = {
    student: [['home', 't_home', '⌂'], ['gate', 't_records', '▤'], ['inbox', 't_inbox', '✉'], ['profile', 't_profile', '◉']],
    parent: [['home', 't_home', '⌂'], ['attendance', 't_records', '▤'], ['inbox', 't_inbox', '✉'], ['profile', 't_profile', '◉']],
    teacher: [['home', 't_home', '⌂'], ['approvals', 't_approve', '✔'], ['inbox', 't_inbox', '✉'], ['profile', 't_profile', '◉']],
    staff: [['home', 't_home', '⌂'], ['approvals', 't_approve', '✔'], ['dashboard', 't_board', '▦'], ['profile', 't_profile', '◉']],
    guard: [['reader', 't_reader', '▣'], ['gateLog', 't_log', '▤'], ['profile', 't_profile', '◉']]
  };
  var TILES = {
    student: ['gate', 'attendance', 'leave', 'notices', 'calendar', 'fees', 'card', 'inbox'],
    parent: ['gate', 'attendance', 'leave', 'leaveList', 'fees', 'notices', 'calendar', 'contact'],
    teacher: ['rollcall', 'leaveApprove', 'makeup', 'notifyParent', 'approvals', 'apply', 'notices', 'calendar', 'mayo'],
    staff: ['approvals', 'dashboard', 'apply', 'notices', 'calendar', 'mayo'],
    guard: ['reader', 'gateLog']
  };
  var ICON = { gate: '⇆', attendance: '▤', leave: '✎', leaveList: '☰', notices: '📢', calendar: '📅', fees: '$', card: '▭', contact: '☎', inbox: '✉', rollcall: '✓', leaveApprove: '✔', makeup: '+', approvals: '✍', apply: '⊕', mayo: 'M', dashboard: '▦', reader: '▣', gateLog: '▤', notifyParent: '📣' };
  var LEAVE0 = { type: 0, date: '2026/11/06', periods: 0, reason: '' };
  var st = { role: 'student', page: 'home', lang: 'zh', online: true, events: [], submitted: false, form: JSON.parse(JSON.stringify(LEAVE0)), prevPage: null };
  function resetLeave() { st.submitted = false; st.form = JSON.parse(JSON.stringify(LEAVE0)); }
  function formFields() {
    return document.querySelectorAll('#a-body select, #a-body textarea, #a-body input:not([type="button"]):not([type="submit"]):not([type="file"]):not([type="hidden"])');
  }
  function captureForms() {
    st.fields = [];
    Array.prototype.forEach.call(formFields(), function (el, i) {
      var rec = { i: i, id: el.id || '' };
      if (el.tagName === 'SELECT') rec.index = el.selectedIndex;
      else if (el.type === 'checkbox' || el.type === 'radio') rec.checked = el.checked;
      else rec.value = el.value;
      st.fields.push(rec);
    });
  }
  function restoreForms() {
    if (!st.fields) return;
    var fields = formFields();
    st.fields.forEach(function (rec) {
      var el = rec.id ? document.getElementById(rec.id) : fields[rec.i];
      if (!el) el = fields[rec.i];
      if (!el) return;
      if (el.tagName === 'SELECT') {
        if (typeof rec.index === 'number' && rec.index >= 0 && rec.index < el.options.length) el.selectedIndex = rec.index;
      } else if (el.type === 'checkbox' || el.type === 'radio') {
        el.checked = !!rec.checked;
      } else {
        el.value = rec.value;
      }
    });
    var lfType = document.getElementById('lf-type');
    if (lfType) {
      st.form.type = parseInt(lfType.value, 10);
      if (isNaN(st.form.type)) st.form.type = lfType.selectedIndex || 0;
      var d = document.getElementById('lf-date'); if (d) st.form.date = d.value;
      var p = document.getElementById('lf-periods'); if (p) {
        st.form.periods = parseInt(p.value, 10);
        if (isNaN(st.form.periods)) st.form.periods = p.selectedIndex || 0;
      }
      var r = document.getElementById('lf-reason'); if (r) st.form.reason = r.value;
    }
    st.fields = null;
  }
  function t(k) { var v = T[k]; if (!v) return k; return st.lang === 'vi' ? v[1] : v[0]; }
  function readHash() {
    var h = (location.hash || '').replace(/^#/, ''), o = {};
    h.split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) o[p[0]] = decodeURIComponent(p[1] || ''); });
    if (ROLES.indexOf(o.role) >= 0) st.role = o.role;
    st.page = o.page || (st.role === 'guard' ? 'reader' : 'home');
    if (h) st.lang = o.lang === 'vi' ? 'vi' : 'zh';
    /* 觀察項：重新進入請假頁時重置送出狀態與表單；切換語言（同一頁）不重置 */
    if (st.page === 'leave' && st.prevPage !== 'leave') resetLeave();
    st.prevPage = st.page;
  }
  function go(page, role) {
    var r = role || st.role;
    var h = '#role=' + r + '&page=' + page + (st.lang === 'vi' ? '&lang=vi' : '');
    if (location.hash === h) { readHash(); render(); } else { location.hash = h; }
  }
  window.appGo = go;
  function toast(k) { if (window.hcmToast) window.hcmToast(t(k)); }
  function head(titleKey) {
    return '<div class="sub-head"><a class="back" href="#" data-go="home">‹ ' + t('back') + '</a><h2>' + t(titleKey) + '</h2></div>';
  }
  function list(items) { return '<div class="wcard"><ul class="ilist">' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul></div>'; }
  function badge(k, cls) { return '<span class="pill ' + (cls || '') + '">' + t(k) + '</span>'; }
  function escA(v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function opts(labels, sel) { return labels.map(function (l, i) { return '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + l + '</option>'; }).join(''); }
  var P = {};
  P.home = function () {
    var r = st.role, h = '';
    h += '<div class="capsule"><div class="avatar">' + t('n_' + r).charAt(0) + '</div><div><b>' + t('n_' + r) + '</b><span>' + t('school') + (r === 'student' || r === 'parent' ? '・' + t('cls') : '') + '</span></div></div>';
    h += '<div class="wcard tiles">' + TILES[r].map(function (p) { return '<a href="#" class="tile" data-go="' + p + '"><i>' + ICON[p] + '</i><span>' + t('p_' + p) + '</span></a>'; }).join('') + '</div>';
    if (r === 'student' || r === 'parent') {
      h += '<div class="wcard"><div class="row-h"><b>' + t('today') + '</b><span class="muted">11/05</span></div><div class="two"><div><span class="muted">' + t('arrive') + '</span><b class="big">07:32</b></div><div><span class="muted">' + t('leaveSchool') + '</span><b class="big">— —</b></div></div><p class="muted small">▭ ' + t('viaCard') + '</p></div>';
    }
    if (r === 'teacher') {
      h += '<div class="wcard"><div class="row-h"><b>' + t('p_rollcall') + '・' + t('cls') + '</b></div><div class="kpis"><div><b>27</b><span>' + t('present') + '</span></div><div><b>1</b><span>' + t('late') + '</span></div><div><b>1</b><span>' + t('onLeave') + '</span></div><div><b>0</b><span>' + t('absent') + '</span></div></div></div>';
    }
    if (r === 'staff') {
      h += '<div class="wcard"><div class="kpis"><div><b>96.2%</b><span>' + t('rate') + '</span></div><div><b>3</b><span>' + t('p_approvals') + '</span></div><div><b>5</b><span>' + t('pendN') + '</span></div></div><p class="muted small">⚠ ' + t('m5') + '</p></div>';
    }
    h += '<div class="row-h pad"><b>' + t('p_notices') + '</b><a href="#" data-go="notices">' + t('seeAll') + '</a></div>' + list([t('nt1'), t('nt2')]);
    h += '<p class="slogan">' + t('cardSlogan') + '</p>';
    return h;
  };
  P.gate = function () {
    return head('p_gate') + list(['11/05 ' + t('arrive') + ' 07:32 ・ ' + t('viaCard'), '11/04 ' + t('leaveSchool') + ' 16:08 ・ ' + t('viaCard'), '11/04 ' + t('arrive') + ' 07:29 ・ ' + t('viaCard'), '11/03 ' + t('leaveSchool') + ' 16:02 ・ ' + t('viaCard'), '11/03 ' + t('arrive') + ' 07:45 ' + badge('late', 'warn')]);
  };
  P.attendance = function () {
    return head('p_attendance') + '<div class="wcard"><b>' + t('thisMonth') + '</b><div class="kpis"><div><b>18</b><span>' + t('present') + '</span></div><div><b>1</b><span>' + t('late') + '</span></div><div><b>1</b><span>' + t('onLeave') + '</span></div><div><b>0</b><span>' + t('absent') + '</span></div></div></div>' +
      list(['11/03 ' + badge('late', 'warn') + ' 07:45', '10/28 ' + badge('onLeave') + ' ' + t('sick'), '10/15 ' + badge('early', 'warn') + ' 14:00']);
  };
  P.leave = function () {
    var h = head('p_leave') + '<div class="wcard form">' +
      (st.role === 'parent' ? '<label>' + t('child') + '<select><option>' + t('n_student') + '（' + t('cls') + '）</option></select></label>' : '') +
      '<label>' + t('leaveType') + '<select id="lf-type">' + opts([t('sick'), t('personal'), t('official')], st.form.type) + '</select></label>' +
      '<label>' + t('date') + '<input type="text" id="lf-date" value="' + escA(st.form.date) + '"></label><label>' + t('periods') + '<select id="lf-periods">' + opts([t('allDay'), '1-4', '5-8'], st.form.periods) + '</select></label>' +
      '<label>' + t('reason') + '<input type="text" id="lf-reason" placeholder="' + t('reasonPh') + '" value="' + escA(st.form.reason) + '"></label><label>' + t('attach') + '<button class="abtn ghost" data-toast="protoMsg">' + t('choose') + '</button></label>' +
      '<button class="abtn" id="leave-submit" data-act="leaveSubmit">' + t('submit') + '</button></div>';
    h += '<div class="wcard"><b>' + t('track') + '</b><ol class="track' + (st.submitted ? ' sent' : '') + '"><li class="done">' + t('s_apply') + '</li><li>' + t('s_teacher') + '</li><li>' + t('s_office') + '</li></ol></div>';
    return h;
  };
  P.leaveList = function () { return head('p_leaveList') + list(['11/06 ' + t('sick') + ' ' + badge('pending', 'warn'), '10/28 ' + t('sick') + ' ' + badge('approved', 'ok'), '09/30 ' + t('personal') + ' ' + badge('approved', 'ok')]); };
  P.notices = function () { return head('p_notices') + list(['11/05 ' + t('nt1'), '11/01 ' + t('nt2'), '10/28 ' + t('nt3')]); };
  P.calendar = function () { return head('p_calendar') + list([t('ev1'), t('ev2'), t('ev3'), t('ev4')]); };
  P.fees = function () {
    return head('p_fees') + list([t('f1') + ' USD 2,850 ' + badge('paid', 'ok'), t('f2') + ' USD 65 ' + badge('unpaid', 'warn'), t('f3') + ' USD 30 ' + badge('paid', 'ok')]) + '<button class="abtn" data-toast="protoMsg">' + t('viewBill') + '</button>';
  };
  P.card = function () {
    return head('p_card') + '<div class="idcard"><b>' + t('n_student') + '</b><span>' + t('cls') + '</span><span>' + t('cardNo') + '：**** **** 4821</span></div><div class="wcard"><p>' + t('cardOk') + '</p><button class="abtn ghost" data-toast="protoMsg">' + t('reportLost') + '</button></div>';
  };
  P.contact = function () { return head('p_contact') + list([t('c1'), t('c2')]) + '<p class="muted small pad">' + t('contactNote') + '</p>'; };
  P.inbox = function () {
    var ms = st.role === 'staff' || st.role === 'teacher' ? ['m4', 'm5', 'm2'] : ['m1', 'm2', 'm3'];
    return head('p_inbox') + list(ms.map(function (m, i) { return (i === 0 ? badge('unread', 'warn') + ' ' : '') + t(m); }));
  };
  P.profile = function () {
    return head('p_profile') + '<div class="wcard form"><p><b>' + t('account') + '</b>：' + t('n_' + st.role) + '</p>' +
      (st.role === 'parent' ? '<p><b>' + t('bind') + '</b>：' + t('n_student') + '</p>' : '') +
      '<p><b>' + t('lang') + '</b>：<button class="abtn ghost" data-act="lang">繁中 / Tiếng Việt</button></p><p><button class="abtn ghost" data-toast="protoMsg">' + t('pushSet') + '</button></p><button class="abtn" data-toast="protoMsg">' + t('logout') + '</button></div>' +
      '<div class="wcard small"><a href="../sa/sa-absence.html">' + t('toBack') + ' →</a><br><a href="../index.html">' + t('toPortal') + ' →</a></div>';
  };
  P.rollcall = function () {
    var names = ['sn1', 'sn2', 'sn3', 'sn4', 'sn5', 'sn6'].map(t);
    var s = ['present', 'present', 'late', 'present', 'onLeave', 'present'];
    return head('p_rollcall') + '<p class="muted small pad">' + t('rollNote') + '</p><div class="wcard"><ul class="ilist">' + names.map(function (n, i) {
      return '<li class="roll"><span>' + (i + 1) + '. ' + n + '</span>' + badge(s[i], s[i] === 'present' ? 'ok' : 'warn') + '</li>';
    }).join('') + '</ul></div><div class="btnrow"><button class="abtn ghost" data-toast="protoMsg">' + t('markAll') + '</button><button class="abtn" data-toast="sentMsg">' + t('saveRoll') + '</button><button class="abtn ghost" id="roll-notify" data-go="notifyParent">📣 ' + t('p_notifyParent') + '</button></div>';
  };
  P.makeup = function () {
    return head('p_makeup') + '<div class="wcard form"><label>' + t('student') + '<select><option>' + t('sn3') + '</option><option>' + t('sn2') + '</option></select></label><label>' + t('type') + '<select><option>' + t('forgotCard') + '</option><option>' + t('readerFail') + '</option></select></label><label>' + t('time') + '<input type="text" value="07:40"></label><p class="muted small">' + t('makeupNote') + '</p><button class="abtn" data-toast="sentMsg">' + t('submit') + '</button></div>';
  };
  P.leaveApprove = function () {
    return head('p_leaveApprove') + '<div class="wcard"><b>' + t('sn1') + '</b> ・ ' + t('sick') + ' ・ 11/06 ' + t('allDay') + '<p class="muted small">' + t('reasonPh') + '</p><div class="btnrow"><button class="abtn" data-toast="sentMsg">' + t('approve') + '</button><button class="abtn ghost" data-toast="protoMsg">' + t('reject') + '</button></div></div>' +
      '<div class="wcard"><b>' + t('sn5') + '</b> ・ ' + t('personal') + ' ・ 11/07 1-4<div class="btnrow"><button class="abtn" data-toast="sentMsg">' + t('approve') + '</button><button class="abtn ghost" data-toast="protoMsg">' + t('reject') + '</button></div></div>';
  };
  P.approvals = function () {
    var items = st.role === 'staff' ? ['a1', 'a2', 'a3', 'a4', 'a5'] : ['a5', 'a2'];
    return head('p_approvals') + items.map(function (a, i) {
      return '<div class="wcard"><b>' + t(a) + '</b><p class="small">' + (i === 0 && st.role === 'staff' ? badge('budgetWarn', 'warn') : badge('budgetOk', 'ok')) + '</p><div class="btnrow"><button class="abtn" data-toast="sentMsg">' + t('approve') + '</button><button class="abtn ghost" data-toast="protoMsg">' + t('reject') + '</button><button class="abtn ghost" data-toast="protoMsg">' + t('addSign') + '</button></div></div>';
    }).join('');
  };
  P.apply = function () {
    return head('p_apply') + '<div class="wcard tiles">' + ['ap_repair', 'ap_pr', 'ap_req', 'ap_venue'].map(function (k) { return '<a href="#" class="tile" data-toast="sentMsg"><i>⊕</i><span>' + t(k) + '</span></a>'; }).join('') + '</div><p class="muted small pad">' + t('apNote') + '</p>';
  };
  P.mayo = function () {
    return head('p_mayo') + '<div class="wcard mayo"><b>' + t('mayoTitle') + '</b><p>' + t('mayoBody') + '</p><button class="abtn ghost" data-toast="protoMsg">' + t('openMayo') + '</button></div>';
  };
  P.dashboard = function () {
    return head('p_dashboard') + '<div class="wcard"><div class="kpis"><div><b>96.2%</b><span>' + t('rate') + '</span></div><div><b>12</b><span>' + t('lateN') + '</span></div><div><b>8</b><span>' + t('absN') + '</span></div><div><b>5</b><span>' + t('pendN') + '</span></div></div></div>' +
      '<div class="wcard"><b>' + t('byGrade') + '</b>' + [['kg', 94], ['pri', 97], ['sec', 96]].map(function (g) { return '<div class="hbar"><span>' + t(g[0]) + '</span><i style="width:' + g[1] + '%"></i><em>' + g[1] + '%</em></div>'; }).join('') + '</div>';
  };
  P.reader = function () {
    var ev = st.events.map(function (e) { return e.time + ' ' + t(e.name) + ' ' + t(e.dir) + ' ・ ' + (e.ok ? t('synced') : t('queued')); });
    return head('p_reader') + '<p class="muted small pad">' + t('readerNote') + '</p><div class="wcard form"><label>' + t('selCard') + '<select id="card-sel"><option value="sn1">' + t('sn1') + ' ・ ****4821</option><option value="sn2">' + t('sn2') + ' ・ ****5530</option><option value="sn3">' + t('sn3') + ' ・ ****1177</option></select></label>' +
      '<p class="small">' + (st.online ? badge('online', 'ok') : badge('offline', 'warn')) + ' <button class="abtn ghost" data-act="net">' + t('toggleNet') + '</button></p>' +
      '<div class="btnrow"><button class="abtn" data-act="tapIn">' + t('tapIn') + '</button><button class="abtn ghost" data-act="tapOut">' + t('tapOut') + '</button></div></div>' + (ev.length ? list(ev) : '<p class="muted small pad">' + t('noRecord') + '</p>');
  };
  P.notifyParent = function () {
    return head('p_notifyParent') + '<div class="wcard"><b>' + t('np_quick') + '</b><ul class="ilist">' +
      '<li class="roll"><span>' + t('sn3') + ' ' + badge('late', 'warn') + '</span><button class="abtn ghost" data-toast="np_sent">' + t('np_send') + '</button></li>' +
      '<li class="roll"><span>' + t('sn5') + ' ' + badge('onLeave') + '</span><button class="abtn ghost" data-toast="np_sent">' + t('np_send') + '</button></li></ul></div>' +
      '<div class="wcard form"><label>' + t('np_target') + '<select><option>' + t('np_all') + '</option>' + ['sn1', 'sn2', 'sn3', 'sn4', 'sn5', 'sn6'].map(function (k) { return '<option>' + t(k) + '</option>'; }).join('') + '</select></label>' +
      '<label>' + t('np_type') + '<select><option>' + t('np_abs') + '</option><option>' + t('late') + '</option><option>' + t('np_health') + '</option><option>' + t('np_other') + '</option></select></label>' +
      '<label>' + t('np_msg') + '<input type="text" placeholder="' + t('np_msgPh') + '"></label><p class="muted small">' + t('np_channel') + '</p>' +
      '<button class="abtn" id="np-send" data-toast="np_sent">' + t('np_send') + '</button></div>' +
      '<div class="row-h pad"><b>' + t('np_history') + '</b></div>' + list(['11/05 ' + t('sn3') + ' ' + t('late') + ' ・ ' + badge('np_read', 'ok'), '11/04 ' + t('sn5') + ' ' + t('np_health') + ' ・ ' + badge('np_unread', 'warn')]);
  };
  P.gateLog = function () { return head('p_gateLog') + list([t('gl1'), t('gl2'), t('gl3'), t('gl4')]); };

  function render() {
    if (!P[st.page]) st.page = st.role === 'guard' ? 'reader' : 'home';
    if (TILES[st.role].indexOf(st.page) < 0 && ['home', 'inbox', 'profile'].indexOf(st.page) < 0 && !TABS[st.role].some(function (x) { return x[0] === st.page; })) {
      /* allow cross-role pages but keep role tabs */
    }
    document.documentElement.lang = st.lang === 'vi' ? 'vi' : 'zh-Hant';
    document.title = t('docTitle');
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-html]'), function (el) { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
    var ob = document.getElementById('outer-badge'); if (ob) ob.textContent = t('proto');
    Array.prototype.forEach.call(document.querySelectorAll('#quick-links a'), function (a) {
      if (a.hasAttribute('data-fixed-lang')) return;
      var hh = a.getAttribute('href').replace(/&lang=vi$/, '');
      a.setAttribute('href', hh + (st.lang === 'vi' ? '&lang=vi' : ''));
    });
    document.getElementById('a-title').textContent = t('appName');
    document.getElementById('lang-toggle').textContent = st.lang === 'vi' ? 'VI / 繁中' : '繁中 / VI';
    document.getElementById('role-label').textContent = t('role');
    var sel = document.getElementById('role-select');
    sel.innerHTML = ROLES.map(function (r) { return '<option value="' + r + '"' + (r === st.role ? ' selected' : '') + '>' + t('r_' + r) + '</option>'; }).join('');
    document.getElementById('a-body').innerHTML = P[st.page]();
    document.getElementById('a-body').scrollTop = 0;
    document.getElementById('a-tabs').innerHTML = TABS[st.role].map(function (x) {
      return '<a href="#" data-go="' + x[0] + '" class="' + (x[0] === st.page ? 'on' : '') + '"><i>' + x[2] + '</i><span>' + t(x[1]) + '</span></a>';
    }).join('');
    document.getElementById('a-badge').textContent = t('proto');
    document.getElementById('a-case').textContent = t('caseNo');
    restoreForms();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-go],[data-toast],[data-act]');
    if (!a || !a.closest('.phone')) return;
    e.preventDefault();
    if (a.hasAttribute('data-go')) { go(a.getAttribute('data-go')); return; }
    if (a.hasAttribute('data-toast')) { toast(a.getAttribute('data-toast')); return; }
    var act = a.getAttribute('data-act');
    if (act === 'lang') { captureForms(); st.lang = st.lang === 'zh' ? 'vi' : 'zh'; go(st.page); }
    if (act === 'leaveSubmit') { st.submitted = true; render(); toast('sentMsg'); }
    if (act === 'net') { st.online = !st.online; if (st.online) st.events.forEach(function (x) { x.ok = true; }); render(); }
    if (act === 'tapIn' || act === 'tapOut') {
      var s = document.getElementById('card-sel'); var n = s ? s.value : 'sn1';
      var d = new Date(); var tm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      st.events.unshift({ time: tm, name: n, dir: act === 'tapIn' ? 'evIn' : 'evOut', ok: st.online }); render();
    }
  });
  function saveLeave(e) {
    var el = e.target; if (!el || !el.id || el.id.indexOf('lf-') !== 0) return;
    var k = el.id.slice(3);
    st.form[k] = (k === 'type' || k === 'periods') ? parseInt(el.value, 10) || 0 : el.value;
  }
  document.addEventListener('input', saveLeave);
  document.addEventListener('change', saveLeave);
  document.addEventListener('DOMContentLoaded', function () {
    readHash(); render();
    document.getElementById('lang-toggle').addEventListener('click', function () { captureForms(); st.lang = st.lang === 'zh' ? 'vi' : 'zh'; go(st.page); });
    document.getElementById('role-select').addEventListener('change', function () { var r = this.value; go(r === 'guard' ? 'reader' : 'home', r); });
    window.addEventListener('hashchange', function () { readHash(); render(); });
  });
})();
