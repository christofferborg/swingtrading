"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState, useEffect } from "react";
import { saveTrade, getTrades, sellTrade } from "./actions";

// Hjälpfunktion för att hantera komma och punkt
const parseNumber = (val: string | number): number => {
  if (typeof val === "number") return val;
  const normalized = val.replace(",", ".").replace(/\s/g, "");
  return normalized === "" ? 0 : Number(normalized);
};

export default function Home() {
  const [trades, setTrades] = useState<any[]>([]);
  const [ticker, setTicker] = useState("");
  const [entry, setEntry] = useState<string>("");
  const [currency, setCurrency] = useState("SEK");
  const [buyCommission, setBuyCommission] = useState<string>("0");
  const [shares, setShares] = useState<string>("");

  const startCapital = 20648;
  const usdRate = 9.26; // Fast kurs enligt önskemål

  useEffect(() => {
    refreshTrades();
  }, []);

  async function refreshTrades() {
    const data = await getTrades();
    setTrades(data);
  }

  // --- MATEMATIK FÖR STATISTIK ---
  const calculateTradePL = (t: any) => {
    if (t.ticker === "DIVIDEND") return Number(t.entryPrice);
    if (t.ticker === "TAX/FEES") return -Number(t.entryPrice);

    const e = Number(t.entryPrice);
    const ex = Number(t.exitPrice) || 0;
    const q = Number(t.quantity);
    const bc = Number(t.buyCommission) || 0;
    const scSek = Number(t.sellCommission) || 0;

    const tradeProfitOriginal = ex * q - (e * q + bc);
    return t.currency === "USD"
      ? tradeProfitOriginal * usdRate - scSek
      : tradeProfitOriginal - scSek;
  };

  const completed = trades.filter(
    (t) =>
      t.status === "CLOSED" ||
      t.ticker === "DIVIDEND" ||
      t.ticker === "TAX/FEES",
  );

  const totalProfitSek = completed.reduce(
    (acc, t) => acc + calculateTradePL(t),
    0,
  );
  const liveCapital = startCapital + totalProfitSek;
  const totalProfitPercent = (liveCapital / startCapital - 1) * 100;

  const wins = completed.filter(
    (t) => t.status === "CLOSED" && calculateTradePL(t) > 0,
  ).length;

  const winRate =
    trades.filter((t) => t.status === "CLOSED").length > 0
      ? (wins / trades.filter((t) => t.status === "CLOSED").length) * 100
      : 0;

  // --- AUTO-BERÄKNING AV ANTAL (1% RISK) ---
  useEffect(() => {
    const entryNum = parseNumber(entry);
    const buyCommNum = parseNumber(buyCommission);
    const currentRate = currency === "USD" ? usdRate : 1;
    const riskAmountInCurrency = (liveCapital * 0.01) / currentRate;
    const stopLoss = entryNum * 0.96;
    const riskPerShare = entryNum - stopLoss;

    if (entryNum > 0 && riskPerShare > 0) {
      const suggested = Math.floor(
        (riskAmountInCurrency - buyCommNum) / riskPerShare,
      );
      const finalAuto = Math.max(
        0,
        Math.min(
          suggested,
          Math.floor((liveCapital / currentRate - buyCommNum) / entryNum),
        ),
      );
      setShares(finalAuto.toString());
    } else {
      setShares("");
    }
  }, [entry, buyCommission, liveCapital, currency]);

  const entryNum = parseNumber(entry);
  const totalCostIncludingCommission =
    Number(shares) * entryNum + parseNumber(buyCommission);

  // --- SPECIAL HANDLERS ---
  const handleAdjustment = async (type: "DIVIDEND" | "TAX/FEES") => {
    const amount = prompt(
      `Ange belopp i SEK för ${type === "DIVIDEND" ? "utdelning" : "skatt/avgift"}:`,
    );
    if (!amount) return;
    await saveTrade({
      ticker: type,
      currency: "SEK",
      entryPrice: parseNumber(amount),
      stopLoss: 0,
      targetPrice: 0,
      quantity: 1,
      buyCommission: 0,
      status: "CLOSED",
    });
    refreshTrades();
  };

  const handleSave = async () => {
    if (!ticker || entryNum <= 0) return alert("Fyll i ticker och pris!");
    await saveTrade({
      ticker,
      currency,
      entryPrice: entryNum,
      stopLoss: entryNum * 0.96,
      targetPrice: entryNum * 1.08,
      quantity: Number(shares),
      buyCommission: parseNumber(buyCommission),
    });
    setTicker("");
    setEntry("");
    setBuyCommission("0");
    setShares("");
    refreshTrades();
  };

  const handleSell = async (trade: any) => {
    const pIn = prompt(`Säljpris per aktie (${trade.currency})?`);
    if (!pIn) return;
    const cInSek = prompt(`Totalt sälj-courtage (SEK)?`, "0");
    if (cInSek === null) return;
    await sellTrade(trade.id, parseNumber(pIn), parseNumber(cInSek));
    refreshTrades();
  };

  return (
    <main className="container mx-auto p-6 space-y-8">
      <header className="flex justify-between items-center py-2 border-b">
        <h1 className="text-2xl font-black tracking-tighter text-slate-800 italic uppercase">
          Christoffer Swingtrading <span className="text-blue-600">2.0</span>
        </h1>
        <div className="flex items-center gap-6">
          <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-2 py-1 rounded">
            USD/SEK: {usdRate}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => handleAdjustment("DIVIDEND")}
              className="text-[10px] font-bold bg-green-600 text-white px-3 py-1 rounded-md hover:bg-green-700"
            >
              + Utdelning
            </button>
            <button
              onClick={() => handleAdjustment("TAX/FEES")}
              className="text-[10px] font-bold bg-red-600 text-white px-3 py-1 rounded-md hover:bg-red-700"
            >
              - Skatt/Avgift
            </button>
          </div>
        </div>
      </header>

      {/* STATS BAR */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {[
          { label: "Start", val: startCapital, suffix: " kr" },
          {
            label: "Saldo",
            val: liveCapital,
            suffix: " kr",
            color:
              liveCapital >= startCapital ? "text-green-600" : "text-red-600",
          },
          {
            label: "Total Vinst sek",
            val: totalProfitSek,
            suffix: " kr",
            color: totalProfitSek >= 0 ? "text-green-600" : "text-red-600",
            sign: true,
          },
          {
            label: "Total vinst %",
            val: totalProfitPercent,
            suffix: "%",
            color: totalProfitPercent >= 0 ? "text-green-600" : "text-red-600",
            sign: true,
            dec: 2,
          },
          {
            label: "Win Rate",
            val: winRate,
            suffix: "%",
            color: winRate < 50 ? "text-red-600" : "text-green-600",
            dec: 1,
          },
        ].map((s, i) => (
          <Card key={i} className="bg-white border-none shadow-sm">
            <CardContent className="pt-6">
              <p className="text-[10px] uppercase font-bold text-slate-400 mb-1">
                {s.label}
              </p>
              <p
                className={`text-xl font-mono font-bold ${s.color || "text-slate-900"}`}
              >
                {s.sign && s.val > 0 ? "+" : ""}
                {s.val.toLocaleString(undefined, {
                  minimumFractionDigits: s.dec ?? 0,
                  maximumFractionDigits: s.dec ?? 0,
                })}
                {s.suffix}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* KALKYLATOR */}
        <Card className="lg:col-span-1 shadow-lg border-blue-100 self-start">
          <CardHeader>
            <CardTitle className="text-lg font-black uppercase italic tracking-tighter text-blue-600">
              Ny Position
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2 p-1 bg-slate-100 rounded-lg text-[10px] font-bold">
              {["SEK", "USD"].map((c) => (
                <button
                  key={c}
                  onClick={() => setCurrency(c)}
                  className={`flex-1 py-1 rounded transition ${currency === c ? "bg-white shadow text-blue-600" : "text-slate-500"}`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="space-y-1">
              <Label className="text-[9px] uppercase font-bold text-slate-400">
                Aktie
              </Label>
              <Input
                placeholder="Ticker..."
                value={ticker}
                onChange={(e) => setTicker(e.target.value.toUpperCase())}
                className="font-bold"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[9px] uppercase font-bold text-slate-400">
                Pris ({currency})
              </Label>
              <Input
                value={entry}
                onChange={(e) => setEntry(e.target.value)}
                className="font-bold font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[9px] uppercase font-bold text-slate-400">
                Antal
              </Label>
              <Input
                type="number"
                value={shares}
                onChange={(e) => setShares(e.target.value)}
                className="font-mono font-bold border-blue-100"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[9px] uppercase font-bold text-slate-400">
                Köp-Courtage ({currency})
              </Label>
              <Input
                placeholder="0"
                value={buyCommission}
                onChange={(e) => setBuyCommission(e.target.value)}
                className="font-mono"
              />
            </div>

            <div className="p-4 bg-slate-900 text-white rounded-xl text-xs space-y-1">
              <div className="flex justify-between opacity-60">
                <span>Stop Loss (4%):</span>
                <span className="text-red-400">
                  {(entryNum * 0.96).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between opacity-60">
                <span>Target (8%):</span>
                <span className="text-green-400">
                  {(entryNum * 1.08).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-blue-400 border-t border-slate-700 mt-2 pt-2">
                <span>Total utlägg:</span>
                <span>
                  {totalCostIncludingCommission.toLocaleString()} {currency}
                </span>
              </div>
            </div>
            <button
              onClick={handleSave}
              className="w-full bg-blue-600 text-white font-black py-4 rounded-xl hover:bg-blue-700 transition-all uppercase text-sm"
            >
              Öppna Position
            </button>
          </CardContent>
        </Card>

        {/* LISTOR */}
        <div className="lg:col-span-3 space-y-12">
          <section>
            <h2 className="text-sm font-black uppercase tracking-widest mb-3 flex items-center gap-2 text-slate-700">
              Aktiva Innehav
            </h2>
            <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-400 font-bold uppercase">
                  <tr>
                    <th className="p-4">Ticker</th>
                    <th className="p-4">Entry</th>
                    <th className="p-4">Stop</th>
                    <th className="p-4">Target</th>
                    <th className="p-4 text-center">Antal</th>
                    <th className="p-4 text-right">Åtgärd</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {trades
                    .filter(
                      (t) =>
                        t.status === "OPEN" &&
                        t.ticker !== "DIVIDEND" &&
                        t.ticker !== "TAX/FEES",
                    )
                    .map((t) => (
                      <tr key={t.id}>
                        <td className="p-4 font-black text-blue-700">
                          {t.ticker}
                        </td>
                        <td className="p-4 font-mono">
                          {Number(t.entryPrice).toFixed(2)} {t.currency}
                        </td>
                        <td className="p-4 font-mono text-red-500 opacity-60">
                          {Number(t.stopLoss).toFixed(2)}
                        </td>
                        <td className="p-4 font-mono text-green-600 font-bold">
                          {Number(t.targetPrice).toFixed(2)}
                        </td>
                        <td className="p-4 text-center font-mono">
                          {t.quantity}
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => handleSell(t)}
                            className="bg-orange-500 text-white px-3 py-1.5 rounded font-bold uppercase text-[10px]"
                          >
                            Sälj
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-sm font-black uppercase tracking-widest mb-3 text-slate-300">
              Historik ({completed.length})
            </h2>
            <div className="bg-white rounded-xl border shadow-sm overflow-hidden opacity-90">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b text-slate-400 font-bold uppercase">
                  <tr>
                    <th className="p-4 text-center w-12">#</th>
                    <th className="p-4">Ticker</th>
                    <th className="p-4">Entry</th>
                    <th className="p-4">Exit</th>
                    <th className="p-4 text-center">Antal</th>
                    <th className="p-4 text-right">Netto P/L</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {[...completed].reverse().map((t, idx) => {
                    const pl = calculateTradePL(t);
                    const isSpecial =
                      t.ticker === "DIVIDEND" || t.ticker === "TAX/FEES";
                    return (
                      <tr
                        key={t.id}
                        className={isSpecial ? "bg-slate-50 italic" : ""}
                      >
                        <td className="p-4 text-center text-slate-300 font-mono">
                          {completed.length - idx}
                        </td>
                        <td
                          className={`p-4 font-bold ${t.ticker === "DIVIDEND" ? "text-green-700" : t.ticker === "TAX/FEES" ? "text-red-700" : ""}`}
                        >
                          {t.ticker}
                        </td>
                        <td className="p-4 font-mono">
                          {isSpecial ? "-" : Number(t.entryPrice).toFixed(2)}
                        </td>
                        <td
                          className={`p-4 font-mono font-bold ${!isSpecial && (pl >= 0 ? "text-green-600" : "text-red-600")}`}
                        >
                          {isSpecial ? "-" : Number(t.exitPrice).toFixed(2)}
                        </td>
                        <td className="p-4 text-center font-mono">
                          {t.quantity}
                        </td>
                        <td
                          className={`p-4 text-right font-bold font-mono ${pl >= 0 ? "text-green-600" : "text-red-600"}`}
                        >
                          {pl > 0 ? "+" : ""}
                          {pl.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                          })}{" "}
                          kr
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
