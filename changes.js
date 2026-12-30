// Works out what differs between the website and the admin's working copy, in
// the terms a person would use: this was edited, added, removed or moved.
// `origin` says which published entry each entry in the working copy came from.

const same = (a, b) => (a ?? "") === (b ?? "");
const put = (item, key, value) => {
  if (value === undefined) delete item[key];
  else item[key] = value;
};
// Choosing another photo also clears its focus point. That is one change.
const tidy = (rows) =>
  rows.some(({ key }) => key === "image")
    ? rows.filter(({ key }) => key !== "focus")
    : rows;

export function compare(live, content, origin) {
  const found = [];
  for (const [group, fields] of Object.entries(content))
    for (const [key, value] of Object.entries(fields)) {
      const old = live[group][key];
      if (Array.isArray(value)) entries(found, group, key, old, value, origin);
      else if (!same(value, old)) {
        const photo = key === "image" && "focus" in { ...live[group], ...fields };
        if (key === "focus" && !same(fields.image, live[group].image)) continue;
        found.push({
          kind: "edited",
          group,
          path: `${group}.${key}`,
          rows: [{ key, before: old, after: value }],
          undo() {
            put(fields, key, old);
            if (photo) put(fields, "focus", live[group].focus);
          },
        });
      }
    }
  return found;
}

function entries(found, group, list, old, items, origin) {
  const at = (i) => `${group}.${list}.${i}`;
  items.forEach((item, i) => {
    const from = origin.get(item);
    if (!from)
      return found.push({
        kind: "added",
        group,
        list,
        path: at(i),
        item,
        undo: () => items.splice(items.indexOf(item), 1),
      });
    const rows = tidy(
      [...new Set([...Object.keys(from), ...Object.keys(item)])]
        .filter((key) => !same(item[key], from[key]))
        .map((key) => ({ key, before: from[key], after: item[key] })),
    );
    if (rows.length)
      found.push({
        kind: "edited",
        group,
        list,
        path: `${at(i)}.${rows[0].key}`,
        item,
        rows,
        undo() {
          for (const key of Object.keys(item)) delete item[key];
          Object.assign(item, from);
        },
      });
  });
  const kept = items.map((item) => origin.get(item)).filter(Boolean);
  old.forEach((from, i) => {
    if (kept.includes(from)) return;
    found.push({
      kind: "removed",
      group,
      list,
      path: `${group}.${list}`,
      item: from,
      undo() {
        const back = { ...from };
        origin.set(back, from);
        // Behind the entry it used to follow, wherever that is now
        const above = old.slice(0, i).reverse();
        const before = above
          .map((one) => items.findIndex((item) => origin.get(item) === one))
          .find((place) => place >= 0);
        items.splice((before ?? -1) + 1, 0, back);
      },
    });
  });
  const places = kept.map((from) => old.indexOf(from));
  if (places.some((place, i) => i && place < places[i - 1]))
    found.push({
      kind: "moved",
      group,
      list,
      path: `${group}.${list}`,
      before: old.filter((from) => kept.includes(from)),
      after: items.filter((item) => origin.has(item)),
      undo() {
        const place = (item) => {
          const i = old.indexOf(origin.get(item));
          return i < 0 ? Infinity : i;
        };
        items.sort((a, b) => place(a) - place(b) || 0);
      },
    });
}

const lists = function* (content) {
  for (const [group, fields] of Object.entries(content))
    for (const [key, items] of Object.entries(fields))
      if (Array.isArray(items)) yield [group, key, items];
};
// Pairs entries with the published ones. `saved` comes from places() below;
// without it, entries are matched by what is in them.
export function trace(live, content, saved) {
  const origin = new WeakMap();
  for (const [group, key, items] of lists(content)) {
    const old = live[group][key];
    const free = new Set(old.keys());
    const pair = (item, i) => {
      if (!free.delete(i)) return false;
      origin.set(item, old[i]);
      return true;
    };
    const known = saved?.[`${group}.${key}`];
    if (known) {
      items.forEach((item, i) => pair(item, known[i]));
      continue;
    }
    const alike = (test) =>
      items.forEach((item) => {
        if (origin.has(item)) return;
        const i = [...free].find((j) => test(item, old[j]));
        if (i !== undefined) pair(item, i);
      });
    alike((a, b) => JSON.stringify(a) === JSON.stringify(b));
    alike((a, b) =>
      ["image", "title", "quote", "name", "alt", "url"].some((k) => a[k] && a[k] === b[k]),
    );
  }
  return origin;
}
// The same pairs in a form that can be stored
export const places = (live, content, origin) =>
  Object.fromEntries(
    [...lists(content)].map(([group, key, items]) => [
      `${group}.${key}`,
      items.map((item) => live[group][key].indexOf(origin.get(item))),
    ]),
  );

// Both texts in pieces, each marked as shared or different: [text, differs]
export function differ(before, after) {
  const a = before.split(/(?<=\s)/),
    b = after.split(/(?<=\s)/);
  const same = (i, j) => a[i].trim() === b[j].trim();
  // Longest run of words in common, counted from the end of both texts
  const common = Array.from({ length: a.length + 1 }, () =>
    new Uint16Array(b.length + 1),
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      common[i][j] = same(i, j)
        ? common[i + 1][j + 1] + 1
        : Math.max(common[i + 1][j], common[i][j + 1]);
  const sides = [[], []];
  const put = (side, word, differs) => {
    const last = sides[side].at(-1);
    if (last?.[1] === differs) last[0] += word;
    else sides[side].push([word, differs]);
  };
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length)
    if (i < a.length && j < b.length && same(i, j)) {
      put(0, a[i++], false);
      put(1, b[j++], false);
    } else if (j === b.length || (i < a.length && common[i + 1][j] >= common[i][j + 1]))
      put(0, a[i++], true);
    else put(1, b[j++], true);
  return sides;
}
