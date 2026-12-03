// 1号新提供的11月银行卡文字流水。bank-nov-* 仅为本地核对编号。
// 未提供银行名称、卡号及实际交易号，保持未列；按原顺序校验余额。
const novemberOneBankTransactions = [
  ["2026-11-02", "快捷支付", "携程金融-趣游保理", -28587, 4848078, "expense"],
  ["2026-11-02", "汇入汇款", "高惠莹", 4700000, 9548078, "internal-transfer"],
  ["2026-11-02", "银联线上有卡支付", "北京市政交通一卡通有限公司", -10000, 9538078, "expense"],
  ["2026-11-05", "黄金定投", "MX零售活期账户金成本", -50000, 9488078, "investment"],
  ["2026-11-06", "快捷支付", "深圳海豚小额贷款有限公司", -118806, 9369272, "repayment"],
  ["2026-11-08", "银联无卡自助消费", "（特约）美团", -3440, 9365832, "duplicate-repayment"],
  ["2026-11-10", "代发住房公积金", "北京住房公积金管理中心", 200000, 9565832, "income"],
  ["2026-11-16", "黄金定投", "MX零售活期账户金成本", -83603, 9482229, "investment"],
  ["2026-11-16", "快捷支付", "微信转账", -2760000, 6722229, "duplicate-rent"],
  ["2026-11-16", "银联线上有卡支付", "北京市政交通一卡通有限公司", -10000, 6712229, "expense"],
  ["2026-11-20", "代发工资", "北京梦境拾光科技有限公司", 539639, 7251868, "income"],
  ["2026-11-20", "转账汇款", "北京市昌平区爱蕾幼儿园", -156500, 7095368, "fixed"],
  ["2026-11-20", "银联代付", "杨文龙", 1090000, 8185368, "internal-transfer"],
  ["2026-11-26", "信用卡自动还款", "高惠莹", -51190, 8134178, "repayment"]
].map(([date, method, party, signedCents, balanceCents, kind], index) => {
  const cents = Math.abs(signedCents);
  const includedCents = ["expense", "fixed"].includes(kind) ? cents : 0;
  const notes = {
    pending: "仅凭金融机构名称无法确认是借款还款、分期、利息或消费；暂单列待核对，不计新增消费，不推定对应花呗或抖音",
    "internal-transfer": party === "高惠莹"
      ? "与借记卡0721的11月2日47000元转出（shot-bank-1）按日期和金额关联，为同一内部转账的转入端；用户已确认转到另一张卡，两端均不计消费"
      : "按已有家庭成员信息为2号转入，单列家庭资金流转，不计消费或外部收入；未提供对应转出流水，不补造交易号",
    expense: party === "携程金融-趣游保理"
      ? "用户已确认C3为携程酒店花费285.87元，按住宿计入11月1号非固定支出；原银行商家摘要保留，不再列金融扣款待核对"
      : "交通一卡通两笔各100元，日期不同，均为新增交通充值；按既有交通充值口径计入1号非固定，不与固定话费混同",
    investment: "黄金定投单列投资，不计家庭消费；500+836.03共1336.03元，不与10月投资混合",
    "duplicate-repayment": "与美团截图11月8日16:12月付代扣还款34.40元（shot-meituan-4）同日同额，是还款资金来源，不再增加消费或还款次数",
    income: method === "代发工资"
      ? "工资入账5396.39元单列。本月尚无已确认对应社保扣款，不能套用10月社保组合或抵减本月消费；待补充对应流水后核对"
      : "住房公积金到账2000元单列，不作为消费，也不自动抵减家庭支出",
    "duplicate-rent": "与1号11月16日微信房租27600元（53010003526163202611161905203818）按日期、金额及微信转账摘要匹配，银行卡仅为付款资金来源；当月4600元、预付23000元已在微信侧记录，不再叠加",
    fixed: "本月幼儿园实际缴费1565元计入孩子小班固定支出；11月此前未录该项，不沿用9月1650元或10月1698元标准，不加入个人非固定",
    repayment: party === "深圳海豚小额贷款有限公司"
      ? "用户已确认C4为抖音还款1188.06元，不作为11月新增消费；抖音原订单已按购买、核销和退款计入，不能再叠加还款；对应账期不按同额推断"
      : "用户已确认C5为信用卡；原流水明确为信用卡自动还款511.90元，不计新增消费。完整原消费账单尚未提供，不仅凭金额关联8595卡8笔166.60元"
  };
  const treatments = {
    pending: "金融扣款用途待核对·暂不计", "internal-transfer": "内部转入·不计消费",
    expense: "非固定支出", investment: "黄金投资·消费剔除",
    "duplicate-repayment": "已含美团还款·不重复计", income: "入账单列·不抵消费",
    "duplicate-rent": "已含微信房租·不重复计", fixed: "计入固定·孩子小班",
    repayment: party === "深圳海豚小额贷款有限公司" ? "抖音还款·不计消费" : "信用卡还款·不计消费"
  };
  const matchedRecords = kind === "duplicate-rent" ? ["53010003526163202611161905203818"]
    : kind === "duplicate-repayment" ? ["shot-meituan-4"]
    : kind === "internal-transfer" && party === "高惠莹" ? ["shot-bank-1"] : [];
  return {
    transactionId: `bank-nov-${index + 1}`, idIsLocal: true, month: "2026-11", owner: "1号", channel: "银行卡",
    date, method, party, signedCents, balanceCents, cents, kind, matchedRecords,
    direction: signedCents > 0 ? "收入" : "支出", payment: "银行卡（本次未列卡号）", status: "用户提供流水",
    description: `${method} / ${party}`,
    category: kind === "expense" ? (party === "携程金融-趣游保理" ? "住宿" : "交通") : kind === "fixed" ? "教育" : kind === "pending" ? "待核对" : "资金流转",
    includedCents, budgetCents: kind === "expense" ? cents : 0, fixedKey: kind === "fixed" ? "孩子小班" : null,
    treatment: treatments[kind], note: notes[kind]
  };
});

function summarizeNovemberOneBank() {
  const sum = rows => rows.reduce((total, row) => total + row.cents, 0);
  return {
    rawCount: novemberOneBankTransactions.length,
    outCents: sum(novemberOneBankTransactions.filter(row => row.direction === "支出")),
    inCents: sum(novemberOneBankTransactions.filter(row => row.direction === "收入")),
    dailyCents: sum(novemberOneBankTransactions.filter(row => row.kind === "expense")),
    accommodationCents: sum(novemberOneBankTransactions.filter(row => row.category === "住宿")),
    transportCents: sum(novemberOneBankTransactions.filter(row => row.category === "交通")),
    fixedCents: sum(novemberOneBankTransactions.filter(row => row.kind === "fixed")),
    investmentCents: sum(novemberOneBankTransactions.filter(row => row.kind === "investment")),
    pendingCents: sum(novemberOneBankTransactions.filter(row => row.kind === "pending")),
    duplicateRentCents: sum(novemberOneBankTransactions.filter(row => row.kind === "duplicate-rent")),
    duplicateRepaymentCents: sum(novemberOneBankTransactions.filter(row => row.kind === "duplicate-repayment")),
    repaymentCents: sum(novemberOneBankTransactions.filter(row => row.kind === "repayment")),
    douyinRepaymentCents: sum(novemberOneBankTransactions.filter(row => row.kind === "repayment" && row.party === "深圳海豚小额贷款有限公司")),
    creditRepaymentCents: sum(novemberOneBankTransactions.filter(row => row.kind === "repayment" && row.method === "信用卡自动还款")),
    internalInCents: sum(novemberOneBankTransactions.filter(row => row.kind === "internal-transfer")),
    incomeCents: sum(novemberOneBankTransactions.filter(row => row.kind === "income"))
  };
}
