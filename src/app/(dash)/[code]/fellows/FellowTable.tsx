"use client";

import { useMemo, useState } from "react";
import { FilterMenu } from "@/components/Filters";

export type Row = {
  id: string;
  name: string;
  email: string;
  cohort: string;
  status: string;
  active: boolean;
  attendance: string[];
  present: number;
  feedback: number;
};

const kind = (a: string) =>
  /present|Left early|different cohort/.test(a) ? "present" : /Absent/.test(a) ? "absent" : a ? "other" : "";

export function FellowTable({ rows, cohorts }: { rows: Row[]; cohorts: string[] }) {
  const [q, setQ] = useState("");
  const [cohort, setCohort] = useState<string | null>(null);
  const [show, setShow] = useState<"active" | "all" | "out">("active");

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (show === "all" || (show === "active") === r.active) &&
        (!cohort || r.cohort === cohort) &&
        (!needle || r.name.toLowerCase().includes(needle) || r.email.toLowerCase().includes(needle)),
    );
  }, [rows, q, cohort, show]);

  const outCount = rows.filter((r) => !r.active).length;

  return (
    <>
      <div className="filterbar">
        <input className="search" type="search" placeholder="Search fellows" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search fellows" />
        <FilterMenu
          label="Cohort"
          value={cohort ?? ""}
          onSelect={(k) => setCohort(k || null)}
          choices={[{ key: "", label: "All" }, ...cohorts.map((c) => ({ key: c, label: c }))]}
        />
        <FilterMenu
          label="Show"
          value={show}
          onSelect={(k) => setShow(k as typeof show)}
          choices={[
            { key: "active", label: "Taking part" },
            ...(outCount ? [{ key: "out", label: `Left (${outCount})` }] : []),
            { key: "all", label: "Everyone" },
          ]}
        />
        <span className="count">{shown.length} fellows</span>
      </div>

      {shown.length ? (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Fellow</th>
                <th>Cohort</th>
                <th>Weeks 1 to 6</th>
                <th className="r">Came</th>
                <th className="r">Feedback</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span className="name">{r.name}</span>
                    <span className="sub">{r.email}</span>
                  </td>
                  <td>
                    {r.cohort}
                    {r.status && <span className="sub"><span className="pill out">{r.status}</span></span>}
                  </td>
                  <td>
                    <span className="att">
                      {r.attendance.map((a, i) => (
                        <i key={i} className={kind(a)} title={`Week ${i + 1}: ${a || "Not marked"}`} />
                      ))}
                    </span>
                  </td>
                  <td className="r">{r.present}/6</td>
                  <td className="r">{r.feedback}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">No fellows match.</p>
      )}
      <p className="muted" style={{ fontSize: 13.5, marginTop: 12, display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
        <span className="att"><i className="present" /></span> present
        <span className="att"><i className="absent" /></span> absent
        <span className="att"><i /></span> not marked
      </p>
    </>
  );
}
