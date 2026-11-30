
const $ = id => document.getElementById(id);

const saved = JSON.parse(localStorage.getItem("lsTradingState") || "null");

let state = saved || {
  startingBalance: 10000,
  balance: 10000,
  trades: []
};

let selectedMarket = "XAUUSD";

function money(value) {
  return "R" + Number(value).toLocaleString("en-ZA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function save() {
  localStorage.setItem("lsTradingState", JSON.stringify(state));
  render();
}

function closedTrades() {
  return state.trades.filter(t => t.result !== null);
}

function render() {
  const closed = closedTrades();
  const wins = closed.filter(t => t.result > 0).length;

  $("balance").textContent = money(state.balance);
  $("profit").textContent = money(state.balance - state.startingBalance);
  $("trades").textContent = closed.length;
  $("winRate").textContent = closed.length
    ? Math.round(wins / closed.length * 100) + "%"
    : "0%";

  $("startingBalance").value = state.startingBalance;

  $("history").innerHTML = "";

  if (!state.trades.length) {
    $("history").innerHTML = '<p class="muted">No trades recorded yet.</p>';
    return;
  }

  [...state.trades].reverse().forEach(trade => {
    const item = document.createElement("div");
    item.className = "history-item";

    const title = document.createElement("strong");
    title.textContent = `${trade.market} • ${trade.direction}`;

    const details = document.createElement("p");
    details.className = "muted";
    details.textContent =
      `Entry: ${trade.entry} | SL: ${trade.stop} | TP: ${trade.target} | Risk: ${money(trade.riskCash)}`;

    item.append(title, details);

    if (trade.result === null) {
      const closeButton = document.createElement("button");
      closeButton.className = "secondary";
      closeButton.textContent = "Close practice trade";

      closeButton.addEventListener("click", () => {
        const answer = prompt("Enter result in R multiples. Example: 3 for +3R, -1 for -1R:");
        if (answer === null || answer.trim() === "") return;

        const r = Number(answer);
        if (!Number.isFinite(r) || r < -100 || r > 100) {
          alert("Enter a valid result between -100R and +100R.");
          return;
        }

        trade.result = r;
        trade.pnl = trade.riskCash * r;
        state.balance += trade.pnl;
        save();
      });

      item.append(closeButton);
    } else {
      const result = document.createElement("p");
      result.textContent = `Closed result: ${trade.result}R (${money(trade.pnl)})`;
      result.style.color = trade.pnl >= 0 ? "#26c281" : "#f06470";
      item.append(result);
    }

    $("history").append(item);
  });
}

function calculate() {
  const entry = Number($("entry").value);
  const stop = Number($("stop").value);
  const target = Number($("target").value);
  const risk = Number($("risk").value);

  if (!(entry > 0 && stop > 0 && target > 0)) {
    $("cashRisk").textContent = money(state.balance * risk / 100);
    $("rr").textContent = "—";
    return;
  }

  const distance = Math.abs(entry - stop);
  const reward = Math.abs(target - entry);

  $("cashRisk").textContent = money(state.balance * risk / 100);
  $("rr").textContent = distance > 0
    ? (reward / distance).toFixed(2) + "R"
    : "Invalid";
}

function placeTrade(direction) {
  const entry = Number($("entry").value);
  const stop = Number($("stop").value);
  const target = Number($("target").value);
  const riskPercent = Number($("risk").value);

  if (![entry, stop, target].every(Number.isFinite) ||
      entry <= 0 || stop <= 0 || target <= 0) {
    $("message").textContent = "Please enter valid entry, stop loss and take profit prices.";
    return;
  }

  if (direction === "BUY" && !(stop < entry && target > entry)) {
    $("message").textContent = "For BUY: stop loss must be below entry and target above entry.";
    return;
  }

  if (direction === "SELL" && !(stop > entry && target < entry)) {
    $("message").textContent = "For SELL: stop loss must be above entry and target below entry.";
    return;
  }

  const riskCash = state.balance * riskPercent / 100;
  const rewardDistance = Math.abs(target - entry);
  const stopDistance = Math.abs(entry - stop);

  if (stopDistance <= 0) {
    $("message").textContent = "Stop loss distance must be greater than zero.";
    return;
  }

  state.trades.push({
    market: selectedMarket,
    direction,
    entry,
    stop,
    target,
    riskCash,
    rr: rewardDistance / stopDistance,
    result: null,
    pnl: 0,
    date: new Date().toISOString()
  });

  $("message").textContent = "Practice trade recorded. No real order was placed.";
  save();
}

document.querySelectorAll(".market").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".market").forEach(b => b.classList.remove("active"));
    button.classList.add("active");
    selectedMarket = button.dataset.market;
    $("selectedMarket").textContent = "Selected market: " + selectedMarket;
  });
});

document.querySelectorAll(".setup-check").forEach(check => {
  check.addEventListener("change", () => {
    const count = document.querySelectorAll(".setup-check:checked").length;
    $("checkCount").textContent = `${count} of 5 conditions confirmed`;
  });
});

["entry", "stop", "target", "risk"].forEach(id => {
  $(id).addEventListener("input", calculate);
});

$("buyButton").addEventListener("click", () => placeTrade("BUY"));
$("sellButton").addEventListener("click", () => placeTrade("SELL"));

$("resetButton").addEventListener("click", () => {
  if (!confirm("Reset the demo balance and erase all practice trades?")) return;

  const amount = Number($("startingBalance").value);
  if (!Number.isFinite(amount) || amount <= 0) {
    alert("Enter a valid starting balance.");
    return;
  }

  state = { startingBalance: amount, balance: amount, trades: [] };
  save();
});

$("exportButton").addEventListener("click", () => {
  const rows = [
    ["Market", "Direction", "Entry", "Stop", "Target", "Risk Cash", "Result R", "Profit Loss"],
    ...state.trades.map(t => [
      t.market, t.direction, t.entry, t.stop, t.target,
      t.riskCash, t.result ?? "Open", t.pnl
    ])
  ];

  const csv = rows.map(row =>
    row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")
  ).join("\n");

  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ls-trading-history.csv";
  link.click();
  URL.revokeObjectURL(url);
});

calculate();
render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
