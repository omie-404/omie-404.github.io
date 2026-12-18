(() => {
  "use strict";

  const GITHUB_USER = "omie-404";
  const TOTAL_SHARES = 10000;
  const STORAGE_KEY = "omie404_lab_state_v1";

  // Fallback projects if offline or before repos are created
  const FALLBACK_ARTIFACTS = [
    {
      name: "omie-404.github.io",
      description: "404 Glitch Lab & interactive Soulbound / Fractional Ownership playground.",
      html_url: `https://github.com/${GITHUB_USER}/${GITHUB_USER}.github.io`,
      language: "HTML/JS/Solidity"
    },
    {
      name: "soulbound-fractions-lab",
      description: "Starter ERC-5192 non-transferable badge + SBT-gated fractional vault contracts.",
      html_url: `https://github.com/${GITHUB_USER}`,
      language: "Solidity"
    }
  ];

  // Inline fallback of starter contract so file:// double-click works even without a local server
  const FALLBACK_SOLIDITY = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Minimal Soulbound Visitor Badge (ERC-5192 style)
/// @notice Non-transferable badge: minting & burning work, transfers revert.
contract SoulboundVisitorBadge {
    string public name = "Omie-404 Witness Badge";
    string public symbol = "OMIE-SBT";
    address public owner;
    uint256 public nextTokenId = 1;

    mapping(uint256 => address) private _owners;
    mapping(address => uint256) public balanceOf;

    error SoulboundTransferLocked();
    error NotTokenOwner();

    event Locked(uint256 tokenId);
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);

    constructor() { owner = msg.sender; }

    function locked(uint256 tokenId) external view returns (bool) {
        require(_owners[tokenId] != address(0), "Nonexistent token");
        return true; // Always soulbound!
    }

    function mintVisitorBadge() external returns (uint256 tokenId) {
        require(balanceOf[msg.sender] == 0, "Already soulbound here");
        tokenId = nextTokenId++;
        _owners[tokenId] = msg.sender;
        balanceOf[msg.sender] = 1;
        emit Transfer(address(0), msg.sender, tokenId);
        emit Locked(tokenId);
    }

    function burn(uint256 tokenId) external {
        if (_owners[tokenId] != msg.sender) revert NotTokenOwner();
        delete _owners[tokenId];
        balanceOf[msg.sender] = 0;
        emit Transfer(msg.sender, address(0), tokenId);
    }

    function transferFrom(address, address, uint256) external pure {
        revert SoulboundTransferLocked();
    }
}`;

  const defaultState = {
    visitorBadge: null, // { id, seed, mintedAt }
    userShares: 0,
    sbtGateEnabled: true,
    mode: "normal"
  };

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      return { ...defaultState, ...JSON.parse(raw) };
    } catch {
      return { ...defaultState };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota / private mode restrictions
    }
  }

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  // 1. Caffeine ticker (quirky live telemetry)
  let caffeineMg = 404.0;
  setInterval(() => {
    caffeineMg += (Math.random() - 0.35) * 0.42;
    if (caffeineMg < 200) caffeineMg = 404.0;
    const el = $("caffeine-ticker");
    if (el) el.textContent = `${caffeineMg.toFixed(2)} mg`;
  }, 1800);

  // 2. Reality Mode switcher (normal / unhinged / bsod)
  const modeButtons = document.querySelectorAll("[data-set-mode]");
  function setRealityMode(mode) {
    if (mode === "bsod") {
      $("bsod-overlay").classList.remove("hidden");
      return;
    }
    state.mode = mode;
    document.body.setAttribute("data-mode", mode);
    modeButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.setMode === mode);
    });
    saveState();
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => setRealityMode(btn.dataset.setMode));
  });

  $("btn-exit-bsod").addEventListener("click", () => {
    $("bsod-overlay").classList.add("hidden");
    setRealityMode("normal");
  });

  setRealityMode(state.mode === "unhinged" ? "unhinged" : "normal");

  // 3. Learn drawer ("? HOW FRACTIONS WORK")
  document.querySelectorAll("[data-explain]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = $(`explain-${btn.dataset.explain}`);
      if (!target) return;
      const isHidden = target.classList.toggle("hidden");
      btn.setAttribute("aria-expanded", String(!isHidden));
    });
  });

  // 4. Render Fractional Ownership Cap Table & Controls
  function getCapDistribution() {
    const coffeeCartel = 4200;
    const unfinishedQuests = 2800;
    const browserTabs = 1500;
    const user = Math.min(state.userShares, 1500);
    const publicPool = TOTAL_SHARES - coffeeCartel - unfinishedQuests - browserTabs - user;
    return [
      { label: "Coffee Cartel", shares: coffeeCartel, color: "#ff2a6d" },
      { label: "Side Quests", shares: unfinishedQuests, color: "#ffb800" },
      { label: "Open Tabs", shares: browserTabs, color: "#7c5cff" },
      { label: "Public Pool", shares: publicPool, color: "#28334d" },
      { label: "You", shares: user, color: "#a3ff12" }
    ];
  }

  function renderFractionalVault() {
    const dist = getCapDistribution();
    const bar = $("cap-bar");
    const legend = $("cap-legend");
    bar.innerHTML = "";
    legend.innerHTML = "";

    dist.forEach((seg) => {
      const pct = ((seg.shares / TOTAL_SHARES) * 100).toFixed(2);
      if (seg.shares > 0) {
        const div = document.createElement("div");
        div.className = "cap-segment";
        div.style.width = `${pct}%`;
        div.style.background = seg.color;
        div.title = `${seg.label}: ${seg.shares} $OMIE (${pct}%)`;
        bar.appendChild(div);
      }

      const item = document.createElement("span");
      item.className = "legend-item";
      item.innerHTML = `<span class="legend-swatch" style="background:${seg.color}"></span>${seg.label}: ${pct}%`;
      legend.appendChild(item);
    });

    const userPct = ((state.userShares / TOTAL_SHARES) * 100).toFixed(2);
    const readout = $("your-shares-readout");
    if (readout) {
      readout.textContent = `${state.userShares} $OMIE (${userPct}%)`;
    }

    const gateToggle = $("toggle-sbt-gate");
    gateToggle.checked = state.sbtGateEnabled;
    const gateText = $("gate-status-text");
    if (state.sbtGateEnabled) {
      gateText.textContent = "ACTIVE (Requires Visitor SBT)";
      gateText.className = "lime";
    } else {
      gateText.textContent = "BYPASSED (Permissionless ERC-20)";
      gateText.className = "crimson";
    }
  }

  const slider = $("share-slider");
  slider.addEventListener("input", () => {
    const val = Number(slider.value);
    $("slider-val").textContent = val;
    $("slider-pct").textContent = ((val / TOTAL_SHARES) * 100).toFixed(2) + "%";
  });

  $("toggle-sbt-gate").addEventListener("change", (e) => {
    state.sbtGateEnabled = e.target.checked;
    saveState();
    renderFractionalVault();
    $("fraction-console").innerHTML = state.sbtGateEnabled
      ? `<span class="lime">✓ SBT Transfer Gate enabled: only Soulbound Badge holders can receive $OMIE shares.</span>`
      : `<span class="muted">// SBT Gate disabled: anyone can acquire shares without verification.</span>`;
  });

  $("btn-claim-shares").addEventListener("click", () => {
    const amount = Number(slider.value);
    if (state.sbtGateEnabled && !state.visitorBadge) {
      const msg = "ERR_SBT_GATE_BLOCKED: Transfer reverted! Recipient holds 0 Soulbound Visitor Badges. Mint your SBT first.";
      $("fraction-console").innerHTML = `<span class="crimson">✖ ${msg}</span>`;
      logCLI(`> acquireShares(${amount}) => REVERTED: ${msg}`, "crimson");
      return;
    }

    const nextTotal = Math.min(1500, state.userShares + amount);
    const added = nextTotal - state.userShares;
    if (added <= 0) {
      $("fraction-console").innerHTML = `<span class="cyan">// Public pool exhausted (max 1,500 $OMIE claimable in sim).</span>`;
      return;
    }

    state.userShares = nextTotal;
    saveState();
    renderFractionalVault();
    const pct = ((state.userShares / TOTAL_SHARES) * 100).toFixed(2);
    $("fraction-console").innerHTML = `<span class="lime">✓ Acquired +${added} $OMIE! You now hold ${state.userShares} $OMIE (${pct}% of Omie's weekend focus).</span>`;
    logCLI(`> acquireShares(${added}) => OK. Balance: ${state.userShares} $OMIE (${pct}%)`, "lime");
  });

  $("btn-claim-yield").addEventListener("click", () => {
    if (state.userShares === 0) {
      $("fraction-console").innerHTML = `<span class="crimson">✖ Nothing to claim: you hold 0 $OMIE shares.</span>`;
      return;
    }
    const pct = ((state.userShares / TOTAL_SHARES) * 100).toFixed(2);
    const yields = [
      `1 chaotic commit message + ${pct}% of a midnight bug fix`,
      `${pct}% voting power on whether to rename variables to 'foo404'`,
      `pro-rata entitlement to 1 half-drunk iced coffee & 2 Solidity notes`
    ];
    const pick = yields[Math.floor(Math.random() * yields.length)];
    $("fraction-console").innerHTML = `<span class="cyan">⚡ Pro-rata dividend claimed (${pct}%): ${pick}.</span>`;
    logCLI(`> claimYield() => Dispatched ${pick}`, "cyan");
  });

  $("btn-reset-vault").addEventListener("click", () => {
    state.userShares = 0;
    saveState();
    renderFractionalVault();
    $("fraction-console").innerHTML = `<span class="muted">// Vault reset. Public float restored to 1,500 $OMIE.</span>`;
  });

  // 6. Soulbound Visitor Badge Minting / Sigil Generator
  function generateSigilSVG(seed) {
    const colors = ["#a3ff12", "#00f0ff", "#ff2a6d", "#ffb800"];
    const c1 = colors[seed % colors.length];
    const c2 = colors[(seed + 1) % colors.length];
    let cells = "";
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 3; x++) {
        const bit = ((seed >> (y * 3 + x)) & 1) === 1;
        if (bit) {
          cells += `<rect x="${11 + x * 10}" y="${11 + y * 10}" width="8" height="8" fill="${c1}" rx="1"/>`;
          if (x !== 2) {
            cells += `<rect x="${11 + (4 - x) * 10}" y="${11 + y * 10}" width="8" height="8" fill="${c2}" rx="1"/>`;
          }
        }
      }
    }
    return `<svg width="64" height="64" viewBox="0 0 70 70" xmlns="http://www.w3.org/2000/svg">${cells}</svg>`;
  }

  function renderVisitorBadge() {
    const section = $("visitor-badge-section");
    const countEl = $("bound-souls-count");
    const mintBtn = $("btn-mint-visitor");

    if (state.visitorBadge) {
      section.classList.remove("hidden");
      $("visitor-sigil").innerHTML = generateSigilSVG(state.visitorBadge.seed);
      $("visitor-badge-title").textContent = `SBT #404-${String(state.visitorBadge.id).padStart(4, "0")} // Witness of the Void`;
      $("visitor-badge-meta").textContent = `Bound at ${state.visitorBadge.mintedAt} · Transferable: FALSE · SBT Gate Status: PASSED`;
      countEl.textContent = "2 (You + omie-404)";
      mintBtn.textContent = "✓ Soulbound Badge Active";
    } else {
      section.classList.add("hidden");
      countEl.textContent = "1 (omie-404)";
      mintBtn.textContent = "⚡ Mint Soulbound Visitor Badge";
    }
  }

  function mintVisitorBadge() {
    if (state.visitorBadge) {
      logCLI(`> mintVisitorBadge() => Already bound (#404-${state.visitorBadge.id}).`, "cyan");
      $("visitor-badge-section").scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }
    const seed = Math.floor(10000 + Math.random() * 89999);
    const id = (seed % 899) + 100;
    state.visitorBadge = {
      id,
      seed,
      mintedAt: new Date().toLocaleTimeString()
    };
    saveState();
    renderVisitorBadge();
    logCLI(`> mintVisitorBadge() => Minted SBT #404-${id}. Locked = true. SBT Gate unlocked!`, "lime");
    $("visitor-badge-section").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function burnVisitorBadge() {
    if (!state.visitorBadge) return;
    const oldId = state.visitorBadge.id;
    state.visitorBadge = null;
    saveState();
    renderVisitorBadge();
    logCLI(`> burn(${oldId}) => Soulbound badge destroyed. SBT Gate locked again.`, "crimson");
  }

  $("btn-mint-visitor").addEventListener("click", mintVisitorBadge);
  $("btn-burn-badge").addEventListener("click", burnVisitorBadge);

  // 7. Interactive CLI Terminal
  const cliOutput = $("cli-output");
  function logCLI(text, tone = "") {
    const line = document.createElement("div");
    line.className = `cli-line ${tone}`;
    line.textContent = text;
    cliOutput.appendChild(line);
    cliOutput.scrollTop = cliOutput.scrollHeight;
  }

  function runCommand(rawCmd) {
    const cmd = rawCmd.trim().toLowerCase();
    if (!cmd) return;
    logCLI(`visitor@omie-404:~$ ${rawCmd}`, "muted");

    switch (cmd) {
      case "help":
        logCLI("Commands: help | whoami | mint | burn | fractions | gate | solidity | unhinged | 404 | clear", "cyan");
        break;
      case "whoami":
        logCLI(
          state.visitorBadge
            ? `Witness #404-${state.visitorBadge.id} (SBT verified) · Shares: ${state.userShares} $OMIE`
            : "Unverified Wanderer (0 SBTs). Run 'mint' to bind a Soulbound Visitor Badge."
        );
        break;
      case "mint":
        mintVisitorBadge();
        break;
      case "burn":
        burnVisitorBadge();
        break;
      case "fractions":
        logCLI(`Your stake: ${state.userShares}/${TOTAL_SHARES} $OMIE (${((state.userShares / TOTAL_SHARES) * 100).toFixed(2)}%).`);
        break;
      case "gate":
        state.sbtGateEnabled = !state.sbtGateEnabled;
        saveState();
        renderFractionalVault();
        logCLI(`SBT Transfer Gate toggled => ${state.sbtGateEnabled ? "ACTIVE" : "BYPASSED"}`, "lime");
        break;
      case "solidity":
        openSolidityModal();
        break;
      case "unhinged":
        setRealityMode(state.mode === "unhinged" ? "normal" : "unhinged");
        logCLI(`Reality mode => ${state.mode.toUpperCase()}`, "crimson");
        break;
      case "404":
        logCLI("ERROR 404: Serious developer portfolio not found. Redirecting to chaos...", "crimson");
        setRealityMode("bsod");
        break;
      case "clear":
        cliOutput.innerHTML = "";
        break;
      default:
        logCLI(`zsh: command not found: '${cmd}'. Type 'help' for available commands.`, "crimson");
    }
  }

  $("cli-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("cli-input");
    runCommand(input.value);
    input.value = "";
  });

  document.querySelectorAll("[data-cmd]").forEach((chip) => {
    chip.addEventListener("click", () => runCommand(chip.dataset.cmd));
  });

  // Boot message in CLI
  logCLI("OMIE-404 GLITCH KERNEL v4.04 booted.", "lime");
  logCLI("Type 'help' or click a command chip above to inspect SBTs & Fractional Vault.", "muted");

  // 8. Solidity Contract Modal
  let cachedSolidity = FALLBACK_SOLIDITY;
  async function openSolidityModal() {
    $("solidity-modal").classList.remove("hidden");
    $("solidity-code-preview").textContent = cachedSolidity;
    try {
      const res = await fetch("contracts/Soulbound404AndFractions.sol");
      if (res.ok) {
        cachedSolidity = await res.text();
        $("solidity-code-preview").textContent = cachedSolidity;
      }
    } catch {
      // Keep fallback when opened locally via file://
    }
  }

  $("btn-open-solidity").addEventListener("click", openSolidityModal);
  $("btn-close-solidity").addEventListener("click", () => $("solidity-modal").classList.add("hidden"));
  $("solidity-modal").addEventListener("click", (e) => {
    if (e.target === $("solidity-modal")) $("solidity-modal").classList.add("hidden");
  });

  $("btn-copy-solidity").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(cachedSolidity);
      $("copy-feedback").textContent = "✓ Copied to clipboard!";
      setTimeout(() => { $("copy-feedback").textContent = ""; }, 2200);
    } catch {
      $("copy-feedback").textContent = "Select & copy from code box above.";
    }
  });

  // 9. Live GitHub Profile & Repo Sync (graceful offline fallback)
  function renderRepos(repos, sourceLabel) {
    const list = $("repo-list");
    $("repo-source-tag").textContent = sourceLabel;
    list.innerHTML = "";

    if (!repos || repos.length === 0) {
      repos = FALLBACK_ARTIFACTS;
    }

    repos.forEach((repo) => {
      const a = document.createElement("a");
      a.className = "repo-item";
      a.href = repo.html_url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.innerHTML = `
        <div class="repo-head">
          <span>${repo.name}</span>
          <span class="mono small cyan">${repo.language || "VOID"}</span>
        </div>
        <p class="repo-desc">${repo.description || "No description found in sector 404."}</p>
      `;
      list.appendChild(a);
    });
  }

  async function syncGitHubProfile() {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);

      const [userRes, reposRes] = await Promise.all([
        fetch(`https://api.github.com/users/${GITHUB_USER}`, { signal: controller.signal }),
        fetch(`https://api.github.com/users/${GITHUB_USER}/repos?sort=updated&per_page=4`, { signal: controller.signal })
      ]);
      clearTimeout(timer);

      if (userRes.ok) {
        const user = await userRes.json();
        $("gh-repos-count").textContent = user.public_repos ?? "0";
        if (user.avatar_url) {
          const img = $("gh-avatar");
          img.src = user.avatar_url;
          img.classList.remove("hidden");
          $("ascii-avatar").classList.add("hidden");
        }
        if (user.bio) {
          $("gh-bio").textContent = user.bio;
        }
      }

      if (reposRes.ok) {
        const repos = await reposRes.json();
        renderRepos(repos, repos.length ? "LIVE GITHUB API" : "VOID FALLBACK");
      } else {
        renderRepos(FALLBACK_ARTIFACTS, "VOID FALLBACK");
      }
    } catch {
      $("gh-repos-count").textContent = "404?";
      renderRepos(FALLBACK_ARTIFACTS, "OFFLINE / FALLBACK");
    }
  }

  // Initial render
  renderFractionalVault();
  renderVisitorBadge();
  syncGitHubProfile();
})();
