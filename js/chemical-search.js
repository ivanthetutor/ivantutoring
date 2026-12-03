// Chemical environment search (material-selection.html)
(function () {
  var form = document.getElementById("chemSearchForm");
  var data = window.CHEMICAL_DATA;
  var materials = window.CHEMICAL_MATERIALS;
  if (!form || !data || !materials) return;

  var input = document.getElementById("chemSearchInput");
  var list = document.getElementById("chemSearchList");
  var result = document.getElementById("chemSearchResult");
  var examples = document.getElementById("chemSearchExamples");
  var MAX_SUGGESTIONS = 40;

  var GROUPS = [
    { rating: "1", cls: "excellent", label: "Excellent", text: "Little or no effect from contact with the fluid." },
    { rating: "2", cls: "good", label: "Good", text: "Some loss of physical properties and some chemical swell possible." },
    { rating: "3", cls: "limited", label: "Limited", text: "Significant swell and some loss of physical properties. Additional testing required." },
    { rating: "4", cls: "unsuitable", label: "Not suitable", text: "Do not use in this fluid." },
    { rating: "-", cls: "nodata", label: "No data", text: "Not enough information is available for this fluid." },
  ];

  function normalize(text) {
    return text
      .toLowerCase()
      .replace(/aluminium/g, "aluminum")
      .replace(/sulph/g, "sulf")
      .replace(/[^a-z0-9%]+/g, " ")
      .trim();
  }

  var index = data.map(function (entry) {
    return { entry: entry, name: normalize(entry[0]), alias: normalize(entry[3] || "") };
  });

  // Lower score = better match; -1 = no match
  function score(item, query, words) {
    if (item.name === query) return 0;
    var alias = " " + item.alias + " ";
    if (item.alias && alias.indexOf(" " + query + " ") !== -1) return 1;
    if ((item.name + " ").indexOf(query + " ") === 0) return 2;
    if (item.name.indexOf(query) === 0) return 3;
    var spaced = " " + item.name;
    if (spaced.indexOf(" " + query) !== -1) return 4;
    var all = spaced + alias;
    var startsAll = words.every(function (w) { return all.indexOf(" " + w) !== -1; });
    if (startsAll) return 5;
    var hasAll = query.length > 2 && words.every(function (w) { return all.indexOf(w) !== -1; });
    return hasAll ? 6 : -1;
  }

  function search(text) {
    var query = normalize(text);
    if (!query) return [];
    var words = query.split(" ");
    return index
      .map(function (item, i) { return { item: item, i: i, score: score(item, query, words) }; })
      .filter(function (m) { return m.score >= 0; })
      .sort(function (a, b) { return a.score - b.score || a.i - b.i; })
      .map(function (m) { return m.item.entry; });
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  var matches = [];
  var active = -1;

  function closeList() {
    list.hidden = true;
    list.textContent = "";
    active = -1;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  function setActive(i) {
    var items = list.children;
    if (active >= 0 && items[active]) items[active].setAttribute("aria-selected", "false");
    active = i;
    if (i < 0) {
      input.removeAttribute("aria-activedescendant");
      return;
    }
    items[i].setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", items[i].id);
    // Scroll within the list only, never the page
    var top = items[i].offsetTop;
    var bottom = top + items[i].offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }

  function openList() {
    matches = search(input.value).slice(0, MAX_SUGGESTIONS);
    closeList();
    if (!matches.length) return;
    matches.forEach(function (entry, i) {
      var item = el("li", "chem-search__option", entry[0]);
      item.id = "chemOption" + i;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", "false");
      item.addEventListener("mousedown", function (e) { e.preventDefault(); });
      item.addEventListener("click", function () { choose(entry); });
      list.appendChild(item);
    });
    list.hidden = false;
    list.scrollTop = 0;
    input.setAttribute("aria-expanded", "true");
  }

  function choose(entry) {
    input.value = entry[0];
    closeList();
    show(entry);
  }

  function contactLink(text) {
    var a = el("a", "", text);
    a.href = "contact.html";
    return a;
  }

  function materialTile(material, special) {
    var tile = el(material[3] ? "a" : "div", "chem-tile");
    if (material[3]) tile.href = material[3];
    tile.appendChild(el("strong", "chem-tile__abbr", material[1]));
    tile.appendChild(el("span", "chem-tile__name", material[2]));
    if (material[4]) tile.appendChild(el("span", "chem-tile__flag", "Static seals only"));
    if (special) tile.appendChild(el("span", "chem-tile__flag", "Special formulation required"));
    return tile;
  }

  function show(entry) {
    result.textContent = "";
    var seeAlso = entry[4] && data.filter(function (e) { return e[0] === entry[4]; })[0];
    var ratings = seeAlso ? seeAlso[1] : entry[1];
    var special = (seeAlso ? seeAlso[2] : entry[2]) || "";

    result.appendChild(el("h3", "chem-search__chemical", entry[0]));
    if (seeAlso) result.appendChild(el("p", "chem-search__message", "Ratings shown are for " + seeAlso[0].toLowerCase() + "."));
    if (!ratings) {
      var ask = el("p", "chem-search__message", "Suitability depends on the specific conditions. ");
      ask.appendChild(contactLink("Contact our technical team"));
      ask.appendChild(document.createTextNode(" for a recommendation."));
      result.appendChild(ask);
      return;
    }

    GROUPS.forEach(function (group) {
      var members = materials.filter(function (m, i) { return ratings.charAt(i) === group.rating; });
      if (!members.length) return;
      var row = el("div", "chem-group chem-group_" + group.cls);
      var head = el("div", "chem-group__head");
      head.appendChild(el("h4", "chem-group__label", group.label));
      head.appendChild(el("p", "chem-group__text", group.text));
      row.appendChild(head);
      var tiles = el("div", "chem-group__tiles");
      members.forEach(function (m) { tiles.appendChild(materialTile(m, special.indexOf(m[0]) !== -1)); });
      row.appendChild(tiles);
      result.appendChild(row);
    });

    // From the individual Garlast FFKM data sheets
    if (/^(ethylene|propylene) oxide/i.test(entry[0])) {
      result.appendChild(
        el("p", "chem-search__message chem-search__message_warning", "Do not use Garlast™ FFKM grades 2075, 2090, 7080, or 7092 with ethylene oxide or propylene oxide.")
      );
    }

    if (/[123]/.test(ratings.charAt(0))) {
      result.appendChild(
        el("p", "chem-search__message", "Ratings apply to the material type in general. Individual grades differ, so check the FFKM grade tables below or the compound list on each material page.")
      );
    }
  }

  function showNoMatch(text) {
    result.textContent = "";
    var message = el("p", "chem-search__message", "No match for “" + text + "”. Try another name for the chemical, or ");
    message.appendChild(contactLink("contact our technical team"));
    message.appendChild(document.createTextNode("."));
    result.appendChild(message);
  }

  input.addEventListener("input", openList);
  input.addEventListener("focus", function () { if (input.value && !result.textContent) openList(); });
  input.addEventListener("blur", closeList);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Escape") return closeList();
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    if (list.hidden) openList();
    var count = list.children.length;
    if (!count) return;
    if (e.key === "ArrowDown") setActive((active + 1) % count);
    else setActive(active <= 0 ? count - 1 : active - 1);
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return input.focus();
    var found = active >= 0 ? matches[active] : search(text)[0];
    // Several different entries can match a partial name: let the visitor pick rather than guess
    if (active < 0 && found) {
      var exact = normalize(found[0]) === normalize(text);
      if (!exact && search(text).length > 1) {
        result.textContent = "";
        result.appendChild(el("p", "chem-search__message", "Several entries match “" + text + "”. Choose one:"));
        var options = el("div", "chem-search__examples");
        search(text).slice(0, MAX_SUGGESTIONS).forEach(function (entry) { options.appendChild(chip(entry)); });
        result.appendChild(options);
        closeList();
        return;
      }
    }
    if (found) choose(found);
    else {
      closeList();
      showNoMatch(text);
    }
  });

  function chip(entry) {
    var button = el("button", "chem-search__chip", entry[0]);
    button.type = "button";
    button.addEventListener("click", function () { choose(entry); });
    return button;
  }

  examples.appendChild(el("span", "chem-search__examples-label", "Examples:"));
  ["Acetone", "Steam (to 150°C)", "Gasoline", "Sulfuric acid (concentrated)", "Hydraulic oil (petroleum base)"].forEach(function (name) {
    var entry = data.filter(function (e) { return e[0] === name; })[0];
    if (entry) examples.appendChild(chip(entry));
  });
})();
