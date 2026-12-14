import { useMemo, useState } from "react";
import { A, Kicker, Loading, PersonName, useLoad } from "../ui";
import { span, yearLabel } from "../lib";

type Ev = { k: string; p: string; y: number | null };
type FP = { i: number; n: string; r: string; b: number | null; d: number | null; sn: string; ev: Ev[] };
type Group = { count: number; from: number | null; to: number | null; surnames: [string, number][]; places: [string, number][]; people: FP[] };
type SpotPerson = { i: number; n: string; r: string; e: string };
type Spot = { name: string; kind: string; group: string; people: SpotPerson[]; note?: string };
type Data = { title: string; exactLabel: string; nearbyLabel: string; groups: { exact: Group; nearby: Group }; spots: Spot[] };

function relText(r: string): string {
  if (!r) return "";
  if (r === "self") return "Scott himself";
  return r + " of Scott";
}

function GroupPanel({ g, tone, label }: { g: Group; tone: string; label: string }) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const [shown, setShown] = useState(50);
  const kinds = useMemo(() => Array.from(new Set(g.people.flatMap((p) => p.ev.map((e) => e.k)))).sort(), [g]);
  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    return g.people.filter((p) => {
      if (kind !== "all" && !p.ev.some((e) => e.k === kind)) return false;
      if (!query) return true;
      return (p.n + " " + p.r + " " + p.sn + " " + p.ev.map((e) => e.k + " " + e.p).join(" ")).toLowerCase().includes(query);
    });
  }, [g, q, kind]);
  return (
    <section className={"card fp-group fp-" + tone}>
      <Kicker>{label}</Kicker>
      <div className="fp-stats">
        <div><b>{g.count.toLocaleString("en-GB")}</b><span>people</span></div>
        <div><b>{g.from != null ? yearLabel(g.from) + "–" + yearLabel(g.to!) : "—"}</b><span>date span of matching events</span></div>
        <div><b>{g.places.length}</b><span>different place strings</span></div>
      </div>
      {g.surnames.length > 0 && (
        <p><strong>Top surnames:</strong> {g.surnames.map(([n, v]) => n + " (" + v + ")").join(", ")}</p>
      )}
      {g.places.length > 0 && (
        <p className="meta"><strong>Place strings:</strong> {g.places.map(([n, v]) => n + " (" + v + ")").join(" · ")}</p>
      )}
      {g.count === 0 && <p className="note">No matches in any place field.</p>}
      {g.count > 0 && (
        <>
          <div className="fp-controls">
            <input value={q} onChange={(e) => { setQ(e.target.value); setShown(50); }} placeholder="Filter by name, surname, relationship or place" aria-label="Filter people" />
            <select value={kind} onChange={(e) => { setKind(e.target.value); setShown(50); }} aria-label="Event type">
              <option value="all">All events</option>
              {kinds.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </div>
          <p className="meta">{rows.length.toLocaleString("en-GB")} shown</p>
          <ul className="fp-list">
            {rows.slice(0, shown).map((p) => (
              <li key={p.i}>
                <PersonName id={p.i} name={p.n} />{" "}
                <span className="meta">{span(p.b, p.d)}{p.r ? " · " + relText(p.r) : ""}</span>
                <div className="fp-events">
                  {p.ev.map((e, idx) => (
                    <span key={idx} className="fp-ev"><b>{e.k}{e.y != null ? " " + yearLabel(e.y) : ""}</b> {e.p}</span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          {shown < rows.length && <button type="button" className="btn secondary" onClick={() => setShown(shown + 50)}>Show more ({(rows.length - shown).toLocaleString("en-GB")} left)</button>}
        </>
      )}
    </section>
  );
}

const SPOT_KIND: Record<string, string> = { grave: "Grave / burial", church: "Church", site: "Site", title: "Title" };

export default function FamilyPlaces() {
  const { data, error } = useLoad<Data>("/data/places-family.json");
  const [tab, setTab] = useState<"exact" | "nearby">(() => (window.location.hash === "#nearby" ? "nearby" : "exact"));
  const pick = (t: "exact" | "nearby") => { setTab(t); window.history.replaceState({}, "", "/places#" + t); };
  return (
    <main className="page">
      <Kicker>Places that matter</Kicker>
      <h1>Family Places</h1>
      <p className="deck">Relatives connected to Southend-on-Sea, Rayleigh and nearby South Essex. Every place in the records was searched: births, christenings, marriages, deaths, burials and any other event with a place.</p>
      {error && <p className="empty">{error}</p>}
      {!data && !error && <Loading />}
      {data && (
        <>
          <section className="card fp-card">
            <Kicker>South Essex</Kicker>
            <h2>{data.title}</h2>
            <div className="fp-stats">
              <div><b>{data.groups.exact.count}</b><span>exact: Southend &amp; Rayleigh area</span></div>
              <div><b>{data.groups.nearby.count}</b><span>nearby: within about 10–15 miles</span></div>
            </div>
            <p className="note">
              Exact covers Southend-on-Sea, Rayleigh (also spelled Raleigh in Essex), Prittlewell, Leigh-on-Sea, Westcliff-on-Sea,
              Thorpe Bay, Shoeburyness, Southchurch and Eastwood (Essex). Nearby covers Rochford, Hockley, Benfleet, Hadleigh (Essex),
              Canvey Island, Wickford, Hawkwell, Ashingdon, the Wakerings, Barling, Paglesham, Sutton (Essex), Stambridge, Thundersley,
              Bowers Gifford, Pitsea, Basildon, Laindon, Corringham, Stanford-le-Hope, Hullbridge and Rawreth. Places with the same
              name elsewhere are left out, such as Raleigh in Devon, Hadleigh in Suffolk, Eastwood in Scotland or Nottinghamshire,
              and Stoke Rochford in Lincolnshire. Only places within about 10–15 miles are included.
            </p>
            {data.spots && data.spots.length > 0 && (
              <div className="fp-spots">
                <Kicker>Notable spots &amp; graves</Kicker>
                <p className="note">Specific local churches, graves and titles that the matched relatives are actually tied to in their own records.</p>
                <ul className="fp-spot-list">
                  {data.spots.map((s) => (
                    <li key={s.name}>
                      <span className={"fp-spot-kind fp-spot-" + s.kind}>{SPOT_KIND[s.kind] || s.kind}</span>
                      <strong>{s.name}</strong>
                      <ul>
                        {s.people.map((p, idx) => (
                          <li key={p.i + "-" + idx}>
                            <A to={"/person/" + p.i}>{p.n}</A>
                            {p.r && <span className="meta"> · {relText(p.r)}</span>}
                            <div className="meta">{p.e}</div>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <div className="fp-tabs" role="tablist" aria-label="Match type">
            <button type="button" role="tab" aria-selected={tab === "exact"} className={tab === "exact" ? "chip on" : "chip"} onClick={() => pick("exact")}>
              Exact ({data.groups.exact.count})
            </button>
            <button type="button" role="tab" aria-selected={tab === "nearby"} className={tab === "nearby" ? "chip on" : "chip"} onClick={() => pick("nearby")}>
              Nearby, within ~10–15 miles ({data.groups.nearby.count})
            </button>
          </div>
          {tab === "exact"
            ? <GroupPanel g={data.groups.exact} tone="exact" label={data.exactLabel} />
            : <GroupPanel g={data.groups.nearby} tone="nearby" label={data.nearbyLabel} />}
        </>
      )}
    </main>
  );
}
