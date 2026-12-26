/* 台校 HCM 網頁雛型 v0.3 — 示範資料（種子）
 * 內容只取自實作規格第 3 章「校方真實測試資料整理」（阿明定案版）。
 * 規則：不新增規格沒有的科目、金額、人名、財產編號；校方未提供者以 null／0 並加註 OPEN。
 * 本檔不含帳密、IP、金鑰、電話、Email、銀行帳號。
 */
(function () {
  'use strict';

  var OPEN_BUDGET_USAGE = '已占預算、已核銷：校方未提供預算控管表（OPEN），初始為 0。';
  var DEMO_WEEKS_NOTE = '示範週數，待校方校曆確認';
  var PENDING_SCHOOL = '待校方提供';

  window.HCM_SEED = {
    version: '0.3.0-seed-1',
    specRef: '台校HCM 網頁雛型 v0.3 實作規格 第 3 章（SHA-256 924c4224…）',

    /* 3.1 13 位校方窗口（姓名、職稱）。處室為依職稱推定（INFERRED）。不含聯絡方式。 */
    contacts: [
      { id: 'C01', name: '莫恒中', title: '校長', dept: '校長室' },
      { id: 'C02', name: '張玉芬', title: '會計主任', dept: '會計室' },
      { id: 'C03', name: '張育榕', title: '人事主任', dept: '人事室' },
      { id: 'C04', name: '江宗城', title: '總務主任', dept: '總務處' },
      { id: 'C05', name: '葉志強', title: '學務主任', dept: '學務處' },
      { id: 'C06', name: '王珍珠', title: '會計助理', dept: '會計室' },
      { id: 'C07', name: '劉彥廷', title: '資訊組長', dept: '資訊' },
      { id: 'C08', name: '杜春如', title: '人事助理', dept: '人事室' },
      { id: 'C09', name: '蔡筱言', title: '總務助理', dept: '總務處' },
      { id: 'C10', name: '顏肇國', title: '庶務組長', dept: '總務處（庶務）' },
      { id: 'C11', name: '黎金鶯', title: '出納組長', dept: '總務處（出納）' },
      { id: 'C12', name: '蕭聿新', title: '圖資主任', dept: '圖書館及資訊中心' },
      { id: 'C13', name: '高頡佑', title: '生教組長', dept: '學務處（生教）' }
    ],
    contactsNote: '來源：台校HCM_團隊名冊_20261222.xlsx「校方窗口」。處室欄為依職稱推定（INFERRED）；人事相關人員僅供顯示。',

    /* 3.2 會計科目表（115年零用金.xlsx「試算表」C/D 欄）。銀行科目名稱已省略帳號。
     * src：'3.2' 為科目表原列；'3.3' 為預算明細表出現之科目；'3.4' 為月報收入明細表出現之科目；'5.3' 為拋轉對應表引用之科目。 */
    accounts: [
      { code: '1111', name: '零用金及週轉金', category: '現金', src: '3.2' },
      { code: '1112', name: '庫存美金', category: '現金', src: '3.2' },
      { code: '1113', name: '庫存越幣', category: '現金', src: '3.2' },
      { code: '1114', name: '庫存日幣', category: '現金', src: '3.2' },
      { code: '1115', name: '庫存臺幣', category: '現金', src: '3.2' },
      { code: '112101', name: 'VND富邦(本校)', category: '銀行', src: '3.2', bank: '富邦' },
      { code: '112104', name: 'VND兆豐(本校)', category: '銀行', src: '3.2', bank: '兆豐' },
      { code: '112105', name: 'VND(vietcombank)', category: '銀行', src: '3.2', bank: 'vietcombank' },
      { code: '112106', name: 'VND世越', category: '銀行', src: '3.2', bank: '世越' },
      { code: '1122', name: 'USD銀行存款', category: '銀行', src: '3.2' },
      { code: '116201', name: '預付費用-預借各項支出款', category: '預付', src: '3.2' },
      { code: '136101', name: '其他設備-教學設備', category: '固定資產', src: '3.2' },
      { code: '136102', name: '其他設備-傢具設備', category: '固定資產', src: '3.2' },
      { code: '136103', name: '其他設備-網路設備', category: '固定資產', src: '3.2' },
      { code: '136104', name: '其他設備-電器設備', category: '固定資產', src: '3.2' },
      { code: '136105', name: '其他設備-交通運輸設備', category: '固定資產', src: '3.2' },
      { code: '136106', name: '其他設備-其他器具設備', category: '固定資產', src: '3.2' },
      { code: '1329', name: '累計折舊-土地改良物', category: '累計折舊', src: '3.2' },
      { code: '1339', name: '累計折舊-房屋及建築', category: '累計折舊', src: '3.2' },
      { code: '1349', name: '累計折舊-機械儀器及設備', category: '累計折舊', src: '3.2' },
      { code: '1359', name: '累計折舊-圖書及博物', category: '累計折舊', src: '3.2' },
      { code: '1369', name: '累計折舊-其他設備', category: '累計折舊', src: '3.2' },
      { code: '136901', name: '累計折舊-教學設備', category: '累計折舊', src: '3.2' },
      { code: '136902', name: '累計折舊-傢具設備', category: '累計折舊', src: '3.2' },
      { code: '136903', name: '累計折舊-網路設備', category: '累計折舊', src: '3.2' },
      { code: '136904', name: '累計折舊-電器設備', category: '累計折舊', src: '3.2' },
      { code: '136905', name: '累計折舊-交通運輸設備', category: '累計折舊', src: '3.2' },
      { code: '136906', name: '累計折舊-其他器具設備', category: '累計折舊', src: '3.2' },
      { code: '2120', name: '應付款項', category: '應付', src: '3.2' },
      { code: '2131', name: '預收款', category: '預收', src: '3.2' },
      { code: '2132', name: '暫收款', category: '暫收', src: '3.2' },
      { code: '2140', name: '代收款項', category: '代收', src: '3.2' },
      { code: '2140071', name: '代收款項-學生課後輔導費(1-6)(教務/課務)', category: '代收', src: '3.2' },
      { code: '214008', name: '代收款項-外語教材費(國教)', category: '代收', src: '3.2' },
      { code: '214014', name: '代收款項-家長會費(學務)', category: '代收', src: '3.2' },
      { code: '4111', name: '學雜費收入', category: '收入', src: '3.2' },
      { code: '411101', name: '學雜費收入-幼兒園', category: '收入', src: '3.2' },
      { code: '411102', name: '學雜費收入-國小1-6', category: '收入', src: '3.2' },
      { code: '411103', name: '學雜費收入-國中7-9', category: '收入', src: '3.2' },
      { code: '411104', name: '學雜費收入-高中10-12', category: '收入', src: '3.2' },
      { code: '412001', name: '推廣教育收入-華語文班', category: '收入', src: '3.2' },
      { code: '4175', name: '匯兌損益', category: '收入', src: '3.2' },
      { code: '4193', name: '住宿費收入', category: '收入', src: '3.2' },
      { code: '419301', name: '學生住宿費收入', category: '收入', src: '3.2' },
      { code: '4199', name: '雜項收入', category: '收入', src: '3.2' },
      { code: '419902', name: '幼兒園(雜項費用)', category: '收入', src: '3.4' },
      { code: '419907', name: '權利金及場地租金收入', category: '收入', src: '3.4' },
      { code: '419909', name: '水電費收入', category: '收入', src: '5.3' },
      { code: '419916', name: '雜項收入-教材費', category: '收入', src: '3.4' },
      { code: '512201', name: '保全費', category: '支出', src: '3.2' },
      { code: '512202', name: '交通費', category: '支出', src: '3.2' },
      { code: '512203', name: '公務車輛養護費', category: '支出', src: '3.2' },
      { code: '512204', name: '特別費', category: '支出', src: '3.3' },
      { code: '512206', name: '水費', category: '支出', src: '3.2' },
      { code: '512207', name: '電費', category: '支出', src: '3.2' },
      { code: '512209', name: '文具用品', category: '支出', src: '3.2' },
      { code: '512211', name: '一般事務費', category: '支出', src: '3.3' },
      { code: '512214', name: '物品', category: '支出', src: '3.3' },
      { code: '512221', name: '清潔用品', category: '支出', src: '3.3' },
      { code: '512301', name: '各項設備維護費', category: '支出', src: '3.2' },
      { code: '513113', name: '各項補助(簽證及健康檢查費)', category: '支出', src: '3.2' },
      { code: '513216', name: '教材及材料費', category: '支出', src: '3.3' },
      { code: '5116', name: '折舊及攤銷', category: '折舊費用', src: '3.2' },
      { code: '5135', name: '折舊及攤銷', category: '折舊費用', src: '3.2' },
      { code: '513501', name: '折舊及攤銷', category: '折舊費用', src: '3.2' }
    ],
    accountsNote: '雛型統一採零用金「試算表」C/D 欄編碼（CONFLICT：月報用 41111～41114 與 11211 等舊編碼）。代收款項為 2140（雛型舊頁寫 2104 為 CONFLICT）。銀行科目名稱已省略帳號。',

    /* 3.3 115 年度成本與費用預算明細表（單位：USD）。 */
    budgets: {
      year: 115,
      currency: 'USD',
      fxBudget: { vndPerUsd: 26500, twdPerUsd: 29.95, note: '預算表頭籌編匯率：美元與越盾 1:26,500、臺幣與美元 1:29.95' },
      rows: [
        { account: '512201', name: '保全費', approved: 23085, unit: '總務' },
        { account: '512202', name: '交通費', approved: 15529, unit: '總務', purpose: '16人座交通車租賃費VND27,000,000*12月…' },
        { account: '512203', name: '公務車輛養護費', approved: 2640, unit: '總務' },
        { account: '512204', name: '特別費', approved: 7200, unit: '校長室' },
        { account: '512206', name: '水費', approved: 36809, unit: '總務' },
        { account: '512207', name: '電費', approved: 65506, unit: '總務' },
        { account: '512209', name: '文具用品', approved: 7054, unit: '總務' },
        { account: '512211', name: '一般事務費', approved: 10600, unit: '總務' },
        { account: '512214', name: '物品', approved: 29397, unit: '總務' },
        { account: '512221', name: '清潔用品', approved: 6300, unit: '總務' },
        { account: '512301', name: '各項設備維護費', approved: 36125, unit: '總務' },
        { account: '513216', name: '教材及材料費', approved: 326806, unit: '教務' },
        { account: '513501', name: '折舊及攤銷', approved: 600000, unit: '總務' }
      ],
      grandTotal: 6439848,
      grandTotalNote: '原表「成本與費用合計」6,439,848 USD，含本表未列出之其他科目；上列 13 科目非全表。',
      units: ['人事', '總務', '教務', '學務', '國教中心', '幼兒園', '輔導室', '會計', '圖資中心', '校長室'],
      openNote: OPEN_BUDGET_USAGE
    },

    /* 3.4 零用金（115年零用金.xlsx）。摘要中的個人姓名已省略。 */
    petty: {
      threshold: { amountVnd: 15000000, currency: 'VND', atOrBelow: '總務主任', above: '校長' },
      thresholdNote: '校方未提供超過 15,000,000 VND 之零用金實例（OPEN）；超過門檻請於畫面輸入金額驗證，不預載虛構單據。',
      /* 工作表「零」 */
      funding: [
        { date: '2026-01-06', amountVnd: 90000000, summary: '銀行領取', sheet: '零', note: '「零」A5：115年01月06日銀行領取' }
      ],
      expenses: [
        { date: '2026-01-06', code: '1150106C001', unit: '總務處', deptCode: '406', debitAccount: '512203', debitName: '公務車輛養護費', summary: '7人座加油費1/5日', expenseVnd: 1040000, sheet: '零' },
        { date: '2026-01-06', code: '1150106C002', unit: '教務處', deptCode: '208', debitAccount: '2120', debitName: '應付款項', summary: '飲料-12/30校長與學測生有約', expenseVnd: 2423000, sheet: '零' },
        { date: '2026-01-06', code: '1150106C003', unit: '教務處', deptCode: '201', debitAccount: '2140071', debitName: '代收款項-學生課後輔導費(1-6)(教務/課務)', summary: '課程使用教材-益智桌游', expenseVnd: 787000, sheet: '零' },
        { date: '2026-01-06', code: '1150106C004', unit: '人事室', deptCode: '104', debitAccount: '513113', debitName: '各項補助(簽證及健康檢查費)', summary: '簽證費及公證費', expenseVnd: 133000, sheet: '零' },
        { date: '2026-01-06', code: '1150106C005', unit: '人事室', deptCode: '104', debitAccount: '512209', debitName: '文具用品', summary: '印章', expenseVnd: 140000, sheet: '零' },
        { date: '2026-01-06', code: '1150106C006', unit: '總務處', deptCode: '406', debitAccount: '512202', debitName: '交通費', summary: '115年1.2.3月份租車富美興過路費', expenseVnd: 785000, sheet: '零' }
      ],
      /* 工作表「請款」 */
      claim: {
        sheet: '請款',
        lines: [
          { date: '2026-01-29', label: '結餘款', amountVnd: 40508000 },
          { date: '2026-02-24', label: '銀行領取', amountVnd: 109492000 }
        ],
        totalFundingVnd: 150000000,
        totalExpenseVnd: 5308000,
        balanceVnd: 144692000,
        signers: ['出納組長', '總務主任', '主辦會計', '校長'],
        note: '「請款」合計撥款 150,000,000 為撥補合計，不是單筆零用金支出，不可當作門檻案例。'
      },
      /* 工作表「每日報表」（期間 115/02/21）。支出日期依編碼 1150121 推得（INFERRED）。 */
      daily: {
        sheet: '每日報表',
        period: '115/02/21',
        opening: { date: '2026-01-20', label: '結餘', amountVnd: 8252000 },
        funding: [{ date: '2026-01-21', label: '銀行領取', amountVnd: 103024000 }],
        expenses: [
          { date: '2026-01-21', code: '1150121C001', unit: '國教中心', deptCode: '609', debitAccount: '214008', debitName: '代收款項-外語教材費(國教)', summary: '越文補充教材影印費', expenseVnd: 1968000, sheet: '每日報表' },
          { date: '2026-01-21', code: '1150121C002', unit: '國教中心', deptCode: '609', debitAccount: '214008', debitName: '代收款項-外語教材費(國教)', summary: '越文補充教材影印費', expenseVnd: 486000, sheet: '每日報表' },
          { date: '2026-01-21', code: '1150121C003', unit: '國教中心', deptCode: '609', debitAccount: '214008', debitName: '代收款項-外語教材費(國教)', summary: '越文補充教材影印費', expenseVnd: 1158000, sheet: '每日報表' },
          { date: '2026-01-21', code: '1150121C004', unit: '總務處', deptCode: '406', debitAccount: '512301', debitName: '各項設備維護費', summary: '供水管線重設', expenseVnd: 9000000, sheet: '每日報表' }
        ],
        totalFundingVnd: 111276000,
        totalExpenseVnd: 12612000,
        balanceVnd: 98664000
      },
      columns: ['支出日期', '編碼', '承辦單位', '部門代號', '借方代號', '借方科目', '摘要', '撥款金額(VND)', '支出金額(VND)']
    },

    /* 3.4 現金收入（現金收入(共3個工作表).xlsx）。姓名欄原表已遮罩，不轉錄。 */
    cashIncome: {
      receipts: [
        { date: '2026-01-05', receiptNo: '37316', code: 'HPTH', reason: '華語文班第47學程學費', amountVnd: 4500000, category: '華語文班', sheet: '總表' },
        { date: '2026-01-05', receiptNo: '37317', code: 'DK12', reason: '114年12月份電費', amountVnd: 264000, category: '電費', sheet: '總表' },
        { date: '2026-01-06', receiptNo: '37318', code: 'DK13', reason: '114年12月份電費', amountVnd: 125000, category: '電費', sheet: '總表' },
        { date: '2026-01-07', receiptNo: '37319', code: 'DK14', reason: '114年12月份電費', amountVnd: 200000, category: '電費', sheet: '總表' },
        { date: '2026-01-08', receiptNo: '37320', code: 'DK15', reason: '114年12月份電費', amountVnd: 150000, category: '電費', sheet: '總表' },
        { date: '2026-01-09', receiptNo: '37321', code: 'DK16', reason: '114年12月份電費', amountVnd: 160000, category: '電費', sheet: '總表' },
        { date: '2026-01-10', receiptNo: '37322', code: 'KTX', reason: '114-2住宿費', amountVnd: 9000000, category: '住宿費', sheet: '總表' },
        { date: '2026-01-10', receiptNo: '37323', code: 'KTX', reason: '114-2住宿費', amountVnd: 9000000, category: '住宿費', sheet: '總表' },
        { date: '2026-01-10', receiptNo: '37324', code: 'KTX', reason: '114-2住宿費', amountVnd: 8000000, category: '住宿費', sheet: '總表' }
      ],
      detail: {
        title: '收入明細表（自115年01月04日至115年01月11日止）',
        totals: { '華語文班': 4500000, '電費': 899000, '住宿費': 26000000 },
        grandTotalVnd: 31399000
      },
      ledger: {
        sheet: '工作表4（現金收入備查簿）',
        entries: [
          { date: '2026-02-04', receiptNo: '37553', code: 'KTX', reason: '114-2住宿費', amountVnd: 9000000, balanceVnd: 9000000 }
        ],
        signers: ['製表人', '總務主任']
      },
      /* 收入科目對應（規格 5.3 第 4 類，INFERRED） */
      codeMap: [
        { prefix: 'HPTH', account: '412001' },
        { prefix: 'DK', account: '419909' },
        { prefix: 'KTX', account: '419301' }
      ],
      defaultAccount: '4199',
      columns: ['日期', '收據流水帳', '編碼', '姓名', '事由', '金額（VND）']
    },

    /* 3.4 雜項收入（S18 月報「收入明細表-決算」，115 年 8 月，USD） */
    miscIncome: {
      month: '2026-08',
      currency: 'USD',
      rows: [
        { account: '419907', name: '權利金及場地租金收入', monthUsd: 7972.22 },
        { account: '419916', name: '雜項收入-教材費', monthUsd: 28702.22 },
        { account: '419902', name: '幼兒園(雜項費用)', monthUsd: 1037.04 }
      ]
    },

    /* 3.4 代收代付 */
    agency: {
      items: [
        { ref: '1150106C003', date: '2026-01-06', account: '2140071', name: '代收款項-學生課後輔導費(1-6)(教務/課務)', amountVnd: 787000, summary: '課程使用教材-益智桌游', note: '零用金「零」借方 2140071（代付）' },
        { ref: '1150121C001', date: '2026-01-21', account: '214008', name: '代收款項-外語教材費(國教)', amountVnd: 1968000, summary: '越文補充教材影印費', note: '零用金「每日報表」借方 214008（代付）' },
        { ref: '1150121C002', date: '2026-01-21', account: '214008', name: '代收款項-外語教材費(國教)', amountVnd: 486000, summary: '越文補充教材影印費', note: '零用金「每日報表」借方 214008（代付）' },
        { ref: '1150121C003', date: '2026-01-21', account: '214008', name: '代收款項-外語教材費(國教)', amountVnd: 1158000, summary: '越文補充教材影印費', note: '零用金「每日報表」借方 214008（代付）' }
      ],
      samples: [
        { kind: '領據樣稿', summary: '越南臺商獎學金基金會清寒助學金', amountVnd: 270000000, note: '教育部領據樣稿範例（S11），僅供格式參考，非本期交易' }
      ]
    },

    /* 3.4 預支（S18 月報「預借」，科目 116201） */
    advances: [
      { date: '2026-02-03', docNo: 'IR11502030068', summary: '預借支小學部新建工程第一期款', amountVnd: 118260000, fxRate: 27000, amountUsd: 4380, account: '116201' },
      { date: '2026-08-20', docNo: 'IR11508200338', summary: '預借-115-B03教師增能計畫研習茶點費', amountVnd: 23391000, fxRate: 26108, amountUsd: 895.93, account: '116201' }
    ],

    /* 3.5 財產與折舊（S18 月報「長期營運資產變動表」，115 年 8 月，USD） */
    depreciation: {
      month: '2026-08',
      currency: 'USD',
      rows: [
        { category: '土地改良物', openingAccum: -157080.73, monthDep: 3379.20, closingAccum: -160459.93, accumAccount: '1329' },
        { category: '房屋及建築', openingAccum: -3201992.61, monthDep: 23227.08, closingAccum: -3225219.69, accumAccount: '1339' },
        { category: '機械儀器及設備', openingAccum: -476612.59, monthDep: 629.51, closingAccum: -477242.10, accumAccount: '1349' },
        { category: '其他設備', openingAccum: -1161419.32, monthDep: 14556.38, closingAccum: -1175975.70, accumAccount: '1369' },
        { category: '電腦軟體（攤銷）', openingAccum: -40508.06, monthDep: 688.17, closingAccum: -41196.23, accumAccount: null },
        { category: '其他無形資產（攤銷）', openingAccum: -43808.41, monthDep: 560.27, closingAccum: -44368.68, accumAccount: null }
      ],
      accumAccountNote: '累計折舊科目對應為 INFERRED；電腦軟體、其他無形資產之攤銷貸方科目未見於科目表，待會計確認（OPEN）。',
      fixedAssets: {
        costTotal: 3318634.58,
        costSelfFunded: 3227159.34,
        costGovSubsidy: 91475.24,
        accumDepTotal: 630354.21,
        residualTotal: 2688280.37,
        categories: ['教學設備', '傢具設備', '機器儀器設備', '網路設備', '學校投資', '圖書設備'],
        note: '「固定資產」隱藏工作表；剩餘殘值＝原價−累計折舊。'
      },
      itemsNote: '逐筆財產資料待校方提供（財產編號、取得成本、耐用年限、月折舊額、所屬部門，OPEN）。',
      formulaNote: '直線法月折舊＝(取得成本−殘值)÷(耐用年限×12)（INFERRED；無逐筆資料，不計算個別資產）。報廢資產自報廢後停止折舊。'
    },

    /* 3.6 學費預收（應收明細表.xlsx「工作表1」，VND）。學生姓名原表已遮罩，不轉錄。 */
    tuition: {
      term: '114-2',
      currency: 'VND',
      receipts: [
        { no: '11420143', klass: '1A', tuition: 63180000, tuitionSubsidy: null, insuranceSubsidy: null, tuitionNet: 63180000, material: 860000, parentFee: 270000, groupInsurance: 190000, totalDue: 64500000, paidDate: '2026-02-23', remark: '外籍生' },
        { no: '11420219', klass: '1D', tuition: 53600000, tuitionSubsidy: 4180000, insuranceSubsidy: 120000, tuitionNet: 49300000, material: 860000, parentFee: 270000, groupInsurance: 190000, totalDue: 50620000, paidDate: '2026-02-23', remark: '' },
        { no: '11420285', klass: '2A', tuition: 53600000, tuitionSubsidy: 4180000, insuranceSubsidy: 120000, tuitionNet: 49300000, material: 860000, parentFee: 270000, groupInsurance: 190000, totalDue: 50620000, paidDate: '2026-02-23', remark: '' },
        { no: '11420360', klass: '2D', tuition: 63180000, tuitionSubsidy: null, insuranceSubsidy: null, tuitionNet: 63180000, material: 860000, parentFee: 270000, groupInsurance: 190000, totalDue: 64500000, paidDate: '2026-02-23', remark: '外籍生' },
        { no: '11420388', klass: '3A', tuition: 53600000, tuitionSubsidy: null, insuranceSubsidy: null, tuitionNet: 53600000, material: 860000, parentFee: 270000, groupInsurance: 190000, totalDue: 54920000, paidDate: '2026-02-23', remark: '' }
      ],
      receiptsNote: '差異金額 Z = S − (U+V+W+X+Y)，5 筆皆為 0。收款銀行別：FUBON、ICBC、IVB、扣薪水、學校。',
      registrationSample: {
        term: '114-2',
        items: [
          { item: '學雜費', amountVnd: 42720000 },
          { item: '家長會費', amountVnd: 270000 },
          { item: '教材費', amountVnd: 2760000 },
          { item: '團體保險費', amountVnd: 190000 },
          { item: '幼雜項費', amountVnd: 3500000 }
        ],
        totalVnd: 49440000,
        note: '註冊三聯單範本（格式參考）'
      },
      basis: 'tuitionNet',
      basisNote: '分攤基礎採「應繳學雜費合計」；教材、家長會費、團保是否納入分攤待確認（OPEN）。',
      /* 學期上課週數：校方未提供校曆（OPEN）。「一學期是四個月」（逐字稿 B 23:39）。以下週數為示範值。 */
      weeks: {
        term: '114-2',
        demo: true,
        note: DEMO_WEEKS_NOTE,
        months: [
          { month: '2026-02', weeks: 2 },
          { month: '2026-03', weeks: 4 },
          { month: '2026-04', weeks: 4 },
          { month: '2026-05', weeks: 4 }
        ]
      }
    },

    /* 3.7 匯率（VND／USD）。各銀行每日掛牌買入／賣出：校方未提供（OPEN），留空。 */
    fx: {
      banks: [
        { id: 'fubon', name: '富邦', account: '112101' },
        { id: 'megabank', name: '兆豐', account: '112104' },
        { id: 'vietcombank', name: 'vietcombank', account: '112105' },
        { id: 'indovina', name: '世越', alias: 'INDOVINA', account: '112106' }
      ],
      listedNote: PENDING_SCHOOL,
      rates: [
        { id: 'FX-BOOK-1', date: '2026-01', period: '115 年 1–2 月記帳', pair: 'VND/USD', bank: null, buy: null, sell: null, book: 26500, actual: null, kind: '記帳匯率', source: 'S7 日記帳-支 K 欄', note: '另有 26,501' },
        { id: 'FX-BOOK-2', date: '2026-01', period: '115 年 1–2 月記帳', pair: 'VND/USD', bank: null, buy: null, sell: null, book: 26501, actual: null, kind: '記帳匯率', source: 'S7 日記帳-支 K 欄', note: '' },
        { id: 'FX-BUD-1', date: '2026', period: '115 年度預算籌編', pair: 'VND/USD', bank: null, buy: null, sell: null, book: 26500, actual: null, kind: '預算匯率', source: 'S7 預算明細表 S6', note: '' },
        { id: 'FX-BUD-2', date: '2026', period: '115 年度預算籌編', pair: 'TWD/USD', bank: null, buy: null, sell: null, book: 29.95, actual: null, kind: '預算匯率', source: 'S7 預算明細表 S6', note: '臺幣與美元 1:29.95' },
        { id: 'FX-TX-1', date: '2026-02-03', period: '2026-02-03', pair: 'VND/USD', bank: null, buy: null, sell: null, book: null, actual: 27000, kind: '交易摘要匯率', source: 'S18 預借', note: 'IR11502030068' },
        { id: 'FX-TX-2', date: '2026-08-20', period: '2026-08-20', pair: 'VND/USD', bank: null, buy: null, sell: null, book: null, actual: 26108, kind: '交易摘要匯率', source: 'S18 預借', note: 'IR11508200338' },
        { id: 'FX-EVAL-1', date: '2026-08-31', period: '115/08/31', pair: 'VND/USD', bank: null, buy: null, sell: null, book: 25880, actual: null, kind: '期末評價匯率', source: 'S18 115年外幣評價', note: '' }
      ],
      defaultBookRate: 26500,
      formula: '美金金額 = ROUND(越幣金額 ÷ 匯率, 2)'
    }
  };
})();
