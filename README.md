# Debt Payoff Planner

A free, open-source debt payoff planner. Enter your debts and what you can pay each month, and it compares the **avalanche** and **snowball** methods: your debt-free date, total interest, total paid, and exactly what one method saves over the other.

**Live:** https://jamitheone.github.io/debt-payoff/

Runs entirely in your browser. Nothing you type leaves your device, no accounts, no tracking. Installs as an app on Mac, iPhone, and Android (it is a PWA).

## How it works

Each month the planner:

1. Adds one month of interest to every balance (APR divided by twelve).
2. Pays every minimum (capped at the balance).
3. Throws whatever budget is left at one target debt, cascading to the next as debts clear.

- **Avalanche** aims the extra at your **highest APR**. This always costs the least total interest.
- **Snowball** aims it at your **smallest balance**. This clears individual debts faster and is easier for some people to stick with.

Both methods use the same monthly budget, so the difference between them is real money.

## About the numbers (and what this is not)

Every figure comes from the numbers you enter. There are no looked-up statistics, industry averages, or invented assumptions baked in.

It is an **estimate**. It assumes fixed APRs, fixed minimum payments, and that you pay the full budget every month. It does not know about fees, promotional or deferred-interest rates, changing minimums, or your real statement dates. It is a planning tool, not financial advice.

Two guardrails it handles honestly:

- If your budget cannot cover the minimum payments, it says so and tells you the minimum you need.
- If a minimum is below the monthly interest (the debt would never clear), it flags that instead of pretending there is a payoff date.

## Run it locally

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Test

The payoff math has a standalone node oracle (no dependencies):

```sh
node test.js
# -> debt-payoff calc ok (23 asserts)
```

The oracle checks exact hand-computed cases (a 0% debt, a closed-form amortization) plus the two invariants that must always hold: the avalanche never costs more interest or more months than the snowball.

## License

MIT. Built by [The Staley Social](https://thestaleysocial.com).
