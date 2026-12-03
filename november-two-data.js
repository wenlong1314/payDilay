// 11月按月消费口径合并双方账单、1号补充截图及银行卡流水。亲属卡只归2号。
const novemberParentMedicalCents = 15000;

function getNovemberSourceRows() {
  return [
    ...novemberTwoAlipayTransactions.map(row => ({...row, owner: "2号", channel: "支付宝"})),
    ...novemberTwoWechatTransactions.map(row => ({...row, owner: "2号", channel: "微信"})),
    ...oneNovemberDecemberAlipayTransactions.filter(row => row.month === "2026-11"),
    ...oneNovemberDecemberWechatTransactions.filter(row => row.month === "2026-11"),
    ...oneSupplementTransactions.filter(row => row.month === "2026-11"),
    ...novemberOneBankTransactions,
    ...novemberOneDouyinTransactions
  ];
}

function getNovemberFixedRows() {
  const observed = new Map();
  getNovemberSourceRows().filter(row => row.fixedKey && row.includedCents > 0).forEach(row => {
    observed.set(row.fixedKey, (observed.get(row.fixedKey) || 0) + row.includedCents);
  });
  return [
    ...[...observed].map(([item, cents]) => ({
      item, cents, basis: item === "房租" ? "实付27600元中按月分摊4600元，余23000元单列预付" : "本月已提供流水实付"
    })),
    { item: "父母医保", cents: novemberParentMedicalCents, basis: "沿用已确认固定标准；重复泰康140.60元不另加" }
  ];
}

function getNovemberIncludedRows() {
  return [
    ...getNovemberSourceRows().filter(row => row.includedCents !== 0),
    { category: "保险", includedCents: novemberParentMedicalCents, channel: "固定标准" }
  ];
}

function summarizeNovember() {
  const alipay = summarizeNovemberTwoAlipay();
  const wechat = summarizeNovemberTwoWechat();
  const oneAlipay = summarizeOneAlipay("2026-11");
  const oneWechat = summarizeOneWechat("2026-11");
  const supplement = summarizeOneSupplement("2026-11");
  const oneBank = summarizeNovemberOneBank();
  const oneDouyin = summarizeNovemberOneDouyin();
  const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);
  const rows = getNovemberSourceRows();
  const oneDailyCents = sum(rows.filter(row => row.owner === "1号"), "budgetCents");
  const twoDailyCents = alipay.dailyCents + wechat.dailyCents;
  const actualIncludedCents = sum(rows, "includedCents");
  return {
    rawCount: rows.length,
    includedCount: rows.filter(row => row.includedCents !== 0).length,
    dailyCount: rows.filter(row => row.budgetCents !== 0).length,
    fixedCents: sum(rows.filter(row => row.fixedKey), "includedCents") + novemberParentMedicalCents,
    dailyCents: oneDailyCents + twoDailyCents, oneDailyCents, twoDailyCents,
    totalCents: actualIncludedCents + novemberParentMedicalCents,
    actualIncludedCents, fixedStandardCents: novemberParentMedicalCents,
    prepaidCents: oneWechat.prepaidCents,
    countedCashCents: actualIncludedCents + oneWechat.prepaidCents,
    mastercardCents: alipay.mastercardCents + wechat.mastercardCents,
    mastercardCount: alipay.mastercardCount + wechat.mastercardCount,
    alipay, wechat, oneAlipay, oneWechat, supplement, oneBank, oneDouyin,
    scope: "双方支付宝和微信、1号补充截图、银行卡及抖音已录；13组购买与核销只计一次，往期退款537元冲减11月；携程酒店285.87元已计住宿，海豚1188.06元确认为抖音还款不重复计消费，信用卡还款511.90元排除；其余账单待补充"
  };
}

// 本次附带的12月记录独立保存。12月亲属卡60元仅在2号展示。
function getDecemberSourceRows() {
  return [
    ...oneNovemberDecemberAlipayTransactions.filter(row => row.month === "2026-12"),
    ...oneNovemberDecemberWechatTransactions.filter(row => row.month === "2026-12").map(row => row.familyCard
      ? {...row, owner: "2号", category: "其他", party: "亲属卡消费（商户待补充）", includedCents: row.cents, budgetCents: row.cents,
        treatment: "亲属卡归2号·只计一次", note: "1号付款方提供的亲属卡60元，按用户要求只归2号；12月2号原始微信账单待补充，同号记录后续不得重复添加"}
      : row),
    ...oneSupplementTransactions.filter(row => row.month === "2026-12")
  ];
}

function summarizeDecember() {
  const rows = getDecemberSourceRows();
  const sum = selected => selected.reduce((total, row) => total + row.includedCents, 0);
  return {
    rawCount: rows.length, totalCents: sum(rows), fixedCents: 0,
    oneDailyCents: sum(rows.filter(row => row.owner === "1号")),
    twoDailyCents: sum(rows.filter(row => row.owner === "2号")),
    repaymentCents: summarizeOneAlipay("2026-12").repaymentCents + summarizeOneSupplement("2026-12").repaymentCents,
    scope: "仅本次附带12月1日记录，12月其余账单及固定支出待补充"
  };
}
