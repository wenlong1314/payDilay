import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { chromium } from "playwright";

const source = (await Promise.all(["october-data.js", "october-alipay-data.js", "october-wechat-data.js", "october-two-data.js", "september-one-alipay-data.js"].map(file => fs.readFile(file, "utf8")))).join("\n");
const septemberRows = vm.runInNewContext(`${source}\nseptemberOneAlipayTransactions;`);
const septemberReport = vm.runInNewContext(`${source}\nsummarizeSeptemberOneAlipay();`);
assert.deepEqual(JSON.parse(JSON.stringify(septemberReport)), {
  rawCount:72, purchaseCount:27, grossPurchaseCents:350651, partialRefundCents:20000,
  netExpenseCents:330651, closedOrderCents:145174, repaymentCents:202019,
  crossMonthRefundCents:134200, replacedSummaryCents:330600
});
assert.equal(new Set(septemberRows.map(row => row.transactionId)).size, 72);
assert.equal(septemberRows.find(row => row.transactionId === "2026092723001455431414857510").budgetCents, 9992);
assert.ok(septemberRows.filter(row => row.status === "交易关闭" || row.sourceCategory === "退款" || row.sourceCategory === "信用借还" || row.treatment.includes("往返转账")).every(row => row.budgetCents === 0));
const crossRefunds = vm.runInNewContext(`${source}\nseptemberOneCrossMonthRefunds;`);
assert.equal(crossRefunds.reduce((sum, row) => sum + row.cents, 0), septemberRows.find(row => row.transactionId === crossRefunds[0].originalId).cents);
const ledger = vm.runInNewContext(`${source}\noctoberLedger;`);
const twoLedger = vm.runInNewContext(`${source}\noctoberTwoLedger;`);
assert.equal(twoLedger.wechatTransactions.length, 85);
assert.equal(new Set(twoLedger.wechatTransactions.map(row => row.transactionId)).size, 85);
assert.ok(twoLedger.wechatTransactions.every(row => Number.isSafeInteger(row.cents)));
assert.equal(twoLedger.wechatTransactions.filter(row => row.method.includes("退款")).length, 4);
assert.equal(twoLedger.wechatTransactions.filter(row => row.payment.includes("亲属卡")).length, 6);
assert.ok(twoLedger.wechatTransactions.filter(row => row.payment.includes("亲属卡") || row.direction === "收入" || row.status === "已全额退款").every(row => row.budgetCents === 0));
assert.deepEqual(Array.from(twoLedger.wechatTransactions.filter(row => row.refundCents > 0), row => row.budgetCents), [81,68]);
assert.equal(twoLedger.wechatTransactions.find(row => row.transactionId === "53010003508172202610220031085064").budgetCents, 0);
assert.equal(twoLedger.wechatTransactions.find(row => row.transactionId === "53010003508172202610220031085064").fixedKey, "父母买菜钱");
const duplicateInsurance = twoLedger.wechatTransactions.filter(row => row.party === "泰康在线");
assert.equal(duplicateInsurance.length, 2);
assert.equal(duplicateInsurance.reduce((sum, row) => sum + row.cents, 0), 14060);
assert.ok(duplicateInsurance.every(row => row.budgetCents === 0 && row.fixedKey === "父母医保" && row.treatment === "剔除重复医保"));
assert.equal(twoLedger.extraMeituanCents, 0);
assert.equal(twoLedger.replacedMeituanSummaryCents, 25800);
assert.equal(twoLedger.wechatTransactions.find(row => row.party === "手机充值-中国移动").budgetCents, 0);
const twoReport = vm.runInNewContext(`${source}\nsummarizeOctoberTwo();`);
assert.equal(twoLedger.alipayTransactions.length, 26);
assert.equal(new Set(twoLedger.alipayTransactions.map(row => row.transactionId)).size, 26);
assert.equal(twoLedger.alipayTransactions.filter(row => row.cents === 0).length, 3);
assert.deepEqual(JSON.parse(JSON.stringify(twoReport)), {
  alipayOutCents: 158451, alipayDailyCents: 148451, alipayFixedCents: 10000,
  nonBudgetRepaymentCents: 13463,
  wechatOutCents:571647, wechatFamilyOutCents:84500, wechatNonFamilyFullRefundCents:100000,
  wechatPartialRefundCents:154, wechatNetCents:386993, wechatFixedCents:119060, wechatDailyCents:267933,
  duplicateFixedInsuranceCents:14060, twoRecordedCents: 416384,
  mastercard: {alipayOutCents:39148,wechatOutCents:245280,outCents:284428,count:78,refundCents:154,netCents:284274,scope:"本次2号支付宝和微信明细，未核对独立卡账单"}
});
const paymentTotals = {};
for (const row of twoLedger.alipayTransactions.filter(row => row.direction === "支出")) paymentTotals[row.payment || "未列"] = (paymentTotals[row.payment || "未列"] || 0) + row.cents;
assert.deepEqual(paymentTotals, {"花呗":92022,"Mastercard(7899)":39148,"未列":0,"北京银行信用购":19264,"郑州银行储蓄卡(3513)":8017});
const report = vm.runInNewContext(`${source}\nsummarizeOctober();`);
assert.deepEqual(JSON.parse(JSON.stringify(report)), {
  fixedCents: 1401617, dailyCents: 504494, twoRecordedCents: 416384, recordedTotalCents: 2322495,
  matchedFixedCents: 1052256, investmentCents: 139616, offsetCents: 50000,
  outCents: 1737566, inCents: 4780439
});
assert.equal(ledger.transactions.length, 21);
const socialPair = ledger.transactions.filter(row => row.fixedKey === "1号社保");
assert.deepEqual(Array.from(socialPair, row => row.cents), [-882456, 539639]);
assert.equal(ledger.socialSecurityCents, 342817);
assert.equal(ledger.socialSecurityCents, -socialPair.reduce((sum, row) => sum + row.cents, 0));
assert.equal(socialPair[1].status, "社保抵减");
assert.equal(socialPair[1].method, "代发工资");
assert.equal(report.dailyCents, 504494, "social offset must not reduce nonfixed expenses again");
let balance = ledger.openingBalanceCents;
for (const row of ledger.transactions) {
  balance += row.cents;
  assert.equal(balance, row.balanceCents, `${row.date} ${row.party}: balance`);
}
assert.equal(balance, ledger.closingBalanceCents);
const out = ledger.transactions.filter(row => row.cents < 0).reduce((sum, row) => sum - row.cents, 0);
const incoming = ledger.transactions.filter(row => row.cents > 0).reduce((sum, row) => sum + row.cents, 0);
assert.equal(out, 1737566);
assert.equal(incoming, 4780439);
assert.equal(ledger.transactions.filter(row => row.status === "投资").reduce((sum, row) => sum - row.cents, 0), 139616);
assert.equal(report.outCents, report.dailyCents - ledger.wechatCents + report.matchedFixedCents + report.investmentCents + report.offsetCents);
assert.equal(ledger.transactions.filter(row => row.status === "往返抵销").reduce((sum, row) => sum + row.cents, 0), 0);
const markdown = await fs.readFile("家庭支出整理.md", "utf8");
for (const amount of ["23,224.95", "14,016.17", "3,428.17", "3,603.59", "4,163.84", "5,044.94", "2,842.74", "22,281.51", "5,137.51", "3,306.51"]) assert.ok(markdown.includes(amount), amount);
for (const row of septemberRows) assert.ok(markdown.includes(row.transactionId), row.transactionId);
assert.equal(markdown.includes("新增固定医保"), false);
assert.equal(markdown.includes("| 泰康医保（两笔） |"), false);
assert.match(markdown, /8,824.56 − 5,396.39 = 3,428.17/);
assert.match(markdown, /MASTERCARD\(7899\)卡支出汇总/);
for (const row of twoLedger.wechatTransactions) assert.ok(markdown.includes(row.transactionId), row.transactionId);
for (const row of twoLedger.alipayTransactions) assert.ok(markdown.includes(row.transactionId), row.transactionId);
assert.equal(markdown.includes("待补账单"), false);
assert.equal(markdown.includes("需要确认的去重事项"), false);

const novemberSource = await fs.readFile("november-two-alipay-data.js", "utf8");
const novemberRows = vm.runInNewContext(`${novemberSource}\nnovemberTwoAlipayTransactions;`);
const novemberReport = vm.runInNewContext(`${novemberSource}\nsummarizeNovemberTwoAlipay();`);
assert.deepEqual(JSON.parse(JSON.stringify(novemberReport)), {
  rawCount:40, expenseCount:32, totalCents:159084, fixedCents:20000, dailyCents:139084,
  repaymentCents:111286, failedRepaymentCents:111286, zeroMedicalCount:5,
  mastercardCents:51385, mastercardCount:15, scope:"仅2号11月支付宝，其他渠道、1号及其余固定支出待补充"
});
assert.equal(new Set(novemberRows.map(row => `${row.direction}:${row.transactionId}`)).size, 40);
assert.equal(novemberRows.filter(row => row.transactionId === "20261102484136532381").length, 2);
assert.ok(novemberRows.filter(row => row.sourceCategory === "信用借还" || row.cents === 0).every(row => row.includedCents === 0 && row.budgetCents === 0));
assert.equal(novemberRows.filter(row => row.fixedKey).length, 2);
assert.ok(novemberRows.filter(row => row.fixedKey).every(row => row.budgetCents === 0 && row.includedCents === 10000));
assert.equal(novemberRows.find(row => row.party.includes("河南")).budgetCents, 5000);
assert.equal(novemberRows.find(row => row.party === "抖音电商商家").sourceCategory, "文化休闲");
assert.equal(novemberRows.find(row => row.party === "抖音电商商家").category, "日用百货");
for (const row of novemberRows) assert.ok(markdown.includes(row.transactionId), row.transactionId);
for (const amount of ["1,590.84", "1,390.84", "513.85", "1,112.86"]) assert.ok(markdown.includes(amount), amount);

const novemberCombinedSource = novemberSource + "\n" + (await Promise.all(["november-two-wechat-data.js", "one-november-december-alipay-data.js", "one-november-december-wechat-data.js", "one-supplement-data.js", "november-one-bank-data.js", "november-one-douyin-data.js", "november-two-data.js"].map(file => fs.readFile(file, "utf8")))).join("\n");
const novemberWechatRows = vm.runInNewContext(`${novemberCombinedSource}\nnovemberTwoWechatTransactions;`);
const novemberCombined = vm.runInNewContext(`${novemberCombinedSource}\nsummarizeNovember();`);
assert.deepEqual(JSON.parse(JSON.stringify(novemberCombined.wechat)), {
  rawCount:42, outCount:39, outCents:395321, familyCardCount:5, familyCardCents:31390,
  internalTransferCents:142000, duplicateInsuranceCents:14060, incomeCents:2057, refundCents:0,
  fixedCents:140000, dailyCents:99261, includedCents:239261, includedCount:35,
  mastercardCents:78191, mastercardCount:24
});
assert.equal(novemberCombined.rawCount, 236);
assert.equal(novemberCombined.includedCount, 148);
assert.equal(novemberCombined.dailyCount, 139);
assert.equal(novemberCombined.totalCents, 2042397);
assert.equal(novemberCombined.fixedCents, 791500);
assert.equal(novemberCombined.dailyCents, 1250897);
assert.equal(novemberCombined.oneDailyCents, 1012552);
assert.equal(novemberCombined.twoDailyCents, 238345);
assert.equal(novemberCombined.actualIncludedCents, 2027397);
assert.equal(novemberCombined.fixedStandardCents, 15000);
assert.equal(novemberCombined.mastercardCents, 129576);
assert.equal(novemberCombined.mastercardCount, 39);
assert.equal(novemberCombined.fixedCents + novemberCombined.dailyCents, novemberCombined.totalCents);
assert.equal(novemberCombined.actualIncludedCents + novemberCombined.fixedStandardCents, novemberCombined.totalCents);
assert.equal(novemberCombined.wechat.outCents, novemberCombined.wechat.internalTransferCents + novemberCombined.wechat.duplicateInsuranceCents + novemberCombined.wechat.fixedCents + novemberCombined.wechat.dailyCents);
assert.equal(new Set(novemberWechatRows.map(row => row.transactionId)).size, 42);
assert.ok(novemberWechatRows.filter(row => row.direction === "收入" || row.party === "泰康在线" || row.party === "媳妇 (哎呦)").every(row => row.includedCents === 0 && row.budgetCents === 0));
const novemberPhones = novemberWechatRows.filter(row => row.fixedKey === "手机话费");
assert.equal(novemberPhones.length, 4);
assert.equal(new Set(novemberPhones.map(row => row.transactionId)).size, 4);
assert.equal(new Set(novemberPhones.map(row => row.merchantId)).size, 4);
assert.equal(novemberWechatRows.filter(row => row.merchantId === "1000039901202611017105461377017").length, 2);
assert.equal(novemberWechatRows.find(row => row.method === "微信红包（群红包）").budgetCents, 2000);
assert.ok(novemberWechatRows.every(row => !novemberRows.some(alipayRow => alipayRow.merchantId && alipayRow.merchantId === row.merchantId)));
for (const row of novemberWechatRows) {
  assert.ok(markdown.includes(row.transactionId), row.transactionId);
  assert.ok(markdown.includes(row.merchantId), row.merchantId);
}
for (const amount of ["3,819.55", "2,069.55", "678.71", "1,750.00", "1,295.76", "3,953.21", "313.90", "1,420.00"]) assert.ok(markdown.includes(amount), amount);

const oneAlipayRows = vm.runInNewContext(`${novemberCombinedSource}\noneNovemberDecemberAlipayTransactions;`);
const oneWechatRows = vm.runInNewContext(`${novemberCombinedSource}\noneNovemberDecemberWechatTransactions;`);
assert.equal(oneAlipayRows.length, 34);
assert.equal(oneWechatRows.length, 40);
assert.deepEqual(JSON.parse(JSON.stringify(novemberCombined.oneAlipay)), {
  rawCount:31, expenseCount:19, dailyCents:631514, pendingCents:89439,
  closedExpenseCents:46258, refundCents:46258, repaymentCents:116649
});
assert.deepEqual(JSON.parse(JSON.stringify(novemberCombined.oneWechat)), {
  rawCount:39, outCents:2918690, incomeCents:290390, familyCardCents:31390,
  fixedCents:460000, dailyCents:127300, prepaidCents:2300000
});
for (const refund of oneAlipayRows.filter(row => row.refundOf)) {
  const original = oneAlipayRows.find(row => row.transactionId === refund.refundOf);
  assert.equal(original.status, "交易关闭");
  assert.equal(refund.cents, original.cents);
  assert.equal(original.includedCents + refund.includedCents, 0);
}
assert.ok(oneAlipayRows.filter(row => row.status === "等待确认收货").every(row => row.includedCents === row.cents));
const familyOne = oneWechatRows.filter(row => row.month === "2026-11" && row.familyCard);
assert.equal(familyOne.length, 5);
for (const one of familyOne) {
  const two = novemberWechatRows.find(row => row.transactionId === one.transactionId);
  assert.equal(one.merchantId, two.merchantId);
  assert.equal(one.cents, two.cents);
  assert.equal(one.includedCents, 0);
  assert.equal(two.budgetCents, one.cents);
}
for (const two of novemberWechatRows.filter(row => row.party === "媳妇 (哎呦)")) {
  const one = oneWechatRows.find(row => row.transactionId === two.merchantId);
  assert.equal(one.cents, two.cents);
  assert.equal(one.includedCents + two.includedCents, 0);
}
const rent = oneWechatRows.find(row => row.fixedKey === "房租");
assert.equal(rent.cents, 2760000);
assert.equal(rent.includedCents, 460000);
assert.equal(rent.prepaidCents, 2300000);
assert.equal(novemberCombined.countedCashCents - novemberCombined.prepaidCents + novemberCombined.fixedStandardCents, novemberCombined.totalCents);
assert.equal(oneWechatRows.find(row => row.party === "菲儿" && row.direction === "支出").includedCents, 1990);
assert.equal(oneWechatRows.find(row => row.party === "深互动零壹贰").includedCents, 1100);
const allNovember = vm.runInNewContext(`${novemberCombinedSource}\ngetNovemberSourceRows();`);
assert.equal(new Set(allNovember.filter(row => row.includedCents > 0).map(row => row.transactionId)).size, 142);
const novemberRefundAdjustments = allNovember.filter(row => row.includedCents < 0);
assert.equal(novemberRefundAdjustments.length, 6);
assert.equal(novemberRefundAdjustments.reduce((total, row) => total + row.includedCents, 0), -53700);
assert.ok(novemberRefundAdjustments.every(row => row.owner === "1号" && row.category === "退款抵减" && !row.fixedKey));
const novemberIncluded = vm.runInNewContext(`${novemberCombinedSource}\ngetNovemberIncludedRows();`);
assert.equal(novemberIncluded.reduce((total, row) => total + row.includedCents, 0), novemberCombined.totalCents);
assert.equal(novemberIncluded.filter(row => row.includedCents < 0).length, 6);
assert.ok(oneWechatRows.filter(row => row.party === "V").every(row => /用户已确认.*消费/.test(row.note)));
assert.equal(oneWechatRows.filter(row => row.party === "V").reduce((total, row) => total + row.budgetCents, 0), 52000);
assert.ok(allNovember.every(row => !row.date.startsWith("2026/12") && !row.date.startsWith("2026-12")));
const decemberReport = vm.runInNewContext(`${novemberCombinedSource}\nsummarizeDecember();`);
assert.equal(decemberReport.rawCount, 6);
assert.equal(decemberReport.totalCents, 19900);
assert.equal(decemberReport.oneDailyCents, 13900);
assert.equal(decemberReport.twoDailyCents, 6000);
assert.equal(decemberReport.fixedCents, 0);
assert.equal(decemberReport.repaymentCents, 601472);
const decemberRows = vm.runInNewContext(`${novemberCombinedSource}\ngetDecemberSourceRows();`);
assert.equal(decemberRows.find(row => row.familyCard).owner, "2号");
for (const row of [...oneAlipayRows, ...oneWechatRows]) assert.ok(markdown.includes(row.transactionId), row.transactionId);
for (const amount of ["16,321.59", "7,588.14", "2,383.45", "6,350.00", "23,000.00", "462.58", "5,233.02"]) assert.ok(markdown.includes(amount), amount);

// Screenshots are evidence, not an additional copy of platform purchases or repayments.
const supplementRows = vm.runInNewContext(`${novemberCombinedSource}\noneSupplementTransactions;`);
const supplementBank = vm.runInNewContext(`${novemberCombinedSource}\noneSupplementBankRows;`);
assert.equal(supplementRows.length, 24);
assert.equal(supplementRows.filter(row => row.month === "2026-11").length, 22);
assert.equal(supplementRows.filter(row => row.kind === "expense").length, 4);
assert.equal(supplementRows.reduce((sum, row) => sum + row.includedCents, 0), 98129);
assert.ok(supplementRows.filter(row => !["expense", "unmatched-refund"].includes(row.kind)).every(row => row.includedCents === 0 && row.budgetCents === 0));
assert.equal(novemberCombined.supplement.internalTransferCents, 7676609);
assert.equal(novemberCombined.supplement.internalTransferCount, 3);
for (const id of ["shot-bank-1", "shot-bank-3", "shot-bank-4"]) {
  const transfer = supplementRows.find(row => row.transactionId === id);
  assert.equal(transfer.kind, "internal-transfer");
  assert.equal(transfer.includedCents, 0);
  assert.equal(transfer.budgetCents, 0);
  assert.equal(transfer.fixedKey, null);
  assert.equal(transfer.category, "资金流转");
  assert.match(transfer.treatment, /银行卡间转账·不计消费/);
}
assert.equal(supplementRows.filter(row => ["pending", "pending-rent"].includes(row.kind)).length, 0);
assert.equal(novemberCombined.supplement.unmatchedRefundCents, 990);
assert.equal(novemberCombined.supplement.jdCents, 86419);
assert.equal(novemberCombined.supplement.meituanCents, 11710);
assert.equal(novemberCombined.supplement.repaymentCents, 44659); // 412.19 once, plus 34.40.
assert.equal(novemberCombined.supplement.duplicateCreditCents, 16660);
assert.equal(supplementRows.filter(row => row.kind === "duplicate").length, 8);
for (const duplicate of supplementRows.filter(row => row.kind === "duplicate")) {
  const original = oneWechatRows.find(row => row.transactionId === duplicate.matchedWechatId);
  assert.ok(original);
  assert.equal(original.cents, duplicate.cents);
  assert.ok(original.date.startsWith(duplicate.date));
  assert.match(original.payment, /8595/);
  assert.equal(original.includedCents, original.cents);
}
let screenshotBalance = 4704438;
for (const row of supplementBank) {
  screenshotBalance += row.signedCents;
  assert.equal(screenshotBalance, row.balanceCents);
}
assert.equal(screenshotBalance, 2373140);
assert.equal(supplementBank.length, 7);
assert.equal(supplementBank.filter(row => row.date.startsWith("2026-11") && row.signedCents > 0).reduce((sum, row) => sum + row.signedCents, 0), 5452000);
assert.equal(supplementBank.filter(row => row.date.startsWith("2026-11") && row.signedCents < 0).reduce((sum, row) => sum - row.signedCents, 0), 7717828);
const jdRepay = supplementRows.find(row => row.transactionId === "shot-jd-3");
const jdBankRepay = supplementRows.find(row => row.transactionId === "shot-bank-6");
assert.equal(jdRepay.cents, jdBankRepay.cents);
assert.ok(jdBankRepay.date.startsWith(jdRepay.date));
assert.equal(jdRepay.repaymentGroup, jdBankRepay.repaymentGroup);
assert.equal(supplementRows.find(row => row.transactionId === "shot-bank-7").cents, supplementRows.find(row => row.transactionId === "shot-jd-1").cents);
assert.equal(supplementRows.find(row => row.transactionId === "shot-meituan-5").cents, supplementRows.filter(row => row.channel === "美团" && row.kind === "expense").reduce((sum, row) => sum + row.cents, 0));
assert.equal(supplementRows.find(row => row.kind === "unmatched-refund").includedCents, -990);
for (const row of supplementRows) {
  assert.ok(row.idIsLocal);
  assert.ok(markdown.includes(row.transactionId), row.transactionId);
}
for (const amount of ["20,423.97", "10,125.52", "7,915.00", "76,766.09", "6,014.72", "991.19"]) assert.ok(markdown.includes(amount), amount);

const newBankRows = vm.runInNewContext(`${novemberCombinedSource}\nnovemberOneBankTransactions;`);
assert.equal(newBankRows.length, 14);
let newBankBalance = 4876665;
for (const row of newBankRows) {
  newBankBalance += row.signedCents;
  assert.equal(newBankBalance, row.balanceCents);
  assert.ok(markdown.includes(row.transactionId));
}
assert.equal(newBankBalance, 8134178);
assert.deepEqual(JSON.parse(JSON.stringify(novemberCombined.oneBank)), {
  rawCount:14, outCents:3272126, inCents:6529639, dailyCents:48587,
  accommodationCents:28587, transportCents:20000, fixedCents:156500,
  investmentCents:133603, pendingCents:0, duplicateRentCents:2760000,
  duplicateRepaymentCents:3440, repaymentCents:169996, douyinRepaymentCents:118806,
  creditRepaymentCents:51190, internalInCents:5790000, incomeCents:739639
});
assert.equal(novemberCombined.totalCents - novemberCombined.oneDouyin.dailyCents - (1731278 - 990), 205087);
assert.equal(newBankRows.filter(row => row.includedCents > 0).length, 4);
assert.equal(newBankRows.filter(row => row.kind === "expense").length, 3);
assert.ok(newBankRows.filter(row => !["expense", "fixed"].includes(row.kind)).every(row => row.includedCents === 0 && row.budgetCents === 0));
for (const row of newBankRows.filter(row => row.matchedRecords.length)) {
  const original = allNovember.find(original => original.transactionId === row.matchedRecords[0]);
  assert.ok(original);
  assert.equal(row.cents, original.cents);
  assert.equal(row.date, original.date.slice(0, 10));
  assert.equal(row.includedCents, 0);
}
const newSchool = newBankRows.find(row => row.kind === "fixed");
assert.equal(newSchool.fixedKey, "孩子小班");
assert.equal(newSchool.includedCents, 156500);
assert.equal(newSchool.budgetCents, 0);
assert.ok(newBankRows.filter(row => row.kind === "income").every(row => row.fixedKey === null));
const hotelCharge = newBankRows.find(row => row.transactionId === "bank-nov-1");
assert.equal(hotelCharge.includedCents, 28587);
assert.equal(hotelCharge.budgetCents, 28587);
assert.equal(hotelCharge.category, "住宿");
assert.match(hotelCharge.note, /用户已确认.*酒店/);
const douyinRepayment = newBankRows.find(row => row.transactionId === "bank-nov-5");
assert.equal(douyinRepayment.cents, 118806);
assert.equal(douyinRepayment.includedCents, 0);
assert.equal(douyinRepayment.budgetCents, 0);
assert.match(douyinRepayment.treatment, /抖音还款/);
assert.equal(newBankRows.find(row => row.transactionId === "bank-nov-14").cents, 51190);
assert.equal(newBankRows.find(row => row.transactionId === "bank-nov-14").includedCents, 0);
assert.equal(newBankRows.filter(row => row.kind === "pending").length, 0);
assert.equal(novemberCombined.oneBank.outCents,
  novemberCombined.oneBank.dailyCents + novemberCombined.oneBank.fixedCents
  + novemberCombined.oneBank.investmentCents + novemberCombined.oneBank.pendingCents
  + novemberCombined.oneBank.duplicateRentCents + novemberCombined.oneBank.duplicateRepaymentCents + novemberCombined.oneBank.repaymentCents);

const douyinRows = vm.runInNewContext(`${novemberCombinedSource}\nnovemberOneDouyinTransactions;`);
const douyinSimilarGroups = vm.runInNewContext(`${novemberCombinedSource}\nnovemberOneDouyinSimilarGroups;`);
assert.deepEqual(JSON.parse(JSON.stringify(novemberCombined.oneDouyin)), {
  rawCount:48, outCount:40, outCents:238752, refundCount:8, refundCents:62180,
  matchedRefundCents:9470, unmatchedRefundCents:52710, dailyCents:107022,
  similarGroupCount:13, redemptionExcludedCents:69550, refundAdjustmentCents:52710
});
assert.equal(novemberCombined.totalCents - (1907778 - 990 + 28587), 107022);
assert.equal(2137060 - novemberCombined.totalCents, 69550 + 53700 - 28587);
assert.equal(new Set(douyinRows.map(row => row.transactionId)).size, 48);
assert.equal(new Set(douyinRows.map(row => row.merchantId)).size, 48);
assert.equal(douyinRows.filter(row => row.includedCents > 0).length, 24);
for (const row of douyinRows) {
  assert.match(row.transactionId, /^\d{28}$/);
  assert.match(row.merchantId, /^(?:\d{28}|ONP\d{29})$/);
  assert.ok(markdown.includes(row.transactionId));
  assert.ok(markdown.includes(row.merchantId));
  if (row.direction === "收入") assert.equal(row.includedCents, row.refundOf ? 0 : -row.cents);
  assert.equal(allNovember.filter(item => item.transactionId === row.transactionId).length, 1);
}
for (const refund of douyinRows.filter(row => row.refundOf)) {
  const original = douyinRows.find(row => row.transactionId === refund.refundOf);
  assert.equal(original.cents, refund.cents);
  assert.ok(original.date < refund.date);
  assert.equal(original.transactionId.slice(-4), refund.transactionId.slice(-4));
  assert.equal(original.includedCents + refund.includedCents, 0);
}
assert.equal(douyinRows.find(row => row.transactionId === "2105012611150505921589568299").refundOf, null);
for (const group of douyinSimilarGroups) {
  assert.equal(group.length, 2);
  assert.notEqual(group[0].transactionId, group[1].transactionId);
  assert.equal(group[0].description, group[1].description);
  assert.equal(group[0].cents, group[1].cents);
  assert.equal(group.filter(row => row.merchantId.startsWith("ONP")).length, 1);
  for (const source of group) {
    const current = douyinRows.find(row => row.transactionId === source.transactionId);
    if (source.merchantId.startsWith("ONP")) {
      assert.equal(current.includedCents, 0);
      assert.equal(current.redemption, true);
      assert.equal(current.purchaseOf, group.find(row => !row.merchantId.startsWith("ONP")).transactionId);
      assert.match(current.treatment, /核销记录/);
    } else {
      assert.equal(current.includedCents, current.cents);
      assert.equal(current.redemption, false);
    }
  }
  assert.equal(group.reduce((total, source) => total + douyinRows.find(row => row.transactionId === source.transactionId).includedCents, 0), group[0].cents);
}
for (const cents of [9911,6170]) {
  const rows = douyinRows.filter(row => row.cents === cents && row.direction === "支出");
  assert.equal(rows.length, 2);
  assert.ok(rows.every(row => row.includedCents === cents && row.similarTransactionIds.length === 0));
}
for (const amount of ["2,387.52", "1,070.22", "94.70", "527.10", "695.50", "537.00"]) assert.ok(markdown.includes(amount));

const browser = await chromium.launch({headless:true, executablePath:"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"});
try {
  const page = await browser.newPage({viewport:{width:1440,height:1000}});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve("index.html")).href);
  assert.equal(await page.locator("#month-select").inputValue(), "2026-11");
  assert.equal(await page.locator("#view-november").isVisible(), true);
  assert.equal(await page.locator("#november-total").innerText(), "¥20,423.97");
  await page.selectOption("#month-select", "2026-10");
  await page.locator("#october-total").getByText("¥23,224.95", {exact:true}).waitFor();
  assert.equal(await page.locator("#october-fixed").innerText(), "¥14,016.17");
  assert.match(await page.locator("#view-october").innerText(), /固定社保3,428.17元/);
  assert.equal(await page.locator("#october-daily").innerText(), "¥5,044.94");
  assert.equal(await page.locator("#october-two-daily").innerText(), "¥4,163.84");
  const summaryValues = await page.locator("#view-october .metric-grid .metric-value").allTextContents();
  const summaryCents = summaryValues.map(value => Math.round(Number(value.replace(/[¥,]/g, "")) * 100));
  assert.equal(summaryCents[0], summaryCents.slice(1).reduce((sum, value) => sum + value, 0));
  assert.equal(await page.locator("#view-october .metric-grid #october-investment").count(), 0);
  assert.match(await page.locator("#view-october .investment-note").innerText(), /不计入上方支出合计/);
  assert.equal(await page.locator("#october-investment").innerText(), "¥1,396.16");
  const categoryValues = await page.locator("#october-category-bars .category-amount").allTextContents();
  assert.equal(categoryValues.reduce((sum, value) => sum + Math.round(Number(value.replace(/[¥,]/g, "")) * 100), 0), 2322495);
  assert.match(await page.locator("#october-category-bars").innerText(), /3,603.59/);
  assert.equal(await page.locator("#october-two-alipay").innerText(), "¥1,584.51");
  assert.equal(await page.locator("#october-two-alipay-daily").innerText(), "¥1,484.51");
  assert.equal(await page.locator("#october-mastercard-total").innerText(), "¥2,842.74");
  assert.equal(await page.locator("#october-mastercard-body tr").count(), 80);
  assert.equal(await page.locator("#october-two-meituan").innerText(), "¥258.24");
  assert.match(await page.locator("#view-october").innerText(), /2,679.33/);
  assert.match(await page.locator("#view-october").innerText(), /原258元是汇总/);
  assert.match(await page.locator("#view-october").innerText(), /退款1.54/);
  assert.equal(await page.locator("#view-october").isVisible(), true);
  assert.equal(await page.locator("#view-overview").isVisible(), false);
  await page.screenshot({path:".preview/october-desktop.png",fullPage:true});
  await page.locator("#october-details-button").click();
  assert.equal(await page.locator("#expense-table-body tr").count(), 23 + twoLedger.alipayTransactions.length + twoLedger.wechatTransactions.length);
  assert.equal(await page.locator("#expense-table-body tr").filter({has:page.locator("td.amount-cell", {hasText:"待补金额"})}).count(), 0);
  assert.equal(await page.locator("#expense-table-body tr").filter({hasText:"剔除亲属卡"}).count(), 6);
  assert.match(await page.locator("#expense-table-body").innerText(), /仅计净额0.81元/);
  assert.match(await page.locator("#expense-table-body").innerText(), /50元手机话费/);
  assert.match(await page.locator("#table-summary").innerText(), /2,842.74/);
  assert.match(await page.locator("#expense-table-body").innerText(), /134.63（不计）/);
  assert.match(await page.locator("#expense-table-body").innerText(), /80.17/);
  assert.match(await page.locator("#table-summary").innerText(), /5,044.94/);
  assert.match(await page.locator("#expense-table-body").innerText(), /社保抵减/);
  assert.match(await page.locator("#expense-table-body").innerText(), /固定社保净额3428.17元/);
  assert.equal(await page.locator("#expense-table-body tr").filter({hasText:"剔除重复医保"}).count(), 2);
  assert.equal((await page.locator("#expense-table-body").innerText()).includes("待核对"), false);
  assert.equal(await page.locator(".filter-group").isVisible(), false);
  await page.locator("[data-view=fixed]").click();
  assert.match(await page.locator("#fixed-total").innerText(), /14,016.17/);
  assert.equal((await page.locator("#fixed-list").innerText()).includes("泰康"), false);
  const parentsInsurance = page.locator(".fixed-item").filter({hasText:"父母医保"});
  assert.equal(await parentsInsurance.count(), 1);
  assert.equal(await parentsInsurance.locator(".fixed-amount").innerText(), "¥150");
  assert.match(await page.locator("#fixed-list").innerText(), /1,250/);
  assert.equal(await page.locator(".fixed-item").count(), 9);
  assert.match(await page.locator("#fixed-list").innerText(), /3,428.17/);
  assert.match(await page.locator("#fixed-list").innerText(), /1,698/);
  async function verifyPerson(view, expectedCents) {
    await page.locator(`[data-view=${view}]`).click();
    assert.equal(await page.locator("#view-person-summary").isVisible(), true);
    assert.equal(await page.locator(`[data-view=${view}]`).getAttribute("aria-current"), "page");
    const centsFromText = value => Math.round(Number(value.replace(/[¥,]/g, "")) * 100);
    assert.equal(centsFromText(await page.locator("#person-summary-total").innerText()), expectedCents);
    for (const selector of ["#person-summary-channels .category-amount", "#person-summary-categories .category-amount", "#person-summary-body .amount-cell"]) {
      const amounts = await page.locator(selector).allTextContents();
      assert.equal(amounts.reduce((sum, value) => sum + centsFromText(value), 0), expectedCents, selector);
    }
  }
  async function verifyCategory(category, expectedCents) {
    const fullTotal = await page.locator("#person-summary-total").innerText();
    await page.locator(".person-detail-panel .table-wrap").evaluate(element => { element.scrollTop = element.scrollHeight; });
    await page.selectOption("#person-category-filter", category);
    const visibleCategories = await page.locator("#person-summary-body tr td:nth-child(4)").allTextContents();
    assert.ok(visibleCategories.length > 0);
    assert.ok(visibleCategories.every(value => value === category));
    const amounts = await page.locator("#person-summary-body .amount-cell").allTextContents();
    assert.equal(amounts.reduce((sum, value) => sum + Math.round(Number(value.replace(/[¥,]/g, ""))*100), 0), expectedCents);
    assert.equal(await page.locator("#person-summary-total").innerText(), fullTotal);
    assert.match(await page.locator("#person-summary-count").innerText(), /小计/);
    assert.equal(await page.locator(".person-detail-panel .table-wrap").evaluate(element => element.scrollTop), 0);
  }
  await verifyPerson("person-one", 504494);
  assert.equal(await page.locator("#person-summary-body tr").count(), 9);
  assert.match(await page.locator("#person-summary-body").innerText(), /洪情宜/);
  assert.equal((await page.locator("#person-summary-body").innerText()).includes("侯兴帆"), false);
  await verifyCategory("教育", 55000);
  assert.equal(await page.locator("#person-summary-body tr").count(), 1);
  await page.selectOption("#person-category-filter", "all");
  assert.equal(await page.locator("#person-summary-body tr").count(), 9);
  await page.screenshot({path:".preview/person-one-desktop.png",fullPage:true});
  await verifyPerson("person-two", 416384);
  assert.match(await page.locator("#person-summary-body").innerText(), /仅计净额0.81元/);
  assert.equal((await page.locator("#person-summary-body").innerText()).includes("泰康在线"), false);
  assert.equal((await page.locator("#person-summary-body").innerText()).includes("亲属卡"), false);
  await page.screenshot({path:".preview/person-two-desktop.png",fullPage:true});
  await verifyCategory("餐饮", 152649);
  await page.screenshot({path:".preview/person-two-category-desktop.png",fullPage:true});
  await page.selectOption("#month-select", "2026-09");
  assert.equal(await page.locator("#person-category-filter").inputValue(), "all");
  await verifyPerson("person-two", 321200);
  assert.match(await page.locator("#person-summary-note").innerText(), /估算/);
  await verifyPerson("person-one", 513751);
  assert.equal(await page.locator("#person-summary-body tr").count(), 29);
  assert.match(await page.locator("#person-summary-body").innerText(), /净额99.92元/);
  assert.match(await page.locator("#person-summary-body").innerText(), /Switch/);
  assert.equal((await page.locator("#person-summary-body").innerText()).includes("郑元"), false);
  await verifyCategory("服饰", 19797);
  assert.equal(await page.locator("#person-summary-body tr").count(), 2);
  await verifyCategory("文娱", 174800);
  await page.selectOption("#month-select", "2026-10");
  assert.equal(await page.locator("#person-category-filter").inputValue(), "all");
  assert.equal(await page.locator("#person-category-filter option[value='文娱']").count(), 0);
  assert.equal(await page.locator("#person-summary-total").innerText(), "¥5,044.94");
  await page.locator("[data-view=details]").click();
  await page.selectOption("#month-select", "2026-09");
  assert.match(await page.locator("#fixed-total").innerText(), /13,932/);
  assert.match(await page.locator("#fixed-list").innerText(), /3,392/);
  assert.match(await page.locator("#fixed-list").innerText(), /1,650/);
  assert.equal(await page.locator("#expense-table-body tr").count(), 43);
  assert.match(await page.locator("#table-summary").innerText(), /22,281.51/);
  await page.locator("[data-filter=daily]").click();
  assert.match(await page.locator("#table-summary").innerText(), /8,349.51/);
  await page.locator("[data-view=overview]").click();
  assert.equal(await page.locator("#view-overview").isVisible(), true);
  assert.equal(await page.locator("#view-october").isVisible(), false);
  assert.match(await page.locator(".person-comparison").innerText(), /1号/);
  assert.match(await page.locator(".person-comparison").innerText(), /2号/);
  assert.equal(await page.locator("#september-total").innerText(), "¥22,281.51");
  assert.equal(await page.locator("#september-one-total").innerText(), "¥5,137.51");
  assert.equal(await page.locator("#september-daily").innerText(), "¥8,349.51");
  const septemberCategories = await page.locator("#category-bars .category-amount").allTextContents();
  assert.equal(septemberCategories.reduce((sum, value) => sum + Math.round(Number(value.replace(/[¥,]/g, ""))*100), 0), 2228151);
  const septemberPayments = await page.locator("#payment-list .payment-value").allTextContents();
  assert.equal(septemberPayments.reduce((sum, value) => sum + Math.round(Number(value.replace(/[¥,]/g, ""))*100), 0), 834951);
  assert.equal(await page.locator("#september-one-alipay-body tr").count(), 72);
  await page.screenshot({path:".preview/september-desktop.png",fullPage:true});
  await page.selectOption("#month-select", "2026-10");
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:".preview/october-mobile.png",fullPage:true});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  for (const [view, cents] of [["person-one", 504494], ["person-two", 416384]]) {
    await verifyPerson(view, cents);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  }
  await page.screenshot({path:".preview/person-two-mobile.png",fullPage:true});
  await verifyCategory("餐饮", 152649);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.screenshot({path:".preview/person-two-category-mobile.png",fullPage:true});
  await page.locator("[data-view=fixed]").click();
  assert.equal(await page.locator(".fixed-item").count(),9);
  assert.match(await page.locator("#fixed-caption").innerText(), /10月社保和小班费已替换/);
  assert.match(await page.locator("#fixed-total").innerText(), /14,016.17/);
  await page.setViewportSize({width:320,height:800});
  await page.selectOption("#month-select", "2026-09");
  await page.locator("[data-view=overview]").click();
  await page.locator("#view-overview details summary").click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.locator("#view-overview details summary").click();
  await verifyPerson("person-one", 513751);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.screenshot({path:".preview/september-one-mobile.png",fullPage:true});
  await page.selectOption("#month-select", "2026-10");
  for (const [view, cents] of [["person-one", 504494], ["person-two", 416384]]) {
    await verifyPerson(view, cents);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  }
  await verifyCategory("医疗", 78472);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.locator("[data-view=overview]").click();
  await page.locator("#view-october details summary").click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.selectOption("#month-select", "2026-11");
  await page.setViewportSize({width:1440,height:1000});
  await page.locator("[data-view=overview]").click();
  assert.equal(await page.locator("#view-november").isVisible(), true);
  assert.equal(await page.locator("#view-october").isVisible(), false);
  assert.equal(await page.locator("#november-fixed").innerText(), "¥7,915");
  assert.equal(await page.locator("#november-one").innerText(), "¥10,125.52");
  assert.equal(await page.locator("#november-daily").innerText(), "¥2,383.45");
  assert.equal(await page.locator("#november-prepaid").innerText(), "¥23,000");
  assert.equal(await page.locator("#november-mastercard").innerText(), "¥1,295.76");
  const novemberCategories = await page.locator("#november-category-bars .category-amount").allTextContents();
  assert.equal(novemberCategories.reduce((sum, value) => sum + Math.round(Number(value.replace(/[¥,]/g, ""))*100), 0), 2042397);
  assert.match(await page.locator("#november-category-bars").innerText(), /退款抵减[\s\S]*¥-537/);
  const novemberMetricValues = await page.locator("#view-november .metric-value").allTextContents();
  const novemberMetricCents = novemberMetricValues.map(value => Math.round(Number(value.replace(/[¥,]/g, ""))*100));
  assert.equal(novemberMetricCents[0], novemberMetricCents.slice(1).reduce((sum, cents) => sum + cents, 0));
  assert.match(await page.locator("#view-november").innerText(), /不代表11月全家总支出/);
  assert.match(await page.locator("#november-internal-transfers").innerText(), /76,766.09/);
  assert.match(await page.locator("#november-internal-transfers").innerText(), /已确认均转到另一张卡/);
  assert.match(await page.locator("#november-internal-transfers").innerText(), /不计家庭支出/);
  assert.match(await page.locator("#november-bank-audit").innerText(), /1,336.03/);
  assert.match(await page.locator("#november-bank-pending").innerText(), /C3—C5已确认/);
  assert.match(await page.locator("#november-bank-pending").innerText(), /酒店花费.*住宿/);
  assert.match(await page.locator("#november-bank-pending").innerText(), /抖音还款/);
  assert.match(await page.locator("#november-bank-audit").innerText(), /485.87/);
  assert.match(await page.locator("#november-douyin-audit").innerText(), /1,070.22/);
  assert.match(await page.locator("#november-douyin-audit").innerText(), /527.1/);
  assert.match(await page.locator("#november-douyin-audit").innerText(), /695.5/);
  assert.equal(await page.locator("#november-douyin-similar-body tr").count(), 13);
  assert.equal(await page.locator("#view-november details .expense-table thead th").count(), 4);
  await page.locator("#november-douyin-similar-title").click();
  await page.screenshot({path:".preview/november-desktop.png",fullPage:true});
  await page.locator("#november-details-button").click();
  assert.equal(await page.locator("#expense-table-body tr").count(), 232);
  assert.match(await page.locator("#table-summary").innerText(), /原始236条/);
  assert.match(await page.locator("#table-summary").innerText(), /计入148笔流水/);
  assert.match(await page.locator("#expense-table-body").innerText(), /核销记录·不重复计支出/);
  assert.match(await page.locator("#expense-table-body").innerText(), /计入：¥-137/);
  assert.match(await page.locator("#expense-table-body").innerText(), /本地核对编号（非交易号）/);
  assert.match(await page.locator("#table-summary").innerText(), /标准¥150/);
  assert.match(await page.locator("#expense-table-body").innerText(), /失败还款/);
  await verifyPerson("person-two", 238345);
  assert.equal(await page.locator("#person-summary-body tr").count(), 60);
  const novemberPersonBody = await page.locator("#person-summary-body").innerText();
  for (const excluded of ["媳妇", "漂亮妈妈", "泰康在线", "手机充值"]) assert.equal(novemberPersonBody.includes(excluded), false, excluded);
  assert.match(novemberPersonBody, /亲属卡/);
  assert.match(novemberPersonBody, /发出群红包/);
  const novemberChannels = await page.locator("#person-summary-channels").innerText();
  assert.match(novemberChannels, /1,390.84/);
  assert.match(novemberChannels, /992.61/);
  await verifyCategory("餐饮", 79055);
  await verifyCategory("居住", 25000);
  await verifyCategory("人情往来", 22000);
  await verifyPerson("person-one", 1012552);
  assert.equal(await page.locator("#person-summary-body tr").count(), 79);
  const oneChannels = await page.locator("#person-summary-channels").innerText();
  assert.match(oneChannels, /京东/);
  assert.match(oneChannels, /864.19/);
  assert.match(oneChannels, /美团/);
  assert.match(oneChannels, /银行卡/);
  assert.match(oneChannels, /抖音/);
  assert.match(oneChannels, /1,070.22/);
  assert.match(oneChannels, /117.10/);
  assert.match(oneChannels, /485.87/);
  assert.equal((await page.locator("#person-summary-body").innerText()).includes("手机银行转账"), false);
  const novemberOneBody = await page.locator("#person-summary-body").innerText();
  for (const excluded of ["亲属卡", "A老公", "房东", "交易关闭"]) assert.equal(novemberOneBody.includes(excluded), false, excluded);
  assert.equal(await page.locator("#person-summary-body tr td:nth-child(2)").getByText("花呗", {exact:true}).count(), 0);
  await verifyCategory("教育", 292149);
  await verifyCategory("交通", 22547);
  await verifyCategory("人情往来", 35400);
  await verifyCategory("退款抵减", -53700);
  await verifyCategory("其他", 79902);
  await verifyCategory("住宿", 28587);
  await page.locator("[data-view=fixed]").click();
  assert.equal(await page.locator(".fixed-item").count(), 6);
  assert.match(await page.locator("#fixed-total").innerText(), /仅已录固定项/);
  assert.match(await page.locator("#fixed-list").innerText(), /已确认固定标准/);
  const novemberFixedAmounts = await page.locator("#fixed-list .fixed-amount").allTextContents();
  assert.equal(novemberFixedAmounts.reduce((sum, value) => sum + Math.round(Number(value.replace(/[¥,]/g, ""))*100), 0), 791500);
  assert.match(await page.locator("#fixed-list").innerText(), /孩子小班/);
  assert.match(await page.locator("#fixed-list").innerText(), /1,565/);
  for (const width of [390, 320]) {
    await page.setViewportSize({width,height:844});
    for (const view of ["overview", "details", "person-one", "person-two", "fixed"]) {
      await page.locator(`[data-view=${view}]`).click();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `November ${view} at ${width}`);
    }
    await verifyPerson("person-one", 1012552);
    await verifyCategory("退款抵减", -53700);
    assert.equal(await page.locator("#person-summary-body tr").count(), 6);
    await page.locator("[data-view=overview]").click();
    await page.screenshot({path:`.preview/november-${width}.png`,fullPage:true});
  }
  await page.selectOption("#month-select", "2026-12");
  await page.setViewportSize({width:1440,height:1000});
  assert.equal(await page.locator("#view-december").isVisible(), true);
  assert.equal(await page.locator("#december-total").innerText(), "¥199");
  assert.equal(await page.locator("#december-one").innerText(), "¥139");
  assert.equal(await page.locator("#december-two").innerText(), "¥60");
  await page.locator("#december-details-button").click();
  assert.equal(await page.locator("#expense-table-body tr").count(), 6);
  assert.match(await page.locator("#table-summary").innerText(), /还款¥6,014.72不计消费/);
  await verifyPerson("person-one", 13900);
  assert.equal((await page.locator("#person-summary-body").innerText()).includes("亲属卡"), false);
  await verifyPerson("person-two", 6000);
  assert.match(await page.locator("#person-summary-body").innerText(), /亲属卡/);
  await page.locator("[data-view=fixed]").click();
  assert.equal(await page.locator("#fixed-total").innerText(), "待提供");
  for (const width of [390,320]) {
    await page.setViewportSize({width,height:844});
    for (const view of ["overview","details","person-one","person-two","fixed"]) {
      await page.locator(`[data-view=${view}]`).click();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `December ${view} at ${width}`);
    }
  }
  await page.locator("[data-view=overview]").click();
  await page.screenshot({path:".preview/december-320.png",fullPage:true});
  assert.equal(errors.length,0,errors.join("\n"));
  console.log("PASS: 13 confirmed purchase/redemption pairs counted once; 3 refunds remove originals once; 6 unmatched historical refunds reduce November by 537; overview, personal/category totals and negative category filter agree; pending transfers, December, historical months and mobile layouts verified.");
  console.log("PASS: 85 WeChat source rows, family-card exclusions, full/partial refund accounting, fixed phone deduplication, 78 Mastercard charges/2 refunds, 26 Alipay rows, October totals/categories, 21 bank balances, MD figures, September/month navigation, 390px/320px layout, no runtime errors.");
} finally {
  await browser.close();
}
