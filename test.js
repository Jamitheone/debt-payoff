// test.js — node oracle for calc.js. Run: node test.js
// Mixes exact hand-checked values with the two always-true invariants
// (avalanche never costs more interest or more months than snowball).
var D = require("./calc.js");
var n = 0;
function ok(cond, msg) { if (!cond) { console.error("FAIL:", msg); process.exit(1); } n++; }
function near(a, b, eps, msg) { ok(Math.abs(a - b) <= (eps || 0.01), msg + " (" + a + " vs " + b + ")"); }

// 1. Single debt, 0% APR, $1200 at $100/mo -> exactly 12 months, $0 interest.
var z = D.simulate([{ name: "A", balance: 1200, apr: 0, min: 0 }], 100, "avalanche");
ok(z.feasible && z.cleared, "0% feasible+cleared");
ok(z.months === 12, "0% debt clears in 12 months");
near(z.totalInterest, 0, 0.001, "0% debt charges no interest");

// 2. Single debt, 12% APR ($1000) at $100/mo budget -> 11 months (closed form 10.59 -> ceil).
var one = D.simulate([{ name: "A", balance: 1000, apr: 12, min: 25 }], 100, "avalanche");
ok(one.months === 11, "12% $1000 @ $100/mo clears in 11 months");
ok(one.totalInterest > 0, "12% debt charges interest");

// 3. Single debt: avalanche === snowball exactly (order is moot with one debt).
var sn1 = D.simulate([{ name: "A", balance: 1000, apr: 12, min: 25 }], 100, "snowball");
ok(sn1.months === one.months, "single debt: same months both strategies");
near(sn1.totalInterest, one.totalInterest, 0.001, "single debt: same interest both strategies");

// 4. Balance and APR disagree -> strategies order differently; avalanche saves interest.
//    Small balance is LOW apr, big balance is HIGH apr.
var debts = [
  { name: "Card", balance: 1000, apr: 5, min: 20 },
  { name: "Loan", balance: 5000, apr: 25, min: 100 }
];
var p = D.plan(debts, 400);
ok(p.feasible, "disagree case feasible");
ok(p.avalanche.cleared && p.snowball.cleared, "both strategies clear");
ok(p.avalanche.totalInterest <= p.snowball.totalInterest + 0.01, "INVARIANT: avalanche interest <= snowball");
ok(p.avalanche.months <= p.snowball.months, "INVARIANT: avalanche months <= snowball months");
ok(p.interestSaved >= 0, "interestSaved is non-negative");
ok(p.interestSaved > 0, "disagree case: avalanche strictly saves interest");

// 5. When balance order and APR order AGREE, both strategies match -> saves nothing.
var agree = [
  { name: "Card", balance: 1000, apr: 25, min: 20 },  // small AND high apr
  { name: "Loan", balance: 5000, apr: 5, min: 100 }   // big AND low apr
];
var pa = D.plan(agree, 400);
near(pa.interestSaved, 0, 0.01, "agreeing orders save no interest");
ok(pa.monthsSaved === 0, "agreeing orders save no months");

// 6. Budget below the minimums is infeasible and says what is needed.
var inf = D.plan([
  { name: "A", balance: 2000, apr: 10, min: 100 },
  { name: "B", balance: 2000, apr: 10, min: 100 }
], 150);
ok(inf.feasible === false, "below-minimums is infeasible");
ok(inf.reason === "budget_below_minimums", "infeasible reason is set");
near(inf.minimumsNeeded, 200, 0.01, "reports $200 of minimums needed");

// 7. Minimum below the monthly interest -> never clears (flag, no infinite loop).
var never = D.simulate([{ name: "A", balance: 10000, apr: 24, min: 150 }], 150, "avalanche");
ok(never.feasible === true, "never-case is feasible (covers the minimum)");
ok(never.cleared === false, "never-case does not clear");
ok(never.months === null, "never-case months is null");

// 8. num() coerces junk and negatives to 0 (never NaN).
ok(D.num("abc") === 0 && D.num(-5) === 0 && D.num("3.5") === 3.5, "num() coerces safely");

// 9. Empty debt list is a trivial, cleared plan.
var empty = D.plan([], 500);
ok(empty.feasible && empty.avalanche.months === 0, "empty debt list clears in 0 months");

console.log("debt-payoff calc ok (" + n + " asserts)");
