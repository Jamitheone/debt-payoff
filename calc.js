// calc.js — debt payoff simulation (avalanche vs snowball).
// Pure math, no DOM. Runs in the browser (window.DEBT) and in node (module.exports).
// Every number comes from the user's own balances, APRs and payment. Nothing here
// is a looked-up statistic or an industry average.
(function (root) {
  "use strict";

  // ponytail: 100-year cap turns "never pays off at this budget" (min payment below the
  // monthly interest) into a clean flag instead of an infinite loop. Not a real schedule.
  var MAX_MONTHS = 1200;
  var EPS = 1e-9;

  function num(x) {
    var n = typeof x === "number" ? x : parseFloat(x);
    if (!isFinite(n) || n < 0) return 0; // junk / negative -> 0, never NaN
    return n;
  }

  function round2(x) {
    return Math.round((x + Number.EPSILON) * 100) / 100;
  }

  // debts: [{ name, balance, apr (annual %), min (minimum monthly payment) }]
  // budget: total dollars available per month toward ALL debts
  // strategy: "avalanche" (highest APR first) | "snowball" (smallest balance first)
  function simulate(debts, budget, strategy) {
    budget = num(budget);
    var d = debts.map(function (x, i) {
      return { idx: i, name: x.name, bal: num(x.balance), apr: num(x.apr), min: num(x.min), paidMonth: null };
    }).filter(function (x) { return x.bal > 0; });

    if (!d.length) {
      return { feasible: true, cleared: true, months: 0, totalInterest: 0, totalPaid: 0, order: [], perDebt: [] };
    }

    // Must at least cover the minimum payments, or nothing ever reduces.
    var sumMin = d.reduce(function (a, x) { return a + Math.min(x.min, x.bal); }, 0);
    if (budget + EPS < sumMin) {
      return { feasible: false, reason: "budget_below_minimums", minimumsNeeded: round2(sumMin) };
    }

    var totalInterest = 0, totalPaid = 0, months = 0, order = [];

    function pickTarget() {
      var active = d.filter(function (x) { return x.bal > EPS; });
      if (!active.length) return null;
      active.sort(function (a, b) {
        if (strategy === "snowball") return a.bal - b.bal || b.apr - a.apr; // smallest balance first
        return b.apr - a.apr || a.bal - b.bal;                              // highest APR first
      });
      return active[0];
    }

    while (months < MAX_MONTHS) {
      var active = d.filter(function (x) { return x.bal > EPS; });
      if (!active.length) break;
      months++;

      // 1. accrue one month of interest
      active.forEach(function (x) {
        var interest = x.bal * (x.apr / 100 / 12);
        x.bal += interest;
        totalInterest += interest;
      });

      // 2. pay each minimum (capped at the balance)
      var pool = budget;
      active.forEach(function (x) {
        var pay = Math.min(x.min, x.bal);
        x.bal -= pay; pool -= pay; totalPaid += pay;
      });

      // 3. throw everything left at the strategy's target, cascading as debts clear
      pool = Math.max(0, pool);
      var guard = 0;
      while (pool > EPS && guard++ < d.length + 2) {
        var t = pickTarget();
        if (!t) break;
        var pay = Math.min(pool, t.bal);
        t.bal -= pay; pool -= pay; totalPaid += pay;
      }

      // 4. record anything paid off this month
      active.forEach(function (x) {
        if (x.bal <= EPS && x.paidMonth === null) {
          x.bal = 0; x.paidMonth = months;
          order.push({ name: x.name, idx: x.idx, month: months });
        }
      });
    }

    var cleared = d.every(function (x) { return x.bal <= EPS; });
    return {
      feasible: true,
      cleared: cleared,
      months: cleared ? months : null, // null = never clears at this budget
      totalInterest: round2(totalInterest),
      totalPaid: round2(totalPaid),
      order: order,
      perDebt: d.map(function (x) { return { name: x.name, idx: x.idx, payoffMonth: x.paidMonth }; })
    };
  }

  // Compare both strategies and report what avalanche saves over snowball.
  function plan(debts, budget) {
    var av = simulate(debts, budget, "avalanche");
    if (!av.feasible) return { feasible: false, reason: av.reason, minimumsNeeded: av.minimumsNeeded };
    var sn = simulate(debts, budget, "snowball");
    var out = { feasible: true, avalanche: av, snowball: sn };
    if (av.cleared && sn.cleared) {
      out.interestSaved = round2(sn.totalInterest - av.totalInterest); // avalanche is the interest-minimizing order
      out.monthsSaved = sn.months - av.months;
    }
    return out;
  }

  var DEBT = { simulate: simulate, plan: plan, num: num, round2: round2, MAX_MONTHS: MAX_MONTHS };
  if (typeof module !== "undefined" && module.exports) module.exports = DEBT;
  root.DEBT = DEBT;
})(typeof self !== "undefined" ? self : this);
