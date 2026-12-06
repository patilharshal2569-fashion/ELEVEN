/**
 * ELEVEN — Interactive Storefront Controller
 * Handles Studio Configurator, Drop 01 Sample Grid, Smart Size Engine,
 * Drop 01 Voting, Waitlist, and Slide-Over Bag Drawer.
 */
(function () {
  const catalog = window.ELEVEN_CATALOG || [];

  const STORAGE_KEYS = {
    bag: "eleven_bag_v1",
    votes: "eleven_votes_v1",
    waitlist: "eleven_waitlist_v1"
  };

  let state = {
    activeId: catalog[0]?.id || "",
    colorIndex: 0,
    size: "M",
    view: "front",
    stageLight: "dark",
    category: "All",
    sort: "featured",
    drape: "boxy",
    bag: loadJSON(STORAGE_KEYS.bag, []),
    votes: loadJSON(STORAGE_KEYS.votes, {})
  };

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  function formatINR(amount) {
    return "₹" + Number(amount).toLocaleString("en-IN");
  }

  function getItemVotes(item) {
    const extra = state.votes[item.id] ? 1 : 0;
    return item.votes + extra;
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function getActiveItem() {
    return catalog.find((p) => p.id === state.activeId) || catalog[0];
  }

  /* ---------- Render Garment Visual (Real Photo if added, else Studio SVG) ---------- */
  function renderVisual(item, colorObj, view) {
    if (view === "front" && item.imageFront) {
      return `<img src="${item.imageFront}" alt="${item.name}" class="garment-photo" />`;
    }
    if (view === "back" && item.imageBack) {
      return `<img src="${item.imageBack}" alt="${item.name} Back" class="garment-photo" />`;
    }
    return window.renderGarmentSVG(item, colorObj, view);
  }

  /* ---------- Configurator ---------- */
  function renderConfigurator() {
    const item = getActiveItem();
    if (!item) return;
    const color = item.colors[state.colorIndex] || item.colors[0];

    // Piece Selector Tabs
    const tabsEl = document.getElementById("pieceTabs");
    tabsEl.innerHTML = catalog
      .map(
        (p) => `
      <button class="piece-tab ${p.id === item.id ? "active" : ""}" onclick="selectConfigPiece('${p.id}')">
        ${p.code}
      </button>`
      )
      .join("");

    // Stage
    const canvasWrap = document.getElementById("configCanvas");
    canvasWrap.classList.remove("is-switching");
    void canvasWrap.offsetWidth;
    canvasWrap.classList.add("is-switching");
    canvasWrap.innerHTML = renderVisual(item, color, state.view);
    document.getElementById("stageCodeLabel").textContent = item.code;
    document.getElementById("stageColorLabel").textContent = color.name;

    // Metadata
    document.getElementById("cfgBenchmark").textContent = item.benchmarkRef;
    document.getElementById("cfgName").textContent = item.name;
    document.getElementById("cfgPrice").textContent = formatINR(item.priceInr);
    document.getElementById("cfgDesc").textContent = item.description;
    document.getElementById("cfgGsm").textContent = item.gsm;
    document.getElementById("cfgFit").textContent = item.fit;
    document.getElementById("cfgColorName").textContent = color.name;

    // Swatches
    document.getElementById("cfgSwatches").innerHTML = item.colors
      .map(
        (c, idx) => `
      <button class="swatch ${idx === state.colorIndex ? "active" : ""}"
              title="${c.name}"
              aria-label="${c.name}"
              onclick="selectConfigColor(${idx})">
        <span style="background:${c.hex};"></span>
      </button>`
      )
      .join("");

    // Sizes
    const sizes = Object.keys(item.measurements);
    if (!sizes.includes(state.size)) state.size = sizes[1] || sizes[0];

    document.getElementById("cfgSizes").innerHTML = sizes
      .map(
        (s) => `
      <button class="size-btn ${s === state.size ? "active" : ""}" onclick="selectConfigSize('${s}')">${s}</button>`
      )
      .join("");

    const m = item.measurements[state.size];
    const measurementText = m.chest
      ? `Size ${state.size} Tech Spec: Chest ${m.chest} cm · Length ${m.length} cm · Shoulder ${m.shoulder} cm`
      : `Size ${state.size} Tech Spec: Waist ${m.waist} cm · Outseam ${m.length} cm · Thigh ${m.thigh} cm`;
    document.getElementById("cfgMeasurements").textContent = measurementText;

    // Vote state
    const voteBtn = document.getElementById("cfgVoteBtn");
    document.getElementById("cfgVoteCount").textContent = getItemVotes(item);
    voteBtn.classList.toggle("voted", Boolean(state.votes[item.id]));
  }

  window.selectConfigPiece = function (id) {
    state.activeId = id;
    state.colorIndex = 0;
    renderConfigurator();
  };

  window.selectConfigColor = function (idx) {
    state.colorIndex = idx;
    renderConfigurator();
  };

  window.selectConfigSize = function (size) {
    state.size = size;
    renderConfigurator();
  };

  window.setConfigView = function (view) {
    state.view = view;
    document.getElementById("viewFrontBtn").classList.toggle("active", view === "front");
    document.getElementById("viewBackBtn").classList.toggle("active", view === "back");
    renderConfigurator();
  };

  window.setStageLight = function (mode) {
    state.stageLight = mode;
    const stage = document.getElementById("configStage");
    stage.classList.toggle("silver-showroom", mode === "silver");
    document.getElementById("lightDarkBtn").classList.toggle("active", mode === "dark");
    document.getElementById("lightSilverBtn").classList.toggle("active", mode === "silver");
  };

  /* ---------- Collection Grid ---------- */
  function renderGrid() {
    let items = catalog.filter((p) => state.category === "All" || p.category === state.category);
    if (state.sort === "votes") {
      items = [...items].sort((a, b) => getItemVotes(b) - getItemVotes(a));
    } else if (state.sort === "price-asc") {
      items = [...items].sort((a, b) => a.priceInr - b.priceInr);
    } else if (state.sort === "price-desc") {
      items = [...items].sort((a, b) => b.priceInr - a.priceInr);
    }

    document.getElementById("catalogGrid").innerHTML = items
      .map((item) => {
        const defaultColor = item.colors[0];
        const voted = Boolean(state.votes[item.id]);
        return `
        <article class="product-card">
          <div class="card-visual" onclick="jumpToConfigure('${item.id}')">
            <span class="card-badge">${item.badge}</span>
            <span class="card-view-tag">${item.code}</span>
            ${renderVisual(item, defaultColor, "front")}
          </div>
          <div class="card-body">
            <div class="card-top-line">
              <span>${item.gsm}</span>
              <span>${item.fit}</span>
            </div>
            <h3>${item.name}</h3>
            <p class="card-ref">${item.benchmarkRef}</p>
            <div class="card-bottom">
              <span class="card-price">${formatINR(item.priceInr)}</span>
              <div class="card-mini-actions">
                <button class="mini-btn ${voted ? "voted" : ""}" onclick="toggleVote('${item.id}')">
                  ▲ ${getItemVotes(item)}
                </button>
                <button class="mini-btn" onclick="jumpToConfigure('${item.id}')">Configure</button>
              </div>
            </div>
          </div>
        </article>`;
      })
      .join("");

    observeRevealElements(document.querySelectorAll("#catalogGrid .product-card"));
  }

  window.setCategory = function (cat, btn) {
    state.category = cat;
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    if (btn) btn.classList.add("active");
    renderGrid();
  };

  window.jumpToConfigure = function (id) {
    state.activeId = id;
    state.colorIndex = 0;
    renderConfigurator();
    document.getElementById("configurator").scrollIntoView({ behavior: "smooth" });
  };

  window.toggleVote = function (id) {
    if (state.votes[id]) {
      delete state.votes[id];
      showToast("Vote removed from Drop 01 priority list");
    } else {
      state.votes[id] = true;
      showToast("Voted! Prioritized for ELEVEN Drop 01 batch");
    }
    saveJSON(STORAGE_KEYS.votes, state.votes);
    renderConfigurator();
    renderGrid();
  };

  /* ---------- Shopping Bag ---------- */
  function addToBag(item, colorObj, size) {
    const key = `${item.id}::${colorObj.name}::${size}`;
    const existing = state.bag.find((b) => b.key === key);
    if (existing) {
      existing.qty += 1;
    } else {
      state.bag.push({
        key,
        id: item.id,
        name: item.name,
        colorName: colorObj.name,
        colorIdx: item.colors.findIndex((c) => c.name === colorObj.name),
        size,
        priceInr: item.priceInr,
        qty: 1
      });
    }
    saveJSON(STORAGE_KEYS.bag, state.bag);
    renderBag();
    openBag();
    showToast(`Added ${item.name} (${size}) to bag`);
  }

  function renderBag() {
    const totalCount = state.bag.reduce((sum, b) => sum + b.qty, 0);
    const subtotal = state.bag.reduce((sum, b) => sum + b.priceInr * b.qty, 0);

    document.getElementById("navBagCount").textContent = totalCount;
    document.getElementById("drawerCount").textContent = totalCount;
    document.getElementById("bagSubtotal").textContent = formatINR(subtotal);

    const freeThreshold = 2999;
    const pct = Math.min(100, Math.round((subtotal / freeThreshold) * 100));
    document.getElementById("shippingFill").style.width = pct + "%";
    document.getElementById("shippingMsg").textContent =
      subtotal >= freeThreshold
        ? "Complimentary Express Shipping across India unlocked."
        : `Add ${formatINR(freeThreshold - subtotal)} more for complimentary express delivery.`;

    const listEl = document.getElementById("bagItems");
    if (state.bag.length === 0) {
      listEl.innerHTML = `
        <div style="text-align:center;padding:48px 16px;color:var(--text-muted);font-size:14px;">
          Your bag is empty. Configure any benchmark silhouette to preview your order.
        </div>`;
      return;
    }

    listEl.innerHTML = state.bag
      .map((entry) => {
        const item = catalog.find((p) => p.id === entry.id) || catalog[0];
        const color = item.colors[entry.colorIdx] || item.colors[0];
        return `
        <div class="bag-item">
          <div class="bag-thumb">${renderVisual(item, color, "front")}</div>
          <div>
            <div style="font-size:13px;font-weight:600;">${entry.name}</div>
            <div style="font-size:11px;color:var(--text-secondary);margin-top:2px;">
              ${entry.colorName} · Size ${entry.size}
            </div>
            <div class="qty-row">
              <div class="qty-ctrl">
                <button onclick="updateBagQty('${entry.key}', -1)" aria-label="Decrease">−</button>
                <span style="font-size:12px;">${entry.qty}</span>
                <button onclick="updateBagQty('${entry.key}', 1)" aria-label="Increase">+</button>
              </div>
              <span style="font-size:13px;font-weight:600;">${formatINR(entry.priceInr * entry.qty)}</span>
            </div>
          </div>
        </div>`;
      })
      .join("");

    observeRevealElements(document.querySelectorAll("#catalogGrid .product-card"));
  }

  window.updateBagQty = function (key, delta) {
    const idx = state.bag.findIndex((b) => b.key === key);
    if (idx === -1) return;
    state.bag[idx].qty += delta;
    if (state.bag[idx].qty <= 0) state.bag.splice(idx, 1);
    saveJSON(STORAGE_KEYS.bag, state.bag);
    renderBag();
  };

  function openBag() {
    document.getElementById("bagDrawer").classList.add("open");
    document.getElementById("drawerBackdrop").classList.add("open");
  }

  function closeBag() {
    document.getElementById("bagDrawer").classList.remove("open");
    document.getElementById("drawerBackdrop").classList.remove("open");
  }

  /* ---------- Smart Fit & Size Engine ---------- */
  function computeRecommendedSize() {
    const h = Number(document.getElementById("fitHeight").value);
    const w = Number(document.getElementById("fitWeight").value);
    document.getElementById("fitHeightVal").textContent = h;
    document.getElementById("fitWeightVal").textContent = w;

    // Combined body index tuned for oversized streetwear sizing
    let score = (h - 155) * 0.48 + (w - 45) * 0.65;
    if (state.drape === "relaxed") score -= 6;
    if (state.drape === "ultra") score += 7;

    let size = "M";
    let note = "Balanced boxy shoulder drop with clean waist stack for your proportions.";
    if (score < 16) {
      size = "S";
      note = "Tailored oversized cut—keeps structure without overwhelming narrower frames.";
    } else if (score < 27) {
      size = "M";
      note = "Balanced boxy shoulder drop with clean waist stack for your proportions.";
    } else if (score < 39) {
      size = "L";
      note = "Generous streetwear drape with elongated sleeves and effortless volume.";
    } else {
      size = "XL";
      note = "Full architectural oversized presence built for maximum comfort and layering.";
    }

    const recBadge = document.getElementById("fitRecSize");
    if (recBadge.textContent !== size) {
      recBadge.textContent = size;
      recBadge.classList.remove("pop");
      void recBadge.offsetWidth;
      recBadge.classList.add("pop");
    }
    document.getElementById("fitExplanation").textContent = note;

    const refItem = getActiveItem();
    const spec = refItem.measurements[size];
    const statEl = document.getElementById("fitStatBoxes");
    statEl.innerHTML = spec.chest
      ? `
        <div class="spec-box"><span>Chest</span><strong>${spec.chest} cm</strong></div>
        <div class="spec-box"><span>Length</span><strong>${spec.length} cm</strong></div>
        <div class="spec-box"><span>Shoulder</span><strong>${spec.shoulder} cm</strong></div>
      `
      : `
        <div class="spec-box"><span>Waist</span><strong>${spec.waist} cm</strong></div>
        <div class="spec-box"><span>Outseam</span><strong>${spec.length} cm</strong></div>
        <div class="spec-box"><span>Thigh</span><strong>${spec.thigh} cm</strong></div>
      `;

    return size;
  }

  window.setDrape = function (drape, btn) {
    state.drape = drape;
    document.querySelectorAll(".drape-options .size-btn").forEach((b) => b.classList.remove("active"));
    if (btn) btn.classList.add("active");
    computeRecommendedSize();
  };

  /* ---------- Bindings ---------- */
  document.getElementById("cfgAddBagBtn").addEventListener("click", () => {
    const item = getActiveItem();
    const color = item.colors[state.colorIndex] || item.colors[0];
    addToBag(item, color, state.size);
  });

  document.getElementById("cfgVoteBtn").addEventListener("click", () => {
    toggleVote(getActiveItem().id);
  });

  document.getElementById("sortSelect").addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderGrid();
  });

  document.getElementById("openBagBtn").addEventListener("click", openBag);
  document.getElementById("closeBagBtn").addEventListener("click", closeBag);
  document.getElementById("drawerBackdrop").addEventListener("click", closeBag);

  document.getElementById("checkoutBtn").addEventListener("click", () => {
    if (state.bag.length === 0) {
      showToast("Add at least one piece before previewing checkout");
      return;
    }
    showToast("Sample Storefront Mode — Connect Razorpay / Stripe for live Drop 01 orders!");
  });

  document.getElementById("fitHeight").addEventListener("input", computeRecommendedSize);
  document.getElementById("fitWeight").addEventListener("input", computeRecommendedSize);
  document.getElementById("applyFitBtn").addEventListener("click", () => {
    state.size = computeRecommendedSize();
    renderConfigurator();
    document.getElementById("configurator").scrollIntoView({ behavior: "smooth" });
    showToast(`Applied Size ${state.size} to Configurator`);
  });

  document.getElementById("waitlistForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("waitlistEmail").value.trim();
    if (!email) return;
    const list = loadJSON(STORAGE_KEYS.waitlist, []);
    if (!list.includes(email)) list.push(email);
    saveJSON(STORAGE_KEYS.waitlist, list);
    const token = "ELV-01-" + Math.abs(email.split("").reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 9000 + 1000);
    document.getElementById("waitlistConfirm").textContent =
      `Confirmed (${token}) — You're on the Drop 01 private release list.`;
    document.getElementById("waitlistEmail").value = "";
    showToast("Drop 01 Early Access Reserved");
  });

  /* ---------- Scroll Reveal & Progress Motion ---------- */
  const revealObserver =
    "IntersectionObserver" in window
      ? new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.add("is-visible");
                revealObserver.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.1, rootMargin: "0px 0px -30px 0px" }
        )
      : null;

  function observeRevealElements(nodes) {
    nodes.forEach((el, idx) => {
      el.classList.add("reveal-up");
      el.style.transitionDelay = `${Math.min(idx * 55, 280)}ms`;
      if (revealObserver) {
        revealObserver.observe(el);
      } else {
        el.classList.add("is-visible");
      }
    });
  }

  function initScrollMotion() {
    const progressEl = document.getElementById("scrollProgress");
    const navbarEl = document.querySelector(".navbar");
    const updateScroll = () => {
      const doc = document.documentElement;
      if (progressEl) {
        const scrollable = doc.scrollHeight - doc.clientHeight;
        const pct = scrollable > 0 ? (doc.scrollTop / scrollable) * 100 : 0;
        progressEl.style.width = `${Math.min(100, Math.max(0, pct))}%`;
      }
      if (navbarEl) {
        navbarEl.classList.toggle("scrolled", window.scrollY > 40);
      }
    };
    window.addEventListener("scroll", updateScroll, { passive: true });
    updateScroll();

    observeRevealElements(
      document.querySelectorAll(".section-header, .cinema-frame, .configurator-shell, .waitlist-box, .pillar-card, .fit-engine-grid")
    );
  }

  /* ---------- Interactive Silver Cursor Spotlight ---------- */
  function initCursorSpotlight() {
    document.addEventListener(
      "pointermove",
      (e) => {
        const target = e.target.closest(".product-card, .pillar-card, .config-stage");
        if (!target) return;
        const rect = target.getBoundingClientRect();
        target.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        target.style.setProperty("--my", `${e.clientY - rect.top}px`);
      },
      { passive: true }
    );
  }

  /* ---------- Atelier Campaign Film & Video Player ---------- */
  function initCampaignFilm() {
    const frame = document.getElementById("cinemaFrame");
    const canvas = document.getElementById("campaignFilmCanvas");
    const video = document.getElementById("campaignVideo");
    const playBtn = document.getElementById("filmPlayBtn");
    const progressFill = document.getElementById("cinemaProgressFill");
    const chapterLabel = document.getElementById("cinemaChapterLabel");
    const chapterBtns = document.querySelectorAll(".chapter-btn");
    const fileInput = document.getElementById("videoFileInput");
    const resetBtn = document.getElementById("filmResetBtn");
    const fsBtn = document.getElementById("filmFullscreenBtn");

    if (!frame || !canvas) return;
    const ctx = canvas.getContext("2d");

    const chapters = [
      { title: "CHAPTER 01 // STILLNESS", headline: "SERIES 01 // SILENCE", sub: "ENGINEERED FOR CALM PROPORTIONS" },
      { title: "CHAPTER 02 // DRAPE", headline: "260–440 GSM", sub: "ARCHITECTURAL WEIGHT · ZERO NOISE" },
      { title: "CHAPTER 03 // PRESENCE", headline: "CALM MIND · BEST FORM", sub: "ELEVEN FLAGSHIP COLLECTION" }
    ];

    let isPlaying = true;
    let usingVideo = false;
    let elapsed = 0;
    const loopDuration = 18; // seconds across 3 chapters
    let lastTs = performance.now();
    let customObjectUrl = null;

    // Seed floating obsidian/silver dust motes
    const motes = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 1.8,
      vx: (Math.random() - 0.5) * 0.014,
      vy: -0.008 - Math.random() * 0.018,
      alpha: 0.14 + Math.random() * 0.45
    }));

    function resizeCanvas() {
      const rect = frame.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(640, Math.floor(rect.width * dpr));
      canvas.height = Math.max(360, Math.floor(rect.height * dpr));
    }
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    // Activate native <video> if ./assets/campaign.mp4 exists and loads
    if (video) {
      video.addEventListener("loadeddata", () => {
        usingVideo = true;
        frame.classList.add("has-video");
      });
      video.addEventListener("error", () => {
        usingVideo = false;
        frame.classList.remove("has-video");
      });
    }

    function updateChapterUI(idx) {
      chapterLabel.textContent = chapters[idx].title;
      chapterBtns.forEach((btn, i) => btn.classList.toggle("active", i === idx));
    }

    chapterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.chapter) || 0;
        if (usingVideo && video && video.duration) {
          video.currentTime = (idx / chapters.length) * video.duration;
        } else {
          elapsed = (idx / chapters.length) * loopDuration + 0.05;
        }
        updateChapterUI(idx);
      });
    });

    playBtn.addEventListener("click", () => {
      isPlaying = !isPlaying;
      playBtn.textContent = isPlaying ? "❚❚ Pause" : "▶ Play";
      if (usingVideo && video) {
        if (isPlaying) video.play();
        else video.pause();
      }
    });

    if (fileInput && video) {
      fileInput.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (customObjectUrl) URL.revokeObjectURL(customObjectUrl);
        customObjectUrl = URL.createObjectURL(file);
        video.src = customObjectUrl;
        video.load();
        video.play().catch(() => {});
        usingVideo = true;
        isPlaying = true;
        playBtn.textContent = "❚❚ Pause";
        frame.classList.add("has-video");
        resetBtn.style.display = "inline-flex";
        showToast(`Playing ${file.name} in Cinema Stage`);
      });
    }

    if (resetBtn && video) {
      resetBtn.addEventListener("click", () => {
        usingVideo = false;
        frame.classList.remove("has-video");
        video.pause();
        video.removeAttribute("src");
        resetBtn.style.display = "none";
        isPlaying = true;
        playBtn.textContent = "❚❚ Pause";
        showToast("Switched back to Series 01 Atelier Reel");
      });
    }

    if (fsBtn) {
      fsBtn.addEventListener("click", () => {
        if (!document.fullscreenElement) {
          frame.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.();
        }
      });
    }

    function drawAtelierReel(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (usingVideo && video && video.duration) {
        const pct = (video.currentTime / video.duration) * 100;
        progressFill.style.width = `${pct}%`;
        const idx = Math.min(2, Math.floor((video.currentTime / video.duration) * 3));
        updateChapterUI(idx);
      } else {
        if (isPlaying) {
          elapsed = (elapsed + dt) % loopDuration;
        }
        const pct = (elapsed / loopDuration) * 100;
        progressFill.style.width = `${pct}%`;
        const chapterIdx = Math.min(2, Math.floor((elapsed / loopDuration) * 3));
        const localProgress = ((elapsed / loopDuration) * 3) % 1;
        updateChapterUI(chapterIdx);

        const w = canvas.width;
        const h = canvas.height;
        const t = now * 0.001;

        // Deep Obsidian Atelier Background
        const bg = ctx.createRadialGradient(
          w * (0.5 + 0.08 * Math.sin(t * 0.35)),
          h * 0.45,
          w * 0.05,
          w * 0.5,
          h * 0.5,
          w * 0.72
        );
        bg.addColorStop(0, "#1c202c");
        bg.addColorStop(0.55, "#0d0f15");
        bg.addColorStop(1, "#050608");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Flowing Silk / Heavyweight Fabric Drape Waves
        for (let layer = 0; layer < 5; layer++) {
          ctx.beginPath();
          const baseY = h * (0.38 + layer * 0.09);
          const amp = h * (0.045 + layer * 0.008);
          for (let x = 0; x <= w; x += Math.max(12, Math.floor(w / 60))) {
            const nx = x / w;
            const y =
              baseY +
              Math.sin(nx * 4.5 + t * (0.55 + layer * 0.12) + layer) * amp +
              Math.cos(nx * 2.2 - t * 0.35) * (amp * 0.45);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = `rgba(216, 222, 233, ${0.06 + layer * 0.025})`;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        // Architectural Twin Silver Seams & Diagonal Slash Light
        const cx = w * 0.5;
        const seamGap = w * 0.026;
        const barH = h * 0.36;
        const barTop = h * 0.24;
        const barW = Math.max(4, w * 0.0055);

        const glow = ctx.createLinearGradient(0, barTop, 0, barTop + barH);
        glow.addColorStop(0, "rgba(228, 232, 239, 0.15)");
        glow.addColorStop(0.5, "rgba(255, 255, 255, 0.85)");
        glow.addColorStop(1, "rgba(228, 232, 239, 0.15)");

        ctx.save();
        ctx.fillStyle = glow;
        ctx.shadowColor = "rgba(228, 232, 239, 0.35)";
        ctx.shadowBlur = 18;
        ctx.fillRect(cx - seamGap - barW / 2, barTop, barW, barH);
        ctx.fillRect(cx + seamGap - barW / 2, barTop, barW, barH);

        // Diagonal architectural silver cut beam
        const sweep = 0.5 + 0.5 * Math.sin(t * 0.7);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 + sweep * 0.45})`;
        ctx.lineWidth = Math.max(2, w * 0.0028);
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.055, barTop + barH * 0.72);
        ctx.lineTo(cx + w * 0.055, barTop + barH * 0.28);
        ctx.stroke();
        ctx.restore();

        // Floating Brushed-Silver Dust Motes
        motes.forEach((m) => {
          if (isPlaying) {
            m.x = (m.x + m.vx + 1) % 1;
            m.y = (m.y + m.vy + 1) % 1;
          }
          ctx.beginPath();
          ctx.arc(m.x * w, m.y * h, m.r * (w / 1100), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(228, 232, 239, ${m.alpha})`;
          ctx.fill();
        });

        // Kinetic Chapter Typography with Smooth Cross-Fade
        const fadeIn = Math.min(1, localProgress * 5);
        const fadeOut = Math.min(1, (1 - localProgress) * 5);
        const textAlpha = Math.min(fadeIn, fadeOut);
        const slideOffset = (1 - fadeIn) * 14;
        const ch = chapters[chapterIdx];

        ctx.save();
        ctx.textAlign = "center";
        ctx.fillStyle = `rgba(245, 247, 250, ${0.94 * textAlpha})`;
        ctx.font = `600 ${Math.round(w * 0.032)}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.fillText(ch.headline, cx, h * 0.72 + slideOffset);

        ctx.fillStyle = `rgba(180, 188, 201, ${0.8 * textAlpha})`;
        ctx.font = `500 ${Math.round(w * 0.0115)}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.fillText(ch.sub, cx, h * 0.78 + slideOffset);
        ctx.restore();
      }

      requestAnimationFrame(drawAtelierReel);
    }

    requestAnimationFrame(drawAtelierReel);
  }

  /* ---------- Opening Atelier Curtain Controls ---------- */
  function initIntroCurtain() {
    const curtain = document.getElementById("introCurtain");
    const skipBtn = document.getElementById("curtainSkipBtn");
    if (!curtain) return;

    const finishCurtain = (skipped) => {
      if (skipped) {
        document.body.classList.add("curtain-skipped");
      }
      curtain.classList.add("is-done");
    };

    const autoTimer = setTimeout(() => finishCurtain(false), 7750);

    if (skipBtn) {
      skipBtn.addEventListener("click", () => {
        clearTimeout(autoTimer);
        finishCurtain(true);
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !curtain.classList.contains("is-done")) {
        clearTimeout(autoTimer);
        finishCurtain(true);
      }
    });
  }

  // Initial Boot
  initIntroCurtain();
  renderConfigurator();
  renderGrid();
  renderBag();
  computeRecommendedSize();
  initScrollMotion();
  initCursorSpotlight();
  initCampaignFilm();
})();
