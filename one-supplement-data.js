// 1号补充截图。金额均为分；shot-* 是本地核对编号，不是银行/商户交易号。
// 截图仅显示部分记录，不把额度、余额或月度汇总再次当作消费。
const oneSupplementSources = {
  bank: "codex-clipboard-979830f1-ddb9-4ba2-a9cb-7b05ced296a8.jpg",
  credit: "codex-clipboard-6eef529a-c661-463f-bbbc-0bda88db3338.jpg",
  jd: "codex-clipboard-9ef7f52a-caca-4054-b6a7-59fe12f2e6bb.jpg",
  meituan: "codex-clipboard-b4d8ca98-b76a-46ae-accd-df28a0c00abe.jpg"
};

const oneSupplementBankRows = [
  ["2026-11-02 11:43:28", "手机银行转账", -4700000, 4438, "pending-rent"],
  ["2026-11-06 15:57:00", "谭斌-谭斌提交的付款单", 3054400, 3058838, "income"],
  ["2026-11-11 11:44:37", "手机银行转账", -876609, 2182229, "pending"],
  ["2026-11-11 14:48:03", "手机银行转账", -2100000, 82229, "pending"],
  ["2026-11-16 10:39:13", "银联入账：谭斌提交的…", 2397600, 2479829, "income"],
  ["2026-11-21 09:10:07", "网银在线-平台商户", -41219, 2438610, "repayment"],
  ["2026-12-01 19:39:35", "网银在线-京东白条", -65470, 2373140, "repayment"]
].map(([date, party, signedCents, balanceCents, kind], index) => ({
  transactionId: `shot-bank-${index + 1}`, date, party, signedCents, balanceCents, kind,
  channel: "银行卡", payment: "借记卡(0721)", cents: Math.abs(signedCents),
  direction: signedCents > 0 ? "收入" : "支出", category: kind === "pending-rent" ? "居住" : "待核对", includedCents: 0,
  treatment: kind === "pending-rent" ? "疑似半年房租·待核对" : kind === "pending" ? "转账用途待核对·暂不计" : kind === "income" ? "入账单列·不抵消费" : "还款·不计消费",
  description: party,
  repaymentGroup: kind === "repayment" ? (date.startsWith("2026-11") ? "jd-nov-repay" : "jd-dec-repay") : null,
  matchedRecords: kind === "repayment" ? [date.startsWith("2026-11") ? "shot-jd-3" : "shot-jd-1"] : [],
  note: kind === "pending-rent" ? "用户补充：47000元应该是半年房租，暂记疑似房租。与11月16日微信已录27600元房租的关系、实际租期及是否含押金尚未确认；现有月租4600元×6为27600元，不能直接替换、叠加或重新分摊，暂不计消费或已确认预付"
    : kind === "pending" ? "用户补充：这笔用途仍不确定。截图未列收款方，不能认定为消费、社保或内部转账；待确认后再归类，不在已录消费合计中"
    : kind === "income" ? "保留截图原摘要；未确认是工资或其他款项，不自动抵减支出"
    : date.startsWith("2026-11") ? "与京东11月21日09:10白条412.19元还款及小金库转入为同一资金链，均不作新增消费"
    : "明确为白条还款；金额与11月15日京东药品654.70元一致，疑似对应，订单关联待完整账单确认；不在12月重复计消费",
  source: oneSupplementSources.bank
}));

const oneSupplementCreditRows = [
  ["2026-11-15", "财付通-铭度微付", 200, "4500000573202611155975894813"],
  ["2026-11-15", "财付通-呷哺呷哺", 300, "4500000512202611156137510518"],
  ["2026-11-14", "财付通-名创优品", 2190, "4200003236202611144180861087"],
  ["2026-11-14", "财付通-北京麦当劳食品有限公司", 500, "4500000415202611141850478832"],
  ["2026-11-14", "财付通-金烫烫", 1600, "4200003144202611146462570275"],
  ["2026-11-14", "财付通-北京麦当劳食品有限公司", 2350, "4500000394202611146506991320"],
  ["2026-11-10", "财付通-北京陈立硕博食品有限公司", 1530, "4500000544202611101054130865"],
  ["2026-11-08", "财付通-孩子王", 7990, "4200003147202611088279487658"]
].map(([date, party, cents, matchedWechatId], index) => ({
  transactionId: `shot-credit-${index + 1}`, date, party, cents, matchedWechatId,
  matchedRecords: [matchedWechatId], channel: "信用卡", payment: "招商银行信用卡(8595)",
  direction: "支出", category: "重复记录", includedCents: 0, kind: "duplicate",
  treatment: "已含微信·不重复计", description: party,
  note: `按日期、金额、尾号及商户匹配既有1号微信交易号${matchedWechatId}。截图未提供独立订单号；截图8笔166.60元不代表整张卡完整账单`,
  source: oneSupplementSources.credit
}));

const oneSupplementPlatformRows = [
  {transactionId: "shot-jd-1", date: "2026-11-15 20:46", party: "京东药品", description: "[欧唐静]恩格列净片 10mg*10…，共4件", channel: "京东", category: "医疗", cents: 65470, payment: "截图未列付款方式", kind: "expense"},
  {transactionId: "shot-jd-2", date: "2026-11-08 20:42", party: "京东奶粉", description: "全球购-爱他美 幼儿奶粉 澳…，共1件", channel: "京东", category: "母婴", cents: 20949, payment: "截图未列付款方式", kind: "expense"},
  {transactionId: "shot-jd-3", date: "2026-11-21 09:10", party: "白条自动还款", description: "已还款至11月账单", channel: "京东", cents: 41219, payment: "白条", kind: "repayment", repaymentGroup: "jd-nov-repay", matchedRecords: ["shot-bank-6", "shot-jd-4"]},
  {transactionId: "shot-jd-4", date: "2026-11-21 09:10", party: "白条自动还款-转入", description: "小金库", channel: "京东", cents: 41219, payment: "小金库", kind: "funding", matchedRecords: ["shot-bank-6", "shot-jd-3"]},
  {transactionId: "shot-meituan-1", date: "2026-11-29 17:49", party: "绿茶餐厅", description: "面包诱惑（必须与套餐…）", channel: "美团", category: "餐饮", cents: 2490, payment: "美团月付", kind: "expense"},
  {transactionId: "shot-meituan-2", date: "2026-11-29 17:38", party: "绿茶餐厅", description: "暖冬食序双人餐", channel: "美团", category: "餐饮", cents: 10210, payment: "美团月付", kind: "expense"},
  {transactionId: "shot-meituan-3", date: "2026-11-17 23:22", party: "北京隆德法律咨询·律师服务·律师…", description: "退款9.90元，原订单未提供", channel: "美团", cents: 990, payment: "退至美团月付", kind: "unmatched-refund", direction: "退款"},
  {transactionId: "shot-meituan-4", date: "2026-11-08 16:12", party: "美团月付代扣还款", description: "2026年11月账单（截图截断）", channel: "美团", cents: 3440, payment: "招商银行储蓄卡(5765)", kind: "repayment", repaymentGroup: "meituan-nov-repay"},
  {transactionId: "shot-meituan-5", date: "2026-12-01 19:40", party: "美团月付主动还款", description: "2026年12月账单（截图截断）", channel: "美团", cents: 12700, payment: "美团余额 + 招商银行储蓄卡(5765)", kind: "repayment", repaymentGroup: "meituan-dec-repay", matchedRecords: ["shot-meituan-1", "shot-meituan-2"]}
].map(row => ({
  category: "资金流转", direction: "支出", includedCents: row.kind === "expense" ? row.cents : 0,
  treatment: row.kind === "expense" ? "非固定支出" : row.kind === "unmatched-refund" ? "退款原单待匹配·暂不抵减" : "还款/资金流转·不计消费",
  note: row.kind === "expense" ? "按截图逐笔计入，月度汇总不另叠加；之后的还款不得再次计入"
    : row.kind === "unmatched-refund" ? "原订单日期和是否已计入账本未确认，退款单列待核对，不抵减本次两笔绿茶消费"
    : row.transactionId === "shot-meituan-5" ? "与11月两笔绿茶消费24.90+102.10合计127元一致，按还款排除；完整订单关联待补充"
    : "还款及配套转入不代表当月新增消费；原消费按发生月核对，同一还款资金链不能多算",
  ...row, source: row.channel === "京东" ? oneSupplementSources.jd : oneSupplementSources.meituan
}));

const oneSupplementTransactions = [...oneSupplementBankRows, ...oneSupplementCreditRows, ...oneSupplementPlatformRows].map(row => ({
  ...row, month: row.date.slice(0, 7), owner: "1号", idIsLocal: true,
  method: "截图记录", status: "截图所示流水", budgetCents: row.includedCents,
  fixedKey: null
}));

// 截图下半部为10月局部信息；消费明细未显示，不据此改写10月合计。
const oneSupplementOctoberContext = {jdHeaderCents: 37520, repaymentCents: 244197, repaymentDate: "2026-10-21 09:09"};

function summarizeOneSupplement(month) {
  const rows = oneSupplementTransactions.filter(row => row.month === month);
  const sum = selected => selected.reduce((total, row) => total + row.cents, 0);
  const uniqueRepayments = new Map(rows.filter(row => row.repaymentGroup).map(row => [row.repaymentGroup, row.cents]));
  return {
    rawCount: rows.length,
    dailyCents: rows.reduce((total, row) => total + row.budgetCents, 0),
    jdCents: sum(rows.filter(row => row.channel === "京东" && row.kind === "expense")),
    meituanCents: sum(rows.filter(row => row.channel === "美团" && row.kind === "expense")),
    pendingTransferCents: sum(rows.filter(row => row.kind === "pending")),
    pendingRentCents: sum(rows.filter(row => row.kind === "pending-rent")),
    pendingOutflowCents: sum(rows.filter(row => ["pending", "pending-rent"].includes(row.kind))),
    unmatchedRefundCents: sum(rows.filter(row => row.kind === "unmatched-refund")),
    duplicateCreditCents: sum(rows.filter(row => row.kind === "duplicate")),
    repaymentCents: [...uniqueRepayments.values()].reduce((total, cents) => total + cents, 0)
  };
}
