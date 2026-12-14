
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
