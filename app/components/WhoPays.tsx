"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type Payment = {
  id: string;
  name: string;
  amount: number | null;
  date: string; // ISO
};

type Data = { people: string[]; history: Payment[] };

const STORAGE_KEY = "quien-paga-v1";
export const FORCED_KEY = "quien-paga-shhh";
const DEFAULT_PEOPLE = [
  'Tay', 'Tieso', 'Chorla', 'Buba', 'Gongs', 'Pity', 'Bily', 'Zamora'
];
const COLORS = ["#e4572e", "#f3a712", "#29335c", "#4caf8f", "#a8c686", "#669bbc", "#c1666b", "#8e6c8a", "#d4a373", "#3d5a80"];
const TAU = Math.PI * 2;

const colorFor = (i: number) => COLORS[i % COLORS.length];
const mod = (a: number, m: number) => ((a % m) + m) % m;
const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);
const truncate = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1) + "…" : s);

const euro = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const dateFmt = new Intl.DateTimeFormat("es-ES", { dateStyle: "short", timeStyle: "short" });

// Entero aleatorio uniforme en [0, max) usando crypto
function randomInt(max: number): number {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / max) * max;
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % max;
}

function loadData(): Data {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (Array.isArray(data?.people) && Array.isArray(data?.history)) return data;
    }
  } catch {
    /* datos corruptos: empezamos de cero */
  }
  return { people: [...DEFAULT_PEOPLE], history: [] };
}

function drawWheel(canvas: HTMLCanvasElement, people: string[], rotation: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  const cx = w / 2, cy = h / 2, r = Math.min(cx, cy) - 8;
  const n = people.length;
  ctx.clearRect(0, 0, w, h);

  if (n === 0) {
    ctx.fillStyle = "#e3dfd6";
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    ctx.fillStyle = "#6b665e";
    ctx.font = "28px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("Añade personas", cx, cy);
    return;
  }

  const arc = TAU / n;
  const fontSize = Math.max(16, Math.min(30, 220 / n + 8));
  for (let i = 0; i < n; i++) {
    const start = rotation + i * arc;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, start + arc);
    ctx.closePath();
    ctx.fillStyle = colorFor(i);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(start + arc / 2);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
    ctx.fillText(truncate(people[i], 14), r - 20, 0);
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, TAU);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.strokeStyle = "#1f1d1a";
  ctx.lineWidth = 3;
  ctx.stroke();
}

export default function WhoPays() {
  const [data, setData] = useState<Data | null>(null); // null hasta leer localStorage
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState("");
  const [amount, setAmount] = useState("");
  const [newName, setNewName] = useState("");
  const [nameError, setNameError] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rotationRef = useRef(0);

  // Cargar al montar (en cliente) y guardar en cada cambio
  useEffect(() => setData(loadData()), []);
  useEffect(() => {
    if (data) localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  const people = data?.people ?? [];
  const history = data?.history ?? [];

  // Redibujar cuando cambian las personas
  useEffect(() => {
    if (canvasRef.current && data) drawWheel(canvasRef.current, data.people, rotationRef.current);
  }, [data]);

  const stats = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>(people.map((p) => [p, { count: 0, total: 0 }]));
    for (const h of history) {
      if (!map.has(h.name)) map.set(h.name, { count: 0, total: 0 });
      const s = map.get(h.name)!;
      s.count++;
      if (h.amount) s.total += h.amount;
    }
    return [...map.entries()].sort((a, b) => b[1].count - a[1].count || b[1].total - a[1].total);
  }, [people, history]);

  function recordWinner(name: string) {
    const parsed = parseFloat(amount);
    const payment: Payment = {
      id: `${Date.now()}-${randomInt(1e6)}`,
      name,
      amount: Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : null,
      date: new Date().toISOString(),
    };
    setData((d) => (d ? { ...d, history: [payment, ...d.history] } : d));
    setAmount("");
    setResult(`🎉 Paga ${name}`);
  }

  function spin() {
    const canvas = canvasRef.current;
    const n = people.length;
    if (spinning || n === 0 || !canvas) return;
    if (n === 1) return recordWinner(people[0]);

    const snapshot = [...people];
    setSpinning(true);
    setResult("");

    // Si hay un nombre fijado en /shhh y está en la ruleta, sale ese
    const forced = (localStorage.getItem(FORCED_KEY) ?? "").trim().toLowerCase();
    const forcedIndex = forced ? snapshot.findIndex((p) => p.toLowerCase() === forced) : -1;
    const winner = forcedIndex >= 0 ? forcedIndex : randomInt(n);
    const arc = TAU / n;
    // El puntero está arriba (-π/2): colocamos el centro del sector ganador
    // (con algo de variación) bajo él, tras varias vueltas completas.
    const jitter = (Math.random() - 0.5) * arc * 0.7;
    const targetMod = mod(-Math.PI / 2 - (winner + 0.5) * arc + jitter, TAU);
    const startRot = rotationRef.current;
    const delta = (5 + randomInt(3)) * TAU + mod(targetMod - mod(startRot, TAU), TAU);
    const duration = 4500 + randomInt(1000);
    const t0 = performance.now();

    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / duration);
      rotationRef.current = startRot + delta * easeOutQuart(t);
      drawWheel(canvas, snapshot, rotationRef.current);
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        rotationRef.current = mod(rotationRef.current, TAU);
        setSpinning(false);
        recordWinner(snapshot[winner]);
      }
    };
    requestAnimationFrame(frame);
  }

  function addPerson(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name || spinning) return;
    if (people.some((p) => p.toLowerCase() === name.toLowerCase())) {
      setNameError("Ese nombre ya está en la ruleta");
      return;
    }
    setData((d) => (d ? { ...d, people: [...d.people, name] } : d));
    setNewName("");
  }

  function removePerson(index: number) {
    setData((d) => (d ? { ...d, people: d.people.filter((_, i) => i !== index) } : d));
  }

  function removePayment(id: string) {
    setData((d) => (d ? { ...d, history: d.history.filter((h) => h.id !== id) } : d));
  }

  function clearHistory() {
    if (history.length === 0) return;
    if (confirm("¿Borrar todo el historial de pagos?")) {
      setData((d) => (d ? { ...d, history: [] } : d));
    }
  }

  return (
    <main>
      <section className="wheel-section">
        <div className="wheel-wrap">
          <div className="pointer" aria-hidden="true" />
          <canvas ref={canvasRef} width={600} height={600} aria-label="Ruleta" />
        </div>
        <div className="amount-row">
          <label htmlFor="amount">Importe (opcional)</label>
          <input
            id="amount"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            placeholder="0,00 €"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <button className="spin-btn" onClick={spin} disabled={!data || spinning || people.length === 0}>
          Elegir quién paga
        </button>
        <p className="result" aria-live="polite">{result}</p>
      </section>

      <section className="panel">
        <h2>Personas</h2>
        <form className="add-form" onSubmit={addPerson}>
          <input
            type="text"
            placeholder="Nombre"
            maxLength={20}
            required
            value={newName}
            onChange={(e) => { setNewName(e.target.value); setNameError(""); }}
          />
          <button type="submit" disabled={spinning}>Añadir</button>
        </form>
        {nameError && <p className="form-error">{nameError}</p>}
        <ul className="people">
          {people.map((name, i) => (
            <li key={name}>
              <span className="dot" style={{ background: colorFor(i) }} />
              <span>{name}</span>
              <button type="button" title={`Eliminar a ${name}`} disabled={spinning} onClick={() => removePerson(i)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2><Link href="/shhh" className="stealth-link">Resumen</Link></h2>
        <table className="stats">
          <thead>
            <tr><th>Persona</th><th>Veces</th><th>Total</th></tr>
          </thead>
          <tbody>
            {stats.map(([name, s]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{s.count}</td>
                <td>{euro.format(s.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="history-head">
          <h2>Historial</h2>
          <button type="button" className="link-btn" onClick={clearHistory}>Borrar historial</button>
        </div>
        <ul className="history">
          {history.length === 0 ? (
            <li className="empty">Todavía no ha pagado nadie</li>
          ) : (
            history.map((h) => (
              <li key={h.id}>
                <span>
                  <strong>{h.name}</strong> <span className="date">{dateFmt.format(new Date(h.date))}</span>
                </span>
                <span>
                  {h.amount ? euro.format(h.amount) : "—"}
                  <button type="button" className="del" title="Eliminar esta entrada" onClick={() => removePayment(h.id)}>
                    ×
                  </button>
                </span>
              </li>
            ))
          )}
        </ul>
      </section>
    </main>
  );
}
