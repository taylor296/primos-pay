"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FORCED_KEY } from "../components/WhoPays";

export default function Shhh() {
  const [name, setName] = useState("");

  useEffect(() => setName(localStorage.getItem(FORCED_KEY) ?? ""), []);

  function update(value: string) {
    setName(value);
    if (value.trim()) localStorage.setItem(FORCED_KEY, value);
    else localStorage.removeItem(FORCED_KEY);
  }

  return (
    <main className="shhh">
      <h1>SHHH</h1>
      <input
        type="text"
        placeholder="Nombre"
        maxLength={20}
        value={name}
        onChange={(e) => update(e.target.value)}
      />
      <p className="hint">Déjalo vacío para que la ruleta vuelva a ser aleatoria.</p>
      <Link href="/">Volver</Link>
    </main>
  );
}
