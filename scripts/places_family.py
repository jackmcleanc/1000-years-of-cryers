#!/usr/bin/env python3
"""Family Places for 1000 Years of Cryers: Southend-on-Sea, Rayleigh and nearby South Essex.

Scans every PLAC under every event of individuals and families (birth, christening,
baptism, marriage, residence, census, death, burial, cremation, probate, will,
events, occupation, ...). Marriage/family places are credited to both spouses.
Matches are split into Exact (Southend & Rayleigh area) and Nearby (within about
10-15 miles). There is deliberately no wider county group.
"""
import json, re, sys, unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build_data as B  # reuse the GEDCOM date parser only (no rebuild)

import os
GED = Path(os.environ.get("CRYER_GED", ROOT / "source" / "cryer.ged"))
OUT = ROOT / "public" / "data"

def norm(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    s = s.replace("'", " ").replace("\u2019", " ")
    s = re.sub(r"[.;]", " ", s)
    return re.sub(r"\s+", " ", s).strip()

def parts(n):
    return [x.strip() for x in re.split(r"[,/()]", n) if x.strip()]

def has(n, *words):
    return any(re.search(r"(^|[^a-z])" + re.escape(w) + r"([^a-z]|$)", n) for w in words)

def essex(n):
    return has(n, "essex") and not has(n, "massachusetts")

# ---------- read GEDCOM ----------
gid_index = {}
events = []  # (pid, tag, place, year)
fams_members = {}
rec_kind = None; rec_id = None
cur_events = []; cur_ev = None
fam_events = {}
nidx = -1
names = {}

def close_record():
    target = None
    if rec_kind == "INDI":
        target = gid_index[rec_id]
    for tag, date, places in cur_events:
        y = None
        if date:
            dt = B.parse_date(date)
            y = dt["y"] if dt else None
        for pl in places:
            if rec_kind == "INDI":
                events.append((target, tag, pl, y))
            elif rec_kind == "FAM":
                fam_events.setdefault(rec_id, []).append((tag, pl, y))

for raw in GED.open(encoding="utf-8-sig", errors="replace"):
    line = raw.rstrip("\r\n")
    if not line:
        continue
    sp = line.split(" ", 2)
    lv = int(sp[0]); rest = sp[1] if len(sp) > 1 else ""; val = sp[2] if len(sp) > 2 else ""
    if lv == 0:
        if rec_kind:
            close_record()
        cur_events = []; cur_ev = None
        if rest.startswith("@") and val == "INDI":
            rec_kind = "INDI"; rec_id = rest; nidx += 1; gid_index[rest] = nidx
        elif rest.startswith("@") and val == "FAM":
            rec_kind = "FAM"; rec_id = rest; fams_members[rest] = []
        else:
            rec_kind = None
        continue
    if rec_kind is None:
        continue
    if lv == 1:
        cur_ev = [rest, None, []]
        cur_events.append(cur_ev)
        if rec_kind == "INDI" and rest == "NAME":
            names[gid_index[rec_id]] = val
        if rec_kind == "FAM" and rest in ("HUSB", "WIFE"):
            fams_members[rec_id].append(val)
        continue
    if cur_ev is None:
        continue
    if rest == "PLAC" and val.strip():
        cur_ev[2].append(val.strip())
    elif lv == 2 and rest == "DATE" and cur_ev[1] is None:
        cur_ev[1] = val.strip()
if rec_kind:
    close_record()

for fid, evs in fam_events.items():
    members = [gid_index[m] for m in fams_members.get(fid, []) if m in gid_index]
    for tag, pl, y in evs:
        for pid in members:
            events.append((pid, "MARR" if tag.startswith("MAR") else tag, pl, y))

print("place-tagged events (person-level):", len(events))
print("event tags:", Counter(e[1] for e in events).most_common(40))

# ---------- matching ----------
def exact(n):
    if has(n, "southend-on-sea", "southend on sea", "southend"):
        return True
    if has(n, "rayleigh"):
        return essex(n) or len(parts(n)) <= 2
    if has(n, "raleigh"):
        # Raleigh, Essex is Rayleigh; Raleigh in Devon / Devonshire / North Carolina is not.
        if has(n, "devon", "devonshire", "north carolina", "carolina", "combe", "colaton", "pilton", "barnstaple", "bicton"):
            return False
        return essex(n)
    if has(n, "prittlewell", "leigh-on-sea", "leigh on sea", "westcliff-on-sea", "westcliff on sea", "westcliff",
           "thorpe bay", "shoeburyness", "southchurch"):
        return essex(n) or len(parts(n)) <= 2
    if has(n, "shoebury"):
        return essex(n)
    if has(n, "eastwood"):
        return essex(n)
    return False

NEARBY_PLAIN = ["hockley", "canvey island", "canvey", "wickford", "hawkwell", "ashingdon", "great wakering",
                "little wakering", "wakering", "paglesham", "stambridge", "great stambridge", "little stambridge",
                "thundersley", "bowers gifford", "pitsea", "basildon", "laindon", "hullbridge", "rawreth"]

def nearby(n):
    local = essex(n) or len(parts(n)) <= 2
    if has(n, "rochford"):
        if has(n, "stoke rochford"):
            return False
        return local
    if has(n, "benfleet", "south benfleet", "north benfleet"):
        return local
    if has(n, "hadleigh", "hadliegh"):
        if has(n, "suffolk"):
            return False
        return essex(n) or has(n, "hadliegh essex")
    if has(n, "barling"):
        return essex(n)
    if has(n, "sutton"):
        # Sutton, Essex (near Rochford) only
        ps = parts(n)
        return essex(n) and any(p == "sutton" for p in ps)
    if has(n, "corringham"):
        return essex(n)
    if has(n, "stanford-le-hope", "stanford le hope"):
        return True
    if has(n, *NEARBY_PLAIN):
        return local
    return False

TAG_LABEL = {
    "BIRT": "birth", "CHR": "christening", "BAPM": "baptism", "MARR": "marriage", "RESI": "residence",
    "CENS": "census", "DEAT": "death", "BURI": "burial", "CREM": "cremation", "PROB": "probate",
    "WILL": "will", "EVEN": "event", "OCCU": "occupation", "EMIG": "emigration", "IMMI": "immigration",
    "NATU": "naturalisation", "GRAD": "graduation", "RETI": "retirement", "ADOP": "adoption",
}

recs = {}
for pth in (OUT / "people").glob("*.json"):
    for r in json.loads(pth.read_text()):
        recs[r["i"]] = r

buckets = {"exact": defaultdict(list), "nearby": defaultdict(list)}
for pid, tag, place, y in events:
    n = norm(place)
    if exact(n):
        buckets["exact"][pid].append((tag, place, y))
    elif nearby(n):
        buckets["nearby"][pid].append((tag, place, y))
for pid in list(buckets["nearby"]):
    if pid in buckets["exact"]:
        del buckets["nearby"][pid]

def surname_of(pid):
    raw = names.get(pid, "")
    m = re.search(r"/([^/]*)/", raw)
    s = (m.group(1) if m else "").strip()
    return s

groups = {}
for g in ("exact", "nearby"):
    ppl = []
    for pid, evs in buckets[g].items():
        r = recs.get(pid, {})
        seen = set(); evl = []
        for tag, place, y in evs:
            if (tag, place, y) in seen:
                continue
            seen.add((tag, place, y))
            evl.append({"k": TAG_LABEL.get(tag, tag.lower().strip("_")), "p": place, "y": y})
        evl.sort(key=lambda e: (e["y"] is None, e["y"] or 0))
        ppl.append({"i": pid, "n": r.get("n") or "", "r": r.get("r") or "", "b": r.get("b"), "d": r.get("d"),
                    "sn": surname_of(pid), "ev": evl})
    def first_year(x):
        ys = [e["y"] for e in x["ev"] if e["y"] is not None]
        if ys:
            return min(ys)
        return x["b"] if x["b"] is not None else 9999
    ppl.sort(key=lambda x: (first_year(x), x["n"]))
    years = [e["y"] for x in ppl for e in x["ev"] if e["y"] is not None]
    surn = Counter(x["sn"] for x in ppl if x["sn"])
    groups[g] = {"count": len(ppl), "from": min(years) if years else None, "to": max(years) if years else None,
                 "surnames": surn.most_common(10),
                 "places": Counter(e["p"] for x in ppl for e in x["ev"]).most_common(),
                 "people": ppl}
    print(g, len(ppl), groups[g]["from"], groups[g]["to"], surn.most_common(10))
    for x in ppl:
        print("   ", x["i"], x["n"], x["b"], x["d"], "|", x["r"], "|", "; ".join(f"{e['k']} {e['y']}: {e['p']}" for e in x["ev"]))

payload = {
    "title": "Southend & Rayleigh",
    "exactLabel": "Exact: Southend & Rayleigh area",
    "nearbyLabel": "Nearby: within about 10–15 miles",
    "groups": groups,
}


# ---------- Notable spots & graves (only connections present in the matched relatives' records) ----------
wiki = {}
wp = OUT / "wiki.json"
if wp.exists():
    wiki = json.loads(wp.read_text(encoding="utf-8"))

matched = {}
for g in ("exact", "nearby"):
    for x in groups[g]["people"]:
        matched[x["i"]] = g

# all place events per matched person (any place, to pick up burials)
all_ev = defaultdict(list)
for pid, tag, place, y in events:
    if pid in matched:
        all_ev[pid].append((tag, place, y))

def in_area(place):
    n = norm(place)
    return exact(n) or nearby(n)

spots = []

def add_spot(name, kind, group, pid, evidence, note=""):
    for s in spots:
        if s["name"] == name:
            break
    else:
        s = {"name": name, "kind": kind, "group": group, "people": [], "note": note}
        spots.append(s)
    if not any(p["i"] == pid and p["e"] == evidence for p in s["people"]):
        r = recs.get(pid, {})
        s["people"].append({"i": pid, "n": r.get("n") or "", "r": r.get("r") or "", "e": evidence})

def ev_text(tag, place, y):
    return TAG_LABEL.get(tag, tag.lower()) + (f" {y}" if y is not None else "") + ": " + place

for pid in matched:
    for tag, place, y in all_ev[pid]:
        n = norm(place)
        if not in_area(place):
            continue
        if tag in ("BURI", "CREM"):
            town = "Hadleigh, Essex" if has(n, "hadleigh") else place
            add_spot("Burial recorded at " + town, "grave", "nearby" if nearby(n) and not exact(n) else "exact", pid, ev_text(tag, place, y))
        comps = parts(n)
        if any(re.search(r"(^|[^a-z])(church|churchyard|cemetery|graveyard|chapel|priory|abbey|castle|hall|mount)([^a-z]|$)", c) for c in comps):
            label = place
            add_spot(label, "church" if re.search(r"church|chapel|priory|abbey", n) else "site",
                     "exact" if exact(n) else "nearby", pid, ev_text(tag, place, y))
    # titles / name suffixes mentioning a local place
    raw = names.get(pid, "")
    # titles from GEDCOM suffixes are in the display name
    disp = recs.get(pid, {}).get("n") or ""
    dn = norm(disp)
    if has(dn, "of raleigh", "of rayleigh"):
        add_spot("Raleigh (Rayleigh), Essex — in a relative's title", "title", "exact", pid, "Name/title in the GEDCOM: " + disp)
    w = wiki.get(str(pid))
    if w and w.get("s"):
        s_ = norm(w["s"])
        for kw, label in [("rayleigh castle", "Rayleigh Castle / Mount"), ("rochford hall", "Rochford Hall"),
                          ("hadleigh castle", "Hadleigh Castle"), ("prittlewell priory", "Prittlewell Priory")]:
            if kw in s_:
                add_spot(label, "site", "exact", pid, "Wikipedia summary: " + w["s"][:240])

for s in spots:
    print("SPOT", s["name"], s["kind"], [(p["n"], p["e"]) for p in s["people"]])
payload["spots"] = spots
(OUT / "places-family.json").write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("wrote", OUT / "places-family.json")
