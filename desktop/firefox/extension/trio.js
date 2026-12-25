(() => {
  if (globalThis.trioMount) {
    globalThis.trioMount();
    return;
  }
  const host = document.createElement("div");
  host.style.cssText =
    "all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important";
  const shadow = host.attachShadow({ mode: "closed" }),
    roles = ["luna", "ananta", "infinity"];
  const pets = roles.map((role, i) => {
    const img = document.createElement("img");
    img.alt = role;
    img.title = role + " · Ziehen oder anklicken";
    img.style.cssText =
      "position:absolute;pointer-events:auto;cursor:grab;user-select:none;touch-action:none;filter:drop-shadow(0 5px 5px #031f2644)";
    img.draggable = false;
    shadow.append(img);
    const p = {
      img,
      role,
      i,
      x: innerWidth - 310 + i * 96,
      y: innerHeight - 126,
      size: 88,
      mode: "still",
      wave: 0,
    };
    img.addEventListener(
      "wheel",
      async (e) => {
        if (!e.ctrlKey || !e.isTrusted) return;
        e.preventDefault();
        e.stopPropagation();
        const updated = await browser.runtime
          .sendMessage({ zoom: role, step: e.deltaY < 0 ? 1 : -1 })
          .catch(() => false);
        if (!updated)
          p.size = Math.max(
            57,
            Math.min(257, p.size + (e.deltaY < 0 ? 6 : -6)),
          );
      },
      { passive: false },
    );
    img.onpointerdown = (e) => {
      if (!e.isTrusted || e.button !== 0) return;
      img.setPointerCapture(e.pointerId);
      p.custom = true;
      drag = { p, dx: e.clientX - p.x, dy: e.clientY - p.y };
    };
    img.onpointermove = (e) => {
      if (drag?.p === p) {
        p.x = e.clientX - drag.dx;
        p.y = e.clientY - drag.dy;
      }
    };
    img.onlostpointercapture = () => (drag = null);
    img.onclick = (e) => {
      if (e.isTrusted) {
        p.wave = 4;
        browser.runtime.sendMessage({ pick: role }).catch(() => {});
      }
    };
    img.oncontextmenu = (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.ctrlKey) openPanel(role, "settings");
      else showMenu(p, e.clientX, e.clientY);
    };
    return p;
  });
  let menu;
  function dismiss() {
    menu?.remove();
    menu = null;
    document.removeEventListener("pointerdown", outside, true);
    document.removeEventListener("keydown", escape, true);
  }
  function outside(e) {
    if (e.target !== host) dismiss();
  }
  function escape(e) {
    if (e.key === "Escape") dismiss();
  }
  function openPanel(role, section) {
    dismiss();
    browser.runtime.sendMessage({ openTrio: role, section }).catch(() => {});
  }
  function showMenu(p, x, y) {
    dismiss();
    menu = document.createElement("section");
    menu.style.cssText =
      "position:absolute;background:#0d222c;color:white;border:1px solid #417064;border-radius:16px;padding:8px;box-shadow:0 12px 38px #0007;pointer-events:auto;font:14px system-ui;width:204px;max-height:85vh;overflow:auto";
    const title = document.createElement("strong");
    title.textContent = p.role[0].toUpperCase() + p.role.slice(1);
    title.style.cssText = "display:block;padding:7px 10px;color:#75efbf";
    menu.append(title);
    for (const [id, label] of [
      ["chat", "Chat öffnen"],
      ["analysis", "Analyse"],
      ["settings", "Konfiguration"],
      ["crop", "Ausschnitt wählen"],
      ["follow", p.mode === "follow" ? "Mausfolge stoppen" : "Maus folgen"],
      ["close", "Schließen"],
    ]) {
      const button = document.createElement("button");
      button.textContent = label;
      button.style.cssText =
        "display:block;font:inherit;width:100%;text-align:left;background:transparent;color:inherit;padding:9px 10px;border:none;border-radius:9px;cursor:pointer";
      button.onmouseenter = () => (button.style.background = "#24534c");
      button.onmouseleave = () => (button.style.background = "transparent");
      button.onclick = (e) => {
        if (!e.isTrusted) return;
        e.stopPropagation();
        if (id === "close") dismiss();
        else openPanel(p.role, id);
      };
      menu.append(button);
    }
    shadow.append(menu);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    menu.style.left =
      Math.max(2, Math.min(x, innerWidth - menu.offsetWidth - 5)) + "px";
    menu.style.top =
      Math.max(2, Math.min(y, innerHeight - menu.offsetHeight - 5)) + "px";
  }
  let drag,
    frame = 0,
    cursor = null,
    timer,
    selecting = false,
    abort,
    attached = false;
  let speed = [0, 0],
    lastMove = 0;
  function move(e) {
    if (!e.isTrusted || e.ctrlKey || e.target === host) return;
    const now = performance.now(),
      dt = Math.max(8, now - lastMove);
    if (cursor)
      speed = [(e.clientX - cursor[0]) / dt, (e.clientY - cursor[1]) / dt];
    lastMove = now;
    cursor = [e.clientX, e.clientY];
  }
  function tick() {
    if (document.hidden || selecting) return;
    frame++;
    const fit = Math.min(
      1,
      (innerWidth - 16) / pets.reduce((sum, p) => sum + p.size + 6, 0),
    );
    let right = innerWidth - 8;
    for (const p of [...pets].reverse()) {
      p.n = Math.max(24, Math.round(p.size * fit));
      right -= p.n + 6;
      if (!p.custom && (!cursor || !["follow", "predict", "lurk"].includes(p.mode))) {
        p.x = right;
        p.y = innerHeight - p.n * 1.1 - 20;
      }
    }
    const followers = pets.filter((p) => ["follow", "predict", "lurk"].includes(p.mode));
    const span = followers.reduce((sum, p) => sum + p.n + 6, 0);
    let offset = 0;
    for (const p of pets) {
      const n = p.n;
      if (
        !menu &&
        ["follow", "predict", "lurk"].includes(p.mode) &&
        cursor &&
        drag?.p !== p
      ) {
        const ahead =
          p.mode === "predict" && performance.now() - lastMove < 160
            ? p.lead
            : 0;
        const clamp = (v) => Math.min(160, Math.max(-160, v));
        const rate = p.mode === "lurk" ? 0.09 : 0.33;
        const left = Math.max(4, Math.min(innerWidth - span, cursor[0] + 22 + clamp(speed[0] * ahead)));
        p.x += (left + offset - p.x) * rate;
        offset += n + 6;
        p.y +=
          (cursor[1] +
            (p.mode === "lurk" ? 128 : 32) +
            clamp(speed[1] * ahead) -
            p.y) *
          rate;
      }
      p.x = Math.max(0, Math.min(p.x, innerWidth - n));
      p.y = Math.max(0, Math.min(p.y, innerHeight - n * 1.1));
      p.img.style.width = n + "px";
      p.img.style.transform =
        "translate(" +
        p.x +
        "px," +
        (p.y + (p.mode === "play" ? Math.sin(frame * 0.35 + p.i) * 6 : 0)) +
        "px)";
      const frames = globalThis.trioFrames[p.role];
      p.img.src = p.wave ? frames.waving[4 - p.wave--] : frames.idle[frame % 6];
    }
  }
  function prefs(values) {
    for (const p of pets) {
      let v = values[p.role];
      if (v) {
        p.mode = v.mode || "still";
        p.lead = Number(v.lead) || 160;
        p.size = Math.round(v.size * 1.14);
      }
    }
  }
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const r of roles)
      if (changes["display_" + r]?.newValue)
        prefs({ [r]: changes["display_" + r].newValue });
  });
  function mount() {
    if (attached) return;
    attached = true;
    document.documentElement.append(host);
    browser.storage.local.get(roles.map((r) => "display_" + r)).then((data) => {
      for (const r of roles)
        if (data["display_" + r]) prefs({ [r]: data["display_" + r] });
    });
    window.addEventListener("pointermove", move, { passive: true });
    tick();
    timer = setInterval(tick, 160);
  }
  function remove() {
    dismiss();
    abort?.();
    attached = false;
    clearInterval(timer);
    window.removeEventListener("pointermove", move);
    host.remove();
    cursor = null;
  }
  function adjust(box, mode) {
    if (
      mode === "raw" ||
      box.width < 12 ||
      box.height < 12 ||
      box.width > 960 ||
      box.height > 640
    )
      return box;
    const cx = box.left + box.width / 2,
      cy = box.top + box.height / 2;
    const el = document.elementsFromPoint(cx, cy).find((n) => n !== host);
    if (!el) return box;
    const candidates = [];
    if (mode === "line" || mode === "adaptive") {
      const range = document.createRange();
      for (const node of Array.from(el.childNodes).slice(0, 40)) {
        if (node.nodeType !== 3) continue;
        range.selectNodeContents(node);
        for (const rect of Array.from(range.getClientRects()).slice(0, 150))
          if (rect.top <= cy && cy <= rect.bottom) candidates.push(rect);
      }
    }
    if (mode !== "line") {
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        if (
          mode === "block" &&
          !n.matches("p,li,pre,td,h1,h2,h3,blockquote,article,code")
        )
          continue;
        if (
          mode === "border" &&
          !n.matches(
            "button,table,input,textarea,dialog,section,figure,[role=dialog]",
          ) &&
          getComputedStyle(n).borderTopWidth === "0px"
        )
          continue;
        candidates.push(n.getBoundingClientRect());
      }
    }
    let choice = box,
      cost = Infinity;
    for (const c of candidates) {
      if (
        c.width < 10 ||
        c.height < 8 ||
        c.width > 950 ||
        c.height > 630 ||
        c.left > cx ||
        c.right < cx ||
        c.top > cy ||
        c.bottom < cy
      )
        continue;
      if (
        c.width > box.width + 256 ||
        c.height > box.height + 192 ||
        c.width < box.width * 0.36 ||
        c.height < box.height * 0.28
      )
        continue;
      const score =
        Math.abs(Math.log(c.width / box.width)) +
        Math.abs(Math.log(c.height / box.height));
      if (score >= cost) continue;
      cost = score;
      const left = Math.max(0, Math.floor(c.left) - 4),
        top = Math.max(0, Math.floor(c.top) - 4);
      choice = {
        left,
        top,
        width: Math.min(innerWidth, Math.ceil(c.right) + 4) - left,
        height: Math.min(innerHeight, Math.ceil(c.bottom) + 4) - top,
      };
    }
    return choice;
  }
  function choose(mode) {
    if (selecting) return Promise.resolve(null);
    selecting = true;
    return new Promise((resolve) => {
      const glass = document.createElement("div"),
        border = document.createElement("div");
      glass.style.cssText =
        "position:absolute;inset:0;pointer-events:auto;cursor:crosshair;outline:3px solid #23dfa4;outline-offset:-3px";
      border.style.cssText =
        "position:absolute;box-shadow:0 0 0 99999px #001c2477;outline:2px solid #23dfa4;pointer-events:none";
      glass.append(border);
      shadow.append(glass);
      let origin, rect;
      const key = (e) => {
        if (e.key === "Escape") finish(null);
      };
      const id = setTimeout(() => finish(null), 30000);
      function finish(value) {
        clearTimeout(id);
        removeEventListener("keydown", key, true);
        removeEventListener("blur", abort);
        glass.remove();
        selecting = false;
        abort = null;
        if (value) {
          host.style.setProperty("visibility", "hidden", "important");
          setTimeout(() => host.style.removeProperty("visibility"), 1800);
        }
        resolve(value);
      }
      abort = () => finish(null);
      addEventListener("keydown", key, true);
      addEventListener("blur", abort);
      glass.onpointerdown = (e) => {
        if (!e.isTrusted) return;
        e.preventDefault();
        glass.setPointerCapture(e.pointerId);
        origin = [e.clientX, e.clientY];
      };
      glass.oncontextmenu = (e) => e.preventDefault();
      glass.onpointermove = (e) => {
        if (!origin) return;
        const x = Math.min(innerWidth, Math.max(0, e.clientX)),
          y = Math.min(innerHeight, Math.max(0, e.clientY));
        let left = Math.round(Math.min(x, origin[0])),
          top = Math.round(Math.min(y, origin[1]));
        let width = Math.round(Math.abs(x - origin[0])),
          height = Math.round(Math.abs(y - origin[1]));
        ({ left, top, width, height } = adjust(
          { left, top, width, height },
          e.shiftKey ? "raw" : mode,
        ));
        Object.assign(border.style, {
          left: left + "px",
          top: top + "px",
          width: width + "px",
          height: height + "px",
          outlineColor: width > 960 || height > 640 ? "#ff766b" : "#23dfa4",
        });
        rect = {
          x: Math.round(scrollX + left),
          y: Math.round(scrollY + top),
          width,
          height,
        };
      };
      glass.onpointerup = (e) => {
        if (!e.isTrusted || !origin) return;
        glass.onpointermove(e);
        finish(
          rect.width >= 12 &&
            rect.height >= 12 &&
            rect.width <= 960 &&
            rect.height <= 640
            ? rect
            : null,
        );
      };
    });
  }
  browser.runtime.onMessage.addListener((msg) => {
    if (msg.op === "cancel") abort?.();
    if (msg.op === "hide") remove();
    if (msg.op === "show") mount();
    if (msg.op === "select" && attached) return choose(msg.magic);
    if (msg.op === "visible") host.style.removeProperty("visibility");
    if (msg.op === "prefs") prefs(msg.values);
    return Promise.resolve(attached);
  });
  globalThis.trioMount = mount;
  mount();
})();
