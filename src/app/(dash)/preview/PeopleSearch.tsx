"use client";

import { useMemo, useState } from "react";

type Person = { key: string; name: string; email: string; roles: string[] };

export function PeopleSearch({ people }: { people: Person[] }) {
  const [q, setQ] = useState("");
  const matches = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = needle ? people.filter((p) => p.name.toLowerCase().includes(needle) || p.email.includes(needle)) : people;
    return list.slice(0, 50);
  }, [q, people]);

  return (
    <section>
      <div className="filterbar">
        <input
          className="search"
          type="search"
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or email"
          aria-label="Search people"
          style={{ flex: "1 1 320px", maxWidth: 480 }}
        />
        <span className="count">{q.trim() ? `${matches.length}${matches.length === 50 ? "+" : ""} found` : `${people.length} people`}</span>
      </div>
      {matches.length ? (
        <div className="table-wrap">
          <table className="data">
            <tbody>
              {matches.map((p) => (
                <tr key={p.key}>
                  <td>
                    <a className="name" href={`/preview?person=${p.key}`}>{p.name}</a>
                    <span className="sub">{p.email}</span>
                  </td>
                  <td>{p.roles.join(", ")}</td>
                  <td className="r"><a href={`/preview?person=${p.key}`}>Preview</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">Nobody matches that.</p>
      )}
    </section>
  );
}
