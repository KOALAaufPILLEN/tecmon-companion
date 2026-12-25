// Aus lib/callouts/throwMap.ts der Website für die lokale Oberfläche.
(() => {
function pointGroups(points, side) {
    const groups = new Map();
    for (const point of points) {
        const place = point.name.split(" → ")[side === "to" ? 1 : 0];
        const label = !place || place === "Ohne Ortsnamen" ? "Weitere Punkte" : place;
        const ids = groups.get(label) ?? [];
        ids.push(point.id);
        groups.set(label, ids);
    }
    return [...groups].sort(([a, x], [b, y]) => Number(a === "Weitere Punkte") - Number(b === "Weitere Punkte") || y.length - x.length || a.localeCompare(b, "de"));
}
function menuText(tag, value) {
    const element = document.createElement(tag);
    element.textContent = value;
    return element;
}
function drawMapMenu(root, maps, select) {
    const list = document.createElement("div");
    list.className = "tm-route-grid";
    for (const map of maps) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "tm-route-map";
        button.dataset.map = map.key;
        const preview = document.createElement("img");
        preview.alt = "";
        preview.width = preview.height = 120;
        preview.src = map.radar;
        const label = document.createElement("span");
        label.append(menuText("strong", map.name), menuText("small", map.count + " Würfe"));
        const arrow = menuText("b", "›");
        arrow.setAttribute("aria-hidden", "true");
        button.append(preview, label, arrow);
        button.onclick = () => select(map.key);
        list.append(button);
    }
    root.replaceChildren(menuText("h3", "Map auswählen"), list);
}
function drawPlaceMenu(root, points, side, select) {
    const list = document.createElement("div");
    list.className = "tm-route-spots";
    list.dataset.side = side;
    const target = side === "to";
    for (const [label, ids] of pointGroups(points, side)) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "tm-route-place";
        const count = ids.length + (ids.length === 1 ? " Wurf" : " Würfe");
        button.append(menuText("span", label), menuText("small", count));
        button.onclick = () => select(ids);
        list.append(button);
    }
    root.replaceChildren(menuText("h3", target ? "Wo soll die Granate landen?" : "Von wo willst du werfen?"), menuText("p", target ? "Wähle einen lila Punkt auf der Karte oder einen Zielort in der Liste." :
        "Wähle einen goldenen Punkt auf der Karte oder einen Abwurfort in der Liste."), list);
}
function groupPoints(items, side, distance) {
    const groups = [];
    for (const p of items) {
        const [x, y] = p[side];
        let best;
        let limit = distance;
        for (const group of groups) {
            const delta = Math.hypot(group.center[0] - x, group.center[1] - y);
            if (delta < limit) {
                best = group;
                limit = delta;
            }
        }
        if (best)
            best.items.push(p);
        else
            groups.push({ center: p[side], items: [p] });
    }
    return groups;
}
function drawThrowMap(root, { image, points, active, side, select, zoom, center }) {
    const ns = "http://www.w3.org/2000/svg";
    function elem(tag, attrs) {
        const node = document.createElementNS(ns, tag);
        for (const [k, v] of Object.entries(attrs))
            node.setAttribute(k, String(v));
        return node;
    }
    const span = 1024 / zoom;
    const [x0, y0] = (center ?? [512, 512]).map((v) => Math.min(1024 - span, Math.max(0, v - span / 2)));
    root.setAttribute("viewBox", [x0, y0, span, span].join(" "));
    root.replaceChildren(elem("image", { href: image, width: 1024, height: 1024 }));
    const r = (root.clientWidth < 440 ? 32 : 24) / zoom;
    const dark = "#110921", gold = "#ffcf57", purple = "#bf86ff";
    const tint = side === "from" ? gold : purple;
    const groups = groupPoints(points, side, r * 2.15);
    if (active) {
        const [x, y] = active.from;
        const [u, v] = active.to;
        const path = "M" + x + " " + y + "L" + u + " " + v;
        root.append(elem("path", { d: path, stroke: dark, "stroke-width": 9 / zoom, opacity: .8 }));
        root.append(elem("path", { d: path, stroke: "#fff1bd", "stroke-width": 5 / zoom, "stroke-dasharray": 12 / zoom + " " + 7 / zoom }));
    }
    for (const { center: [x, y], items } of groups) {
        if (x + r < x0 || y + r < y0 || x - r > x0 + span || y - r > y0 + span)
            continue;
        const selected = items.some((p) => p.id === active?.id);
        const count = items.length;
        const title = (side === "to" ? "Ziel" : "Abwurf") + " · " + items[0].name + " · " + count + (count === 1 ? " Wurf" : " Würfe");
        const g = elem("g", { transform: "translate(" + x + " " + y + ")", role: "button", tabindex: 0, "aria-label": title, "aria-pressed": String(selected), class: "tm-throw-pin" });
        const text = elem("title", {});
        text.textContent = title;
        const radius = count === 1 ? r * .64 : r;
        g.append(text, elem("circle", { r: r * 1.08, fill: "transparent" }));
        g.append(elem("circle", { r: radius, fill: selected ? tint : dark, stroke: selected ? "#fff" : tint, "stroke-width": 3.4 / zoom }));
        if (count > 1) {
            const label = elem("text", { "text-anchor": "middle", y: r * .36, "font-size": r * 1.1, "font-family": "Arial, sans-serif", "font-weight": 800, fill: selected ? dark : "#fff" });
            label.textContent = String(count);
            g.append(label);
        }
        else
            g.append(elem("circle", { r: r * .31, fill: selected ? dark : tint }));
        const choose = () => select(items.map((p) => p.id));
        g.addEventListener("click", choose);
        g.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                choose();
            }
        });
        root.append(g);
    }
    if (active) {
        const [x, y] = active.from, [u, v] = active.to;
        const marks = elem("g", { "pointer-events": "none", "aria-hidden": "true" });
        for (const [cx, cy, c] of [[x, y, gold], [u, v, purple]]) {
            if (c === tint)
                continue;
            const edge = Math.min(1, Math.max(.45, Math.hypot(x - u, y - v) / (r * 3)));
            marks.append(elem("circle", { cx, cy, r: r * 1.25 * edge, fill: "none", stroke: dark, "stroke-width": 10 / zoom }));
            marks.append(elem("circle", { cx, cy, r: r * 1.25 * edge, fill: "none", stroke: c, "stroke-width": 6 / zoom }));
        }
        root.append(marks);
    }
}
globalThis.tecmonThrowMap = drawThrowMap;
globalThis.tecmonMapMenu = drawMapMenu;
globalThis.tecmonPlaceMenu = drawPlaceMenu;
})();
