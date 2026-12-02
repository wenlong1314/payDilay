// 11月仅汇总已提供的2号支付宝和微信；父母医保沿用此前确认的150元标准，其他固定项目待补充。
const novemberParentMedicalCents = 15000;

function getNovemberFixedRows() {
  const observed = new Map();
  [...novemberTwoAlipayTransactions, ...novemberTwoWechatTransactions].filter(row => row.fixedKey && row.includedCents > 0).forEach(row => {
    observed.set(row.fixedKey, (observed.get(row.fixedKey) || 0) + row.includedCents);
  });
  return [
    ...[...observed].map(([item, cents]) => ({ item, cents, basis: "本月已提供流水实付" })),
    { item: "父母医保", cents: novemberParentMedicalCents, basis: "沿用已确认固定标准；重复泰康140.60元不另加" }
  ];
}

function getNovemberIncludedRows() {
  return [
    ...novemberTwoAlipayTransactions.filter(row => row.includedCents > 0).map(row => ({...row, channel: "支付宝"})),
    ...novemberTwoWechatTransactions.filter(row => row.includedCents > 0).map(row => ({...row, channel: "微信"})),
    { category: "保险", includedCents: novemberParentMedicalCents, channel: "固定标准" }
  ];
}

function summarizeNovember() {
  const alipay = summarizeNovemberTwoAlipay();
  const wechat = summarizeNovemberTwoWechat();
  return {
    rawCount: alipay.rawCount + wechat.rawCount,
    includedCount: alipay.expenseCount + wechat.includedCount,
    dailyCount: [...novemberTwoAlipayTransactions, ...novemberTwoWechatTransactions].filter(row => row.budgetCents > 0).length,
    fixedCents: alipay.fixedCents + wechat.fixedCents + novemberParentMedicalCents,
    dailyCents: alipay.dailyCents + wechat.dailyCents,
    totalCents: alipay.totalCents + wechat.includedCents + novemberParentMedicalCents,
    actualIncludedCents: alipay.totalCents + wechat.includedCents,
    fixedStandardCents: novemberParentMedicalCents,
    mastercardCents: alipay.mastercardCents + wechat.mastercardCents,
    mastercardCount: alipay.mastercardCount + wechat.mastercardCount,
    alipay, wechat,
    scope: "仅2号支付宝和微信及父母医保标准，1号、其他渠道和其余固定支出待补充"
  };
}
