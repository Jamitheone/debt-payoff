// app.js — wires the debt table + budget to calc.js and renders the comparison.
// Service worker is registered by the injected tag in index.html.
(function () {
  "use strict";
  var KEY = "debtpay";
  var EXAMPLE = {
    debts: [
      { name: "Credit card", balance: 8000, apr: 24.9, min: 200 },
      { name: "Medical bill", balance: 1500, apr: 0, min: 50 },
      { name: "Car loan", balance: 11000, apr: 7, min: 240 }
    ],
    budget: 700
  };

  var usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  var $ = function (id) { return document.getElementById(id); };
  var state = load();

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.debts) && s.debts.length) return s;
    } catch (e) {}
    return JSON.parse(JSON.stringify(EXAMPLE));
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  // ---- debt table ----
  function rowHtml(d, i) {
    return '<tr data-i="' + i + '">' +
      '<td><input type="text" class="f-name" value="' + esc(d.name) + '" placeholder="Debt name"></td>' +
      '<td class="num"><input type="number" class="f-bal" min="0" step="100" inputmode="decimal" value="' + d.balance + '"></td>' +
      '<td class="num"><input type="number" class="f-apr" min="0" step="0.1" inputmode="decimal" value="' + d.apr + '"></td>' +
      '<td class="num"><input type="number" class="f-min" min="0" step="10" inputmode="decimal" value="' + d.min + '"></td>' +
      '<td class="num"><button class="rm" title="Remove" aria-label="Remove debt">&times;</button></td>' +
      '</tr>';
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function renderRows() {
    $("rows").innerHTML = state.debts.map(rowHtml).join("");
    $("budget").value = state.budget;
  }

  function readForm() {
    var rows = Array.prototype.slice.call(document.querySelectorAll("#rows tr"));
    state.debts = rows.map(function (tr) {
      return {
        name: tr.querySelector(".f-name").value || "Debt",
        balance: DEBT.num(tr.querySelector(".f-bal").value),
        apr: DEBT.num(tr.querySelector(".f-apr").value),
        min: DEBT.num(tr.querySelector(".f-min").value)
      };
    });
    state.budget = DEBT.num($("budget").value);
  }

  // ---- rendering results ----
  function fmtMonths(m) {
    if (m === 0) return "Already clear";
    var y = Math.floor(m / 12), mo = m % 12, out = [];
    if (y) out.push(y + " yr");
    if (mo) out.push(mo + " mo");
    return out.join(" ");
  }
  function freeDate(m) {
    var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + m);
    return d.toLocaleString("en-US", { month: "short", year: "numeric" });
  }
  function orderHtml(sim) {
    if (!sim.cleared || !sim.order.length) return "";
    return 'Payoff order<ol>' + sim.order.map(function (o) {
      return "<li>" + esc(o.name) + " &middot; month " + o.month + "</li>";
    }).join("") + "</ol>";
  }

  function fillCard(pre, sim) {
    var months = $(pre + "Months"), date = $(pre + "Date"), intEl = $(pre + "Int"),
        paid = $(pre + "Paid"), order = $(pre + "Order");
    if (!sim || !sim.cleared) {
      months.innerHTML = 'Never <span class="u">at this budget</span>';
      date.textContent = "never";
      intEl.textContent = sim ? usd.format(sim.totalInterest) + "+" : "\u00b7";
      paid.textContent = "\u00b7";
      order.innerHTML = "";
      return;
    }
    months.innerHTML = fmtMonths(sim.months) + ' <span class="u">(' + sim.months + ' payments)</span>';
    date.textContent = freeDate(sim.months);
    intEl.textContent = usd.format(sim.totalInterest);
    paid.textContent = usd.format(sim.totalPaid);
    order.innerHTML = orderHtml(sim);
  }

  function render() {
    readForm();
    save();
    var p = DEBT.plan(state.debts, state.budget);
    var msg = $("msg"), verdict = $("verdict"), cards = $("cards");
    $("cardAv").classList.remove("win");
    $("tagAv").style.display = "none";

    if (!p.feasible) {
      cards.style.opacity = ".4";
      verdict.style.display = "none";
      msg.className = "msg bad";
      msg.textContent = "Your monthly payment is below the minimums. You need at least " +
        usd.format(p.minimumsNeeded) + " a month just to cover them before any payoff plan works.";
      return;
    }
    cards.style.opacity = "1";
    msg.className = "msg"; msg.textContent = "";

    fillCard("av", p.avalanche);
    fillCard("sn", p.snowball);

    // never-clears warning (covers minimums but not the interest)
    if (!p.avalanche.cleared) {
      msg.className = "msg warn";
      msg.textContent = "At this budget the payments barely cover the interest, so the debt never clears. Raise the monthly amount to see a payoff date.";
      verdict.style.display = "none";
      return;
    }

    // winner + verdict (avalanche always costs the least interest)
    if (typeof p.interestSaved === "number" && p.interestSaved > 0.5) {
      $("cardAv").classList.add("win");
      $("tagAv").style.display = "block";
      verdict.style.display = "block";
      var mo = p.monthsSaved > 0 ? " and clears " + p.monthsSaved + " month" + (p.monthsSaved === 1 ? "" : "s") + " sooner" : "";
      verdict.innerHTML = "The <b>avalanche</b> saves you <b>" + usd.format(p.interestSaved) +
        "</b> in interest" + mo + ". The snowball clears your smallest balance first, which some people find easier to stick with.";
    } else {
      verdict.style.display = "block";
      verdict.innerHTML = "Both methods cost about the same here. Go with the <b>snowball</b> if knocking out a whole debt early keeps you motivated.";
    }
  }

  // ---- events ----
  $("rows").addEventListener("input", render);
  $("budget").addEventListener("input", render);
  $("rows").addEventListener("click", function (e) {
    if (!e.target.classList.contains("rm")) return;
    readForm();
    var i = +e.target.closest("tr").getAttribute("data-i");
    state.debts.splice(i, 1);
    if (!state.debts.length) state.debts.push({ name: "Debt", balance: 0, apr: 0, min: 0 });
    renderRows(); render();
  });
  $("add").addEventListener("click", function () {
    readForm();
    state.debts.push({ name: "", balance: 0, apr: 0, min: 0 });
    renderRows(); render();
  });
  $("reset").addEventListener("click", function () {
    state = JSON.parse(JSON.stringify(EXAMPLE));
    renderRows(); render();
  });

  renderRows();
  render();
})();
