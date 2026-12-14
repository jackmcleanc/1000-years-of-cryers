import { Fragment } from "react";
import { Kicker, Loading, PersonName, useLoad } from "../ui";
import { cap, span } from "../lib";

type Card = {
  gen: number;
  i: number;
  n: string;
  s: string;
  r: string;
  via: string;
  lv: number;
  b?: number;
  d?: number;
  bp?: string;
  dp?: string;
  c?: string;
};

function sentence(card: Card): string {
  if (card.gen === 0) {
    return "The line starts with Scott Cryer. Every generation after this is one step further back.";
  }
  if (card.lv) {
    return `${cap(card.r || "A parent")} of Scott.`;
  }
  const born = card.b != null
    ? `Born ${card.b < 0 ? `${-card.b} BC` : card.b}${card.bp ? ` in ${card.bp}` : ""}.`
    : "No birth year is recorded.";
  const died = card.d != null ? ` Died ${card.d < 0 ? `${-card.d} BC` : card.d}${card.dp ? ` in ${card.dp}` : ""}.` : "";
  return `${cap(card.r)}. ${born}${died}`;
}


type Tone = "early" | "roman" | "probable" | "uncertain" | "myth";

function Pill({ tone, children }: { tone: Tone; children: string }) {
  return <span className={"rel-pill rel-" + tone}>{children}</span>;
}

function reliability(card: Card): { tone: Tone; label: string } | null {
  if (card.gen === 0 || card.lv) return null;
  const y = card.b ?? card.d;
  if (y == null || y >= 600) return null;
  if (y >= 400) return { tone: "early", label: "Early medieval / uncertain" };
  return { tone: "roman", label: "Uncertain Roman bridge" };
}

function ReliabilityDivider() {
  return (
    <div className="rel-divider" role="note">
      <span className="rel-divider-year">c. AD 600</span>
      <div>
        <strong>Reliability thins out here.</strong> Documented European genealogy thins out around AD 600, and no European
        family tree has a proven unbroken paper trail back to Roman antiquity. Everything below this line is in the GEDCOM,
        but the further back it goes, the more it rests on later tradition and reconstruction.
      </div>
    </div>
  );
}

type Step = { name: string; dates: string; badge: string; tone: Tone; text: string };

const CONTINUATION: Step[] = [
  {
    name: "Lucius Calpurnius Piso",
    dates: "Suffect consul AD 97",
    badge: "Probable · Reconstructed Roman prosopography",
    tone: "probable",
    text: "Historians consider him the probable father of Gaius Calpurnius Piso, consul in AD 111. The mother is not recorded.",
  },
  {
    name: "1st-century AD Calpurnii Pisones",
    dates: "Era of Nero and Galba, c. AD 20–69",
    badge: "Uncertain father–son link",
    tone: "uncertain",
    text: "The aristocratic clan is well documented, including the Gaius Calpurnius Piso who led the Pisonian conspiracy against Nero in AD 65. But the exact parent-to-child links across the 1st century AD are reconstructed rather than certain.",
  },
  {
    name: "Gaius Calpurnius Piso",
    dates: "Consul 180 BC, died 180 BC",
    badge: "Historical family · Exact link uncertain",
    tone: "uncertain",
    text: "The first consul of the Calpurnii Pisones, and a triumphator in Hispania Ulterior in 184 BC. Livy reports rumours that his wife Quarta Hostilia poisoned him.",
  },
  {
    name: "Gaius Calpurnius Piso",
    dates: "Urban praetor 211 BC, died c. 209 BC",
    badge: "Historical family · Probable father of 180 BC consul",
    tone: "probable",
    text: "Documented in Livy and the Fasti Capitolini. Probably the father of the consul of 180 BC.",
  },
  {
    name: "Calpus, son of Numa Pompilius",
    dates: "Numa Pompilius, 2nd King of Rome, reigned c. 715–673 BC",
    badge: "Mythical Roman clan origin",
    tone: "myth",
    text: "Plutarch records that the Calpurnii claimed descent from Calpus, a mythical son of Numa Pompilius. This is a Roman aristocratic origin myth, not documented genealogy.",
  },
];

function Continuation({ endName }: { endName: string }) {
  return (
    <section className="legend-continue hist-continue" aria-label="Beyond the GEDCOM: historical and legendary continuation">
      <Kicker>Beyond the GEDCOM</Kicker>
      <h2>Beyond the GEDCOM: Historical &amp; Legendary Continuation</h2>
      <p>
        The GEDCOM line ends with {endName}. The steps below come from public classical and historical sources, not from the
        family file, and they are not counted in the site's totals. Each one carries a badge showing how reliable the link is.
      </p>
      <div className="rel-legend" aria-label="Reliability key">
        <Pill tone="probable">Probable</Pill>
        <Pill tone="uncertain">Uncertain</Pill>
        <Pill tone="myth">Mythical</Pill>
      </div>
      <div className="stack" style={{ marginTop: 12 }}>
        {CONTINUATION.map((step, idx) => (
          <article key={step.name + idx} className="story cont-step">
            <div className="gen-no cont-no">+{idx + 1}</div>
            <div>
              <Kicker>Historical continuation</Kicker>
              <h2>{step.name}</h2>
              <p className="meta">{step.dates}</p>
              <p><Pill tone={step.tone}>{step.badge}</Pill></p>
              <p>{step.text}</p>
            </div>
          </article>
        ))}
      </div>
      <ul className="sources">
        <li><a href="https://en.wikipedia.org/wiki/Calpurnia_(gens)" target="_blank" rel="noreferrer">Calpurnia gens</a>, including the Calpurnii Pisones and the claimed descent from Calpus</li>
        <li><a href="https://en.wikipedia.org/wiki/Gaius_Calpurnius_Piso_(consul_111)" target="_blank" rel="noreferrer">Gaius Calpurnius Piso, consul AD 111</a></li>
        <li><a href="https://en.wikipedia.org/wiki/Pisonian_conspiracy" target="_blank" rel="noreferrer">Pisonian conspiracy, AD 65</a></li>
        <li><a href="https://en.wikipedia.org/wiki/Gaius_Calpurnius_Piso_(consul_180_BC)" target="_blank" rel="noreferrer">Gaius Calpurnius Piso, consul 180 BC</a> (Livy)</li>
        <li><a href="https://en.wikipedia.org/wiki/Numa_Pompilius" target="_blank" rel="noreferrer">Numa Pompilius</a> (Plutarch, Life of Numa)</li>
      </ul>
    </section>
  );
}

export default function Line() {
  const { data, error } = useLoad<{ criterion: string; year: number | null; generations: number; people: Card[] }>("/data/line.json");
  const people = data?.people || [];
  const firstThin = people.findIndex((c) => {
    const y = c.b ?? c.d;
    return c.gen > 0 && y != null && y < 600;
  });
  const end = people.length ? people[people.length - 1] : null;
  return (
    <main className="page">
      <Kicker>Story</Kicker>
      <h1>Longest line</h1>
      <p className="deck">{data?.criterion || "The oldest direct line back from Scott."}</p>
      {data && (
        <p className="note">
          {data.generations} generations
          {data.year != null ? `, back to ${data.year < 0 ? `${-data.year} BC` : data.year}` : ""}.
        </p>
      )}
      {error && <p className="empty">{error}</p>}
      {!data && !error && <Loading />}
      <div className="stack" style={{ marginTop: 12 }}>
        {people.map((card, idx) => {
          const rel = reliability(card);
          const isEnd = idx === people.length - 1;
          return (
            <Fragment key={card.i + "-" + card.gen}>
              {idx === firstThin && <ReliabilityDivider />}
              <article className={card.lv && card.gen ? "story living" : "story"}>
                <div className="gen-no">{card.gen}</div>
                <div>
                  <Kicker>{card.gen === 0 ? "Scott" : cap(card.r)}</Kicker>
                  <h2><PersonName id={card.i} name={card.n} /></h2>
                  {!card.lv && <p className="meta">{span(card.b, card.d)}{card.c ? ` · ${card.c}` : ""}</p>}
                  {rel && <p className="rel-row"><Pill tone={rel.tone}>{rel.label}</Pill></p>}
                  <p>{sentence(card)}</p>
                  {isEnd && rel?.tone === "roman" && (
                    <p className="note rel-end-note">
                      The GEDCOM dates for Gaius Calpurnius Piso (AD 100–180) look like a shifted version of the real
                      Gaius Calpurnius Piso, consul in AD 111, who was born around AD 75–80.
                    </p>
                  )}
                </div>
              </article>
            </Fragment>
          );
        })}
      </div>
      {end && <Continuation endName={end.n.replace("Calpernius", "Calpurnius")} />}
    </main>
  );
}
