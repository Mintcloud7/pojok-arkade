// Utilitas tampilan DOM Hub Laptop: QR, ilustrasi SVG game, kartu menu, strip pemain, skor, dan overlay.
const RANK_BADGES = ['1', '2', '3', '4'];

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function renderQrInto(container, url) {
  if (!container) return;
  if (typeof window.qrcode !== 'function') {
    container.innerHTML = '<div class="qr-fallback">QR tidak termuat (offline). Buka tautan atau ketik kode ruangan di HP.</div>';
    return;
  }
  try {
    const qr = window.qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const count = qr.getModuleCount();
    const quiet = 3;
    const size = count + quiet * 2;
    let d = '';
    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (qr.isDark(r, c)) {
          d += `M${c + quiet},${r + quiet}h1v1h-1z`;
        }
      }
    }
    container.innerHTML = `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Kode QR kontroler ${escapeHtml(url)}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#FFF8E8"/><path d="${d}" fill="#1C2730"/></svg>`;
  } catch {
    container.innerHTML = '<div class="qr-fallback">Gagal membuat QR. Buka tautan kontroler di HP.</div>';
  }
}

export function getGameSvgIllustration(gameId, _accent) {
  if (gameId === 'neon-arena') {
    return `
      <svg class="game-art" viewBox="0 0 220 120" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="212" height="112" rx="10" fill="#18364A" stroke="#1C2730" stroke-width="3"/>
        <circle cx="110" cy="60" r="40" fill="#1F455C" stroke="#5A89A8" stroke-width="2" stroke-dasharray="6 5"/>
        <circle cx="42" cy="24" r="3" fill="#FFF8E8" fill-opacity="0.5"/>
        <circle cx="176" cy="96" r="3" fill="#FFF8E8" fill-opacity="0.5"/>
        <path d="M52 64L100 42L90 64L100 86Z" fill="#FF5A5F" stroke="#FFF8E8" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M168 56L120 34L130 56L120 78Z" fill="#3AA8FF" stroke="#FFF8E8" stroke-width="2.5" stroke-linejoin="round"/>
        <rect x="103" y="57" width="18" height="6" rx="3" fill="#FFD03B"/>
        <polygon points="110,16 118,26 110,36 102,26" fill="#FFD03B" stroke="#1C2730" stroke-width="2"/>
      </svg>`;
  }
  if (gameId === 'neon-drift') {
    return `
      <svg class="game-art" viewBox="0 0 220 120" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="212" height="112" rx="10" fill="#F4C07A" stroke="#1C2730" stroke-width="3"/>
        <path d="M4 96C58 92 104 72 146 52C176 38 196 30 216 26V116H4V96Z" fill="#E89A4B"/>
        <path d="M12 106C62 96 106 78 148 58C178 44 198 38 214 35" stroke="#C82834" stroke-width="28" stroke-linecap="round"/>
        <path d="M12 106C62 96 106 78 148 58C178 44 198 38 214 35" stroke="#2D3A45" stroke-width="22" stroke-linecap="round"/>
        <path d="M18 104C66 94 108 77 148 58C178 44 196 38 210 36" stroke="#FFF8E8" stroke-width="2.5" stroke-dasharray="8 8"/>
        <g transform="translate(114 60) rotate(-18)">
          <rect x="-32" y="-14" width="64" height="28" rx="7" fill="#E65127" stroke="#1C2730" stroke-width="2.5"/>
          <rect x="-10" y="-9" width="22" height="18" rx="4" fill="#FFF8E8" stroke="#1C2730" stroke-width="2"/>
          <rect x="-30" y="-3" width="60" height="6" fill="#FFD03B"/>
          <path d="M-44 -7L-35 -7M-46 7L-35 7" stroke="#FFF8E8" stroke-width="3" stroke-linecap="round"/>
        </g>
      </svg>`;
  }
  if (gameId === 'bara-tirta') {
    return `
      <svg class="game-art" viewBox="0 0 220 120" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="212" height="112" rx="10" fill="#F2DFBA" stroke="#1C2730" stroke-width="3"/>
        <rect x="4" y="92" width="212" height="24" fill="#7A5B3E"/>
        <rect x="4" y="90" width="212" height="7" fill="#5E8E43"/>
        <rect x="42" y="38" width="38" height="54" rx="14" fill="#8C270B" stroke="#1C2730" stroke-width="2.5"/>
        <rect x="140" y="38" width="38" height="54" rx="14" fill="#104978" stroke="#1C2730" stroke-width="2.5"/>
        <circle cx="86" cy="70" r="16" fill="#E65124" stroke="#1C2730" stroke-width="2.5"/>
        <circle cx="134" cy="70" r="16" fill="#2A86C8" stroke="#1C2730" stroke-width="2.5"/>
        <polygon points="110,18 119,30 110,42 101,30" fill="#FFD166" stroke="#1C2730" stroke-width="2.5"/>
      </svg>`;
  }
  if (gameId === 'dapur-kilat') {
    return `
      <svg class="game-art" viewBox="0 0 220 120" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="212" height="112" rx="10" fill="#F6ECD9" stroke="#1C2730" stroke-width="3"/>
        <rect x="14" y="14" width="192" height="24" rx="5" fill="#C9955B" stroke="#1C2730" stroke-width="2.5"/>
        <rect x="26" y="18" width="44" height="16" rx="3" fill="#E8D5B2" stroke="#1C2730" stroke-width="1.8"/>
        <circle cx="40" cy="26" r="5" fill="#2E8B57"/>
        <circle cx="54" cy="26" r="4.5" fill="#D62828"/>
        <circle cx="106" cy="26" r="10" fill="#3A4652" stroke="#1C2730" stroke-width="2"/>
        <circle cx="106" cy="26" r="6" fill="#E85D2A"/>
        <circle cx="146" cy="26" r="10" fill="#FFFFFF" stroke="#475569" stroke-width="2"/>
        <circle cx="146" cy="26" r="6" fill="#2E8B57"/>
        <rect x="172" y="17" width="26" height="18" rx="4" fill="#F4B41A" stroke="#1C2730" stroke-width="2"/>
        <circle cx="64" cy="78" r="17" fill="#FF5A5F" stroke="#1C2730" stroke-width="2.5"/>
        <circle cx="64" cy="76" r="9.5" fill="#FFFDF8" stroke="#1C2730" stroke-width="2"/>
        <circle cx="156" cy="78" r="17" fill="#3AA8FF" stroke="#1C2730" stroke-width="2.5"/>
        <circle cx="156" cy="76" r="9.5" fill="#FFFDF8" stroke="#1C2730" stroke-width="2"/>
        <circle cx="110" cy="84" r="13" fill="#FFD03B" stroke="#1C2730" stroke-width="2.5"/>
        <circle cx="110" cy="82" r="7" fill="#FFFDF8" stroke="#1C2730" stroke-width="1.8"/>
      </svg>`;
  }
  if (gameId === 'lantai-lava') {
    return `
      <svg class="game-art" viewBox="0 0 220 120" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="212" height="112" rx="10" fill="#273545" stroke="#1C2730" stroke-width="3"/>
        <path d="M4 94 Q32 87 60 94 T116 94 T172 94 T216 94 V116 H4 Z" fill="#E84418"/>
        <path d="M4 94 Q32 87 60 94 T116 94 T172 94 T216 94" stroke="#FFBE3B" stroke-width="3.5" fill="none"/>
        <rect x="24" y="66" width="52" height="14" rx="4" fill="#B57B43" stroke="#1C2730" stroke-width="2.2"/>
        <rect x="84" y="44" width="60" height="16" rx="5" fill="#C84B31" stroke="#1C2730" stroke-width="2.2"/>
        <rect x="150" y="62" width="46" height="14" rx="4" fill="#7D5A44" stroke="#1C2730" stroke-width="2.2"/>
        <circle cx="50" cy="52" r="11" fill="#FF5A5F" stroke="#1C2730" stroke-width="2.2"/>
        <circle cx="114" cy="28" r="12" fill="#3AA8FF" stroke="#1C2730" stroke-width="2.2"/>
        <circle cx="172" cy="48" r="11" fill="#3BD16F" stroke="#1C2730" stroke-width="2.2"/>
        <circle cx="114" cy="28" r="17" stroke="#38BDF8" stroke-width="2" stroke-dasharray="4 3"/>
      </svg>`;
  }
  if (gameId === 'kejar-labirin') {
    return `
      <svg class="game-art" viewBox="0 0 220 120" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="212" height="112" rx="10" fill="#F3EFE6" stroke="#1C2730" stroke-width="3"/>
        <rect x="4" y="4" width="212" height="12" fill="#1E293B"/>
        <rect x="4" y="104" width="212" height="12" fill="#1E293B"/>
        <rect x="4" y="4" width="14" height="112" fill="#1E293B"/>
        <rect x="202" y="4" width="14" height="112" fill="#1E293B"/>
        <rect x="40" y="30" width="52" height="14" rx="2" fill="#1E293B"/>
        <rect x="128" y="30" width="52" height="14" rx="2" fill="#1E293B"/>
        <rect x="40" y="76" width="52" height="14" rx="2" fill="#1E293B"/>
        <rect x="128" y="76" width="52" height="14" rx="2" fill="#1E293B"/>
        <rect x="102" y="16" width="16" height="28" rx="2" fill="#1E293B"/>
        <rect x="102" y="48" width="16" height="24" rx="3" fill="#0E7490"/>
        <path d="M107 55L113 60L107 65" stroke="#FEF08A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="102" y="76" width="16" height="28" rx="2" fill="#1E293B"/>
        <circle cx="52" cy="60" r="16" stroke="#FB7185" stroke-width="2.4" stroke-dasharray="4 3"/>
        <circle cx="52" cy="60" r="10.5" fill="#E11D48" stroke="#1C2730" stroke-width="2.2"/>
        <polygon points="52,37 57,44 47,44" fill="#E11D48" stroke="#1C2730" stroke-width="1.5"/>
        <circle cx="172" cy="60" r="10.5" fill="#3AA8FF" stroke="#1C2730" stroke-width="2.2"/>
        <circle cx="164" cy="24" r="9" fill="#3BD16F" stroke="#1C2730" stroke-width="2.2"/>
        <circle cx="72" cy="96" r="5.5" fill="#F59E0B" stroke="#1C2730" stroke-width="1.8"/>
      </svg>`;
  }
  if (gameId === 'ikan-makan') {
    return `
      <svg class="game-art" viewBox="0 0 220 120" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="212" height="112" rx="10" fill="#0284C7" stroke="#1C2730" stroke-width="3"/>
        <rect x="4" y="94" width="212" height="22" fill="#D6B88D"/>
        <circle cx="38" cy="28" r="5" fill="#E0F2FE" fill-opacity="0.7"/>
        <circle cx="182" cy="24" r="4" fill="#E0F2FE" fill-opacity="0.7"/>
        <path d="M174 96C166 76 176 62 170 48C184 62 182 80 184 96Z" fill="#22C55E" stroke="#1C2730" stroke-width="1.8"/>
        <polygon points="62,62 42,46 42,78" fill="#FF5A5F" stroke="#1C2730" stroke-width="2.2"/>
        <ellipse cx="88" cy="62" rx="28" ry="18" fill="#FF5A5F" stroke="#1C2730" stroke-width="2.4"/>
        <circle cx="102" cy="57" r="5" fill="#FFFFFF" stroke="#1C2730" stroke-width="1.5"/>
        <circle cx="104" cy="57" r="2.4" fill="#0F172A"/>
        <polygon points="140,42 130,34 130,50" fill="#FFD03B" stroke="#1C2730" stroke-width="1.8"/>
        <ellipse cx="152" cy="42" rx="13" ry="8" fill="#FFD03B" stroke="#1C2730" stroke-width="2"/>
        <circle cx="159" cy="40" r="2.6" fill="#FFFFFF"/>
        <circle cx="160" cy="40" r="1.2" fill="#0F172A"/>
        <polygon points="134,76 125,70 125,82" fill="#4ADE80" stroke="#1C2730" stroke-width="1.6"/>
        <ellipse cx="144" cy="76" rx="10" ry="6.5" fill="#4ADE80" stroke="#1C2730" stroke-width="1.8"/>
        <circle cx="149" cy="74" r="2.1" fill="#FFFFFF"/>
      </svg>`;
  }
  if (gameId === 'rantai-bersama') {
    return `
      <svg class="game-art" viewBox="0 0 220 120" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="212" height="112" rx="10" fill="#2A1C1B" stroke="#1C2730" stroke-width="3"/>
        <rect x="4" y="96" width="212" height="20" fill="#EC521B"/>
        <rect x="4" y="94" width="212" height="5" fill="#FFBE42"/>
        <rect x="28" y="66" width="54" height="14" rx="4" fill="#634334" stroke="#191110" stroke-width="2"/>
        <rect x="136" y="44" width="56" height="14" rx="4" fill="#634334" stroke="#191110" stroke-width="2"/>
        <path d="M58 54 Q110 74 162 32" stroke="#D8E0E8" stroke-width="4" stroke-dasharray="7 5" stroke-linecap="round"/>
        <circle cx="58" cy="52" r="13" fill="#FF5A5F" stroke="#191110" stroke-width="2.5"/>
        <circle cx="162" cy="30" r="13" fill="#3AA8FF" stroke="#191110" stroke-width="2.5"/>
        <circle cx="110" cy="60" r="12" fill="#FFD03B" stroke="#191110" stroke-width="2.5"/>
      </svg>`;
  }
  return `
    <svg class="game-art" viewBox="0 0 220 120" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="212" height="112" rx="10" fill="#1E293B" stroke="#1C2730" stroke-width="3"/>
      <circle cx="78" cy="60" r="18" fill="${escapeHtml(accent || '#F4B41A')}" stroke="#FFF8E8" stroke-width="2.5"/>
      <polygon points="122,42 154,60 122,78" fill="#FFF8E8"/>
    </svg>`;
}

export class HubUI {
  constructor(dom) {
    this.dom = dom;
    this.knownPlayerIds = new Set();
    this.marqueeLights = [];
    this.activeBaraChapter = 1;
    this.lastSyncedBaraLevelIdx = -1;
    this.lastMenuCatalogSig = '';
    this.lastMenuActiveIdx = -1;
    this.menuCardEls = [];
    this.menuDotEls = [];
    this.menuOnSelectGame = null;
    this.menuOnDotSelect = null;
  }

  renderLobbySlots(players, onKick) {
    const list = this.dom.lobbySlots;
    list.innerHTML = '';

    for (let i = 0; i < 4; i += 1) {
      const p = players[i];
      const li = document.createElement('li');
      li.className = `lobby-slot${p ? ' is-filled' : ''}${p && !p.connected ? ' is-offline' : ''}`;
      li.style.setProperty('--slot-accent', p ? p.color : '#5A7282');

      if (p) {
        const avatar = document.createElement('span');
        avatar.className = 'slot-avatar';
        avatar.textContent = getInitials(p.name);

        const meta = document.createElement('div');
        meta.className = 'slot-meta';

        const nameEl = document.createElement('strong');
        nameEl.className = 'slot-name';
        nameEl.textContent = p.name;

        const subEl = document.createElement('span');
        subEl.className = 'slot-sub';
        subEl.textContent = p.connected
          ? `Slot P${i + 1} (${p.colorName}) siap`
          : `Slot P${i + 1} terputus, bisa sambung ulang`;

        meta.append(nameEl, subEl);

        const actions = document.createElement('div');
        actions.className = 'slot-badges';

        if (p.isHost) {
          const hostTag = document.createElement('span');
          hostTag.className = 'badge badge-host';
          hostTag.textContent = 'KAPTEN';
          actions.appendChild(hostTag);
        }
        if (!p.connected) {
          const offTag = document.createElement('span');
          offTag.className = 'badge badge-offline';
          offTag.textContent = 'OFFLINE';
          actions.appendChild(offTag);

          const kickBtn = document.createElement('button');
          kickBtn.type = 'button';
          kickBtn.className = 'btn btn-danger btn-xs';
          kickBtn.textContent = 'Hapus';
          kickBtn.setAttribute('aria-label', `Keluarkan ${p.name}`);
          kickBtn.addEventListener('click', () => onKick(i));
          actions.appendChild(kickBtn);
        }

        li.append(avatar, meta, actions);
      } else {
        const avatar = document.createElement('span');
        avatar.className = 'slot-avatar is-empty';
        avatar.textContent = `P${i + 1}`;

        const meta = document.createElement('div');
        meta.className = 'slot-meta';

        const emptyTitle = document.createElement('strong');
        emptyTitle.className = 'slot-name is-empty';
        emptyTitle.textContent = `Slot P${i + 1} Kosong`;

        const subEl = document.createElement('span');
        subEl.className = 'slot-sub';
        subEl.textContent = 'Pindai QR atau masukkan kode ruangan di HP';

        meta.append(emptyTitle, subEl);
        li.append(avatar, meta);
      }

      list.appendChild(li);
    }
  }

  renderPlayerStrip(players) {
    const strip = this.dom.playerStrip;
    strip.innerHTML = '';

    const active = players.filter(Boolean);
    if (active.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'strip-empty';
      empty.textContent = 'Belum ada pemain bergabung. Pindai QR di atas dari browser HP.';
      strip.appendChild(empty);
      return;
    }

    const topScore = Math.max(0, ...active.map((p) => p.sessionScore || 0));

    for (const p of active) {
      const chip = document.createElement('div');
      const isNew = !this.knownPlayerIds.has(p.id);
      if (isNew) this.knownPlayerIds.add(p.id);

      chip.className = `player-chip${isNew ? ' is-popping' : ''}${p.connected ? '' : ' is-offline'}`;
      chip.style.setProperty('--chip-accent', p.color);

      const av = document.createElement('span');
      av.className = 'chip-avatar';
      av.textContent = getInitials(p.name);

      const info = document.createElement('div');
      info.className = 'chip-info';

      const topRow = document.createElement('div');
      topRow.className = 'chip-name-row';

      if (topScore > 0 && p.sessionScore === topScore) {
        const crown = document.createElement('span');
        crown.className = 'chip-crown';
        crown.setAttribute('aria-label', 'Pemimpin skor sesi');
        crown.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 18h18v2H3v-2zm0-2L5 7l5 4 2-6 2 6 5-4 2 9H3z"/></svg>';
        topRow.appendChild(crown);
      }

      const nameEl = document.createElement('span');
      nameEl.className = 'chip-name';
      nameEl.textContent = p.name;
      topRow.appendChild(nameEl);

      if (p.isHost) {
        const hTag = document.createElement('span');
        hTag.className = 'chip-host';
        hTag.textContent = 'KAPTEN';
        topRow.appendChild(hTag);
      }

      const ptsEl = document.createElement('span');
      ptsEl.className = 'chip-pts';
      ptsEl.textContent = `${p.sessionScore || 0} poin sesi`;

      info.append(topRow, ptsEl);
      chip.append(av, info);
      strip.appendChild(chip);
    }
  }

  centerMenuCard(idx, smooth = true) {
    const grid = this.dom.menuGrid;
    const card = this.menuCardEls[idx];
    if (!grid || !card) return;
    const maxScroll = Math.max(0, grid.scrollWidth - grid.clientWidth);
    const target = Math.max(0, Math.min(maxScroll, card.offsetLeft - (grid.clientWidth - card.offsetWidth) * 0.5));
    grid.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' });
  }

  scrollMenuBy(deltaPx) {
    const grid = this.dom.menuGrid;
    if (!grid) return;
    grid.scrollBy({ left: deltaPx, behavior: 'smooth' });
  }

  renderMenuCards(session, onSelectGame, idleIdx = null, onDotSelect = null) {
    const grid = this.dom.menuGrid;
    if (!grid) return;

    const connectedCount = session.players.filter((p) => p && p.connected).length;
    const rawIdx = idleIdx !== null ? idleIdx : session.highlightedGameIndex;
    const activeIdx = Math.max(0, Math.min(session.catalog.length - 1, Number(rawIdx) || 0));
    const activeGameDef = session.catalog[activeIdx] || session.catalog[0];

    this.menuOnSelectGame = onSelectGame;
    this.menuOnDotSelect = onDotSelect;

    if (activeGameDef && this.dom.menuHowtoCard) {
      this.dom.menuHowtoCard.style.setProperty('--howto-accent', activeGameDef.accent || '#145FA8');
      if (this.dom.menuHowtoGame) this.dom.menuHowtoGame.textContent = activeGameDef.name;
      if (this.dom.menuHowtoControls) this.dom.menuHowtoControls.textContent = activeGameDef.controlsSummary || '';
      if (this.dom.menuHowtoRules) this.dom.menuHowtoRules.textContent = activeGameDef.rulesSummary || '';
    }

    const catalogSig = session.catalog.map((g) => g.id).join('|');
    const firstRender = catalogSig !== this.lastMenuCatalogSig;

    if (firstRender) {
      this.lastMenuCatalogSig = catalogSig;
      grid.innerHTML = '';
      this.menuCardEls = [];
      this.menuDotEls = [];
      if (this.dom.menuCarouselDots) this.dom.menuCarouselDots.innerHTML = '';

      session.catalog.forEach((game, idx) => {
        const reqLabel = game.minPlayers === game.maxPlayers
          ? `${game.minPlayers} pemain`
          : `${game.minPlayers}-${game.maxPlayers} pemain`;

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'game-card';
        card.style.setProperty('--card-accent', game.accent);
        card.setAttribute('role', 'listitem');
        card.innerHTML = `
          <div class="card-top">
            <span class="card-req">${escapeHtml(reqLabel)}</span>
            <span class="card-rec"></span>
          </div>
          <div class="card-art-wrap">${getGameSvgIllustration(game.id, game.accent)}</div>
          <div class="card-body">
            <h3 class="card-title">${escapeHtml(game.name)}</h3>
            <p class="card-desc">${escapeHtml(game.tagline)}</p>
          </div>
          <div class="card-foot">
            <span class="card-status"></span>
          </div>
        `;
        card.addEventListener('click', () => {
          const meta = card._menuMeta;
          if (meta) this.menuOnSelectGame?.(meta.idx, meta.game, meta.playable);
        });
        grid.appendChild(card);
        this.menuCardEls.push(card);

        if (this.dom.menuCarouselDots) {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'menu-dot';
          dot.setAttribute('role', 'tab');
          dot.setAttribute('aria-label', `Pilih ${game.name}`);
          dot.innerHTML = '<span class="menu-dot-pip" aria-hidden="true"></span>';
          dot.addEventListener('click', () => this.menuOnDotSelect?.(idx));
          this.dom.menuCarouselDots.appendChild(dot);
          this.menuDotEls.push(dot);
        }
      });
    }

    session.catalog.forEach((game, idx) => {
      const meetsPlayers = connectedCount >= game.minPlayers;
      const playable = game.available && meetsPlayers;
      const isHighlighted = idx === activeIdx;

      let statusNote = '';
      if (!game.available) {
        statusNote = game.unavailableReason || 'Belum tersedia';
      } else if (!meetsPlayers) {
        statusNote = `Butuh minimal ${game.minPlayers} pemain (${connectedCount} terhubung)`;
      } else if (connectedCount === 1 && (game.id === 'neon-arena' || game.id === 'neon-drift')) {
        statusNote = 'Siap dimainkan (Solo + Bot)';
      } else if (game.id === 'bara-tirta' && connectedCount > 2) {
        statusNote = '2 pemain bermain, lainnya jadi Penyemangat';
      } else {
        statusNote = 'Siap dimainkan sekarang';
      }

      const rec = session.sessionRecords?.[game.id];
      const recordText = rec ? `Rekor malam ini: ${rec.label}` : 'Belum dimainkan malam ini';

      const card = this.menuCardEls[idx];
      if (card) {
        card.className = `game-card${isHighlighted ? ' is-highlighted' : ''}${!playable ? ' is-dimmed' : ''}`;
        card.setAttribute('aria-pressed', String(isHighlighted));
        const recEl = card.querySelector('.card-rec');
        if (recEl) recEl.textContent = recordText;
        const stEl = card.querySelector('.card-status');
        if (stEl) {
          stEl.textContent = statusNote;
          stEl.classList.toggle('is-ready', playable);
        }
        card._menuMeta = { idx, game, playable };
      }

      const dot = this.menuDotEls[idx];
      if (dot) {
        dot.classList.toggle('is-active', isHighlighted);
        dot.setAttribute('aria-selected', String(isHighlighted));
      }
    });

    if (this.dom.menuCarouselCounter && session.catalog.length > 0) {
      this.dom.menuCarouselCounter.textContent = `${activeIdx + 1} / ${session.catalog.length} | Geser kiri atau kanan`;
    }

    if (firstRender || activeIdx !== this.lastMenuActiveIdx) {
      this.lastMenuActiveIdx = activeIdx;
      requestAnimationFrame(() => this.centerMenuCard(activeIdx, !firstRender));
    }
  }

  renderPickPair(session, callbacks = {}) {
    if (!this.dom.pickPairList) return;
    const connectedPlayers = (session.players || []).filter((p) => p && p.connected);
    const activeIds = Array.isArray(session.activePlayerIds) ? session.activePlayerIds : [];
    const roles = session.gameConfig?.roles || {};
    const hostPlayer = connectedPlayers.find((p) => p.isHost);

    if (this.dom.pickPairSummary) {
      const hostLabel = hostPlayer ? hostPlayer.name : 'Kapten';
      this.dom.pickPairSummary.textContent =
        `${hostLabel} memilih 2 pemain di HP. Yang lain menjadi penyemangat.`;
    }

    this.dom.pickPairList.innerHTML = '';
    for (const p of connectedPlayers) {
      const role = roles[p.id] || (activeIds[0] === p.id ? 'bara' : activeIds[1] === p.id ? 'tirta' : '');
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'pick-pair-card';
      if (role === 'bara') card.classList.add('is-bara');
      else if (role === 'tirta') card.classList.add('is-tirta');
      else card.classList.add('is-spectator');

      const top = document.createElement('div');
      top.className = 'pick-pair-top';

      const nameWrap = document.createElement('span');
      nameWrap.className = 'pick-pair-name';
      const dot = document.createElement('span');
      dot.className = 'pick-pair-dot';
      dot.style.backgroundColor = p.color;
      nameWrap.appendChild(dot);
      nameWrap.appendChild(document.createTextNode(p.name));

      const roleBadge = document.createElement('span');
      roleBadge.className = 'pick-pair-role';
      roleBadge.textContent = role === 'bara' ? 'BARA' : role === 'tirta' ? 'TIRTA' : 'PENYEMANGAT';

      top.appendChild(nameWrap);
      top.appendChild(roleBadge);

      const meta = document.createElement('span');
      meta.className = 'pick-pair-meta';
      const plays = Number(p.baraTirtaPlays) || 0;
      meta.textContent = `${p.isHost ? 'KAPTEN' : 'Pemain'} | Sudah main: ${plays}x`;

      card.appendChild(top);
      card.appendChild(meta);
      card.addEventListener('click', () => callbacks.onTogglePlayer?.(p.id));
      this.dom.pickPairList.appendChild(card);
    }

    if (this.dom.btnPairSwap) {
      this.dom.btnPairSwap.disabled = activeIds.length !== 2;
      this.dom.btnPairSwap.onclick = () => callbacks.onSwapRoles?.();
    }
    if (this.dom.btnPairConfirm) {
      const readyCount = activeIds.filter((id) => connectedPlayers.some((p) => p.id === id)).length;
      this.dom.btnPairConfirm.disabled = readyCount !== 2;
      this.dom.btnPairConfirm.onclick = () => callbacks.onConfirm?.();
    }
    if (this.dom.btnPairBack) {
      this.dom.btnPairBack.onclick = () => callbacks.onBack?.();
    }
  }

  renderPregame(session, onConfigRounds, onConfigTrack, onForceStart, onBackMenu, baraCallbacks = {}) {
    const game = session.catalog.find((g) => g.id === session.selectedGameId);
    if (!game) return;

    this.dom.pregameTitle.textContent = game.name;
    this.dom.pregameTitle.style.color = game.accent;
    this.dom.pregameSubtitle.textContent = game.tagline;
    this.dom.pregameRules.textContent = game.rulesSummary;
    this.dom.pregameControls.textContent = game.controlsSummary;
    this.dom.pregameArt.innerHTML = getGameSvgIllustration(game.id, game.accent);

    // Opsi durasi/ronde untuk Neon Arena
    const roundsWrap = this.dom.pregameRoundsWrap;
    roundsWrap.hidden = game.id !== 'neon-arena';
    const currentRounds = session.gameConfig?.rounds || 1;
    this.dom.btnRounds1.setAttribute('aria-pressed', String(currentRounds === 1));
    this.dom.btnRounds3.setAttribute('aria-pressed', String(currentRounds === 3));
    this.dom.btnRounds1.onclick = () => onConfigRounds(1);
    this.dom.btnRounds3.onclick = () => onConfigRounds(3);

    // Opsi lintasan untuk Neon Drift
    const trackWrap = this.dom.pregameTrackWrap;
    const trackGrid = this.dom.pregameTrackGrid;
    if (trackWrap && trackGrid) {
      const tracks = Array.isArray(game.tracks) ? game.tracks : [];
      trackWrap.hidden = game.id !== 'neon-drift' || tracks.length === 0;
      if (!trackWrap.hidden) {
        const selectedTrackId = session.gameConfig?.trackId || tracks[0].id;
        trackGrid.innerHTML = '';
        for (const trk of tracks) {
          const isSel = trk.id === selectedTrackId;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `hub-track-btn${isSel ? ' is-selected' : ''}`;
          btn.style.setProperty('--track-accent', trk.accent || '#FF9424');
          btn.setAttribute('role', 'radio');
          btn.setAttribute('aria-checked', String(isSel));
          btn.innerHTML = `
            <span class="hub-track-tag">${escapeHtml(trk.tag)}</span>
            <strong class="hub-track-name">${escapeHtml(trk.name)}</strong>
          `;
          btn.addEventListener('click', () => onConfigTrack(trk.id));
          trackGrid.appendChild(btn);
        }
      }
    }

    // Pilihan peta ruangan / dapur / labirin / tema lautan
    const mapWrap = this.dom.pregameMapWrap;
    const mapGrid = this.dom.pregameMapGrid;
    if (mapWrap && mapGrid) {
      const maps = Array.isArray(game.maps) ? game.maps : [];
      const hasMaps =
        (game.id === 'dapur-kilat' ||
          game.id === 'lantai-lava' ||
          game.id === 'kejar-labirin' ||
          game.id === 'ikan-makan') &&
        maps.length > 0;
      mapWrap.hidden = !hasMaps;
      if (this.dom.pregameMapLabel) {
        this.dom.pregameMapLabel.textContent =
          game.id === 'lantai-lava'
            ? 'Pilih Peta Ruangan (Kapten)'
            : game.id === 'kejar-labirin'
              ? 'Pilih Labirin (Kapten)'
              : game.id === 'ikan-makan'
                ? 'Pilih Tema Lautan (Kapten)'
                : 'Pilih Level & Dapur (Kapten)';
      }
      if (!mapWrap.hidden) {
        const selectedMapId = session.gameConfig?.mapId || maps[0].id;
        const starsMap = game.id === 'dapur-kilat' ? (session.dapurStars || {}) : {};
        mapGrid.innerHTML = '';
        for (const m of maps) {
          const isSel = m.id === selectedMapId;
          const earnedStars = game.id === 'dapur-kilat' ? (Number(starsMap[m.id]) || 0) : 0;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `hub-track-btn${isSel ? ' is-selected' : ''}`;
          btn.style.setProperty('--track-accent', m.accent || '#A84B0E');
          btn.setAttribute('role', 'radio');
          btn.setAttribute('aria-checked', String(isSel));
          btn.innerHTML = `
            <span class="hub-track-tag">${escapeHtml(m.tag)}</span>
            <strong class="hub-track-name">${escapeHtml(m.name)}</strong>
            <span class="hub-map-desc">${escapeHtml(m.desc || '')}</span>
            ${earnedStars > 0 ? `<span class="hub-map-stars">Rekor: ${earnedStars}/3 Bintang</span>` : ''}
          `;
          btn.addEventListener('click', () => baraCallbacks?.onConfigMap?.(m.id));
          mapGrid.appendChild(btn);
        }
      }
    }

    const levelWrap = this.dom.pregameLevelWrap;
    const levelGrid = this.dom.pregameLevelGrid;
    if (levelWrap && levelGrid) {
      const isBt = game?.id === 'bara-tirta';
      levelWrap.hidden = !isBt;
      if (isBt) {
        const roles = session.gameConfig?.roles || {};
        const activeIds = Array.isArray(session.activePlayerIds) ? session.activePlayerIds : [];
        const connectedList = (session.players || []).filter((p) => p && p.connected);
        if (this.dom.pregamePairRoles) {
          this.dom.pregamePairRoles.innerHTML = '';
          const addChip = (text, cls) => {
            const chip = document.createElement('span');
            chip.className = `pair-role-chip ${cls}`;
            chip.textContent = text;
            this.dom.pregamePairRoles.appendChild(chip);
          };
          const baraP = connectedList.find((p) => roles[p.id] === 'bara' || activeIds[0] === p.id);
          const tirtaP = connectedList.find((p) => roles[p.id] === 'tirta' || activeIds[1] === p.id);
          if (baraP) addChip(`BARA: ${baraP.name}`, 'is-bara');
          if (tirtaP) addChip(`TIRTA: ${tirtaP.name}`, 'is-tirta');
          const cheers = connectedList.filter((p) => !activeIds.includes(p.id));
          if (cheers.length > 0) {
            addChip(`Penyemangat: ${cheers.map((p) => p.name).join(', ')}`, 'is-cheer');
          }
        }
        if (this.dom.btnPregameSwapRoles) {
          this.dom.btnPregameSwapRoles.onclick = () => baraCallbacks?.onSwapRoles?.();
        }
        if (this.dom.btnPregameRepick) {
          this.dom.btnPregameRepick.hidden = connectedList.length <= 2;
          this.dom.btnPregameRepick.onclick = () => baraCallbacks?.onRepickPair?.();
        }
        const selectedIdx = Number.isInteger(session.gameConfig?.levelIndex) ? session.gameConfig.levelIndex : 0;
        const starsMap = session.baraTirtaStars || {};
        const levels = Array.isArray(game.levels) ? game.levels : [];
        const chapters = Array.isArray(game.chapters) && game.chapters.length > 0
          ? game.chapters
          : [{ id: 1, name: 'Pelataran Kuil', startId: 1, endId: Math.max(1, levels.length) }];

        const selectedChapter = levels[selectedIdx]?.chapter || Math.floor(selectedIdx / 10) + 1;
        if (selectedIdx !== this.lastSyncedBaraLevelIdx) {
          this.activeBaraChapter = selectedChapter;
          this.lastSyncedBaraLevelIdx = selectedIdx;
        }
        if (!chapters.some((c) => c.id === this.activeBaraChapter)) {
          this.activeBaraChapter = chapters[0].id;
        }

        const renderChapterPicker = () => {
          const activeCh = chapters.find((c) => c.id === this.activeBaraChapter) || chapters[0];
          const chapterLevels = levels.filter((lvl) => (lvl.chapter || 1) === activeCh.id);

          if (this.dom.pregameChapterTabs) {
            this.dom.pregameChapterTabs.innerHTML = '';
            for (const ch of chapters) {
              const isAct = ch.id === activeCh.id;
              const tab = document.createElement('button');
              tab.type = 'button';
              tab.className = `hub-chapter-tab${isAct ? ' is-active' : ''}`;
              tab.setAttribute('role', 'tab');
              tab.setAttribute('aria-selected', String(isAct));
              tab.setAttribute('aria-label', `Babak ${ch.id}: ${ch.name} (${ch.startId}-${ch.endId})`);

              const titleEl = document.createElement('span');
              titleEl.className = 'hub-chapter-tab-title';
              titleEl.textContent = `Babak ${ch.id}`;
              const rangeEl = document.createElement('span');
              rangeEl.className = 'hub-chapter-tab-range';
              rangeEl.textContent = `${ch.startId}-${ch.endId}`;

              tab.appendChild(titleEl);
              tab.appendChild(rangeEl);
              tab.addEventListener('click', () => {
                this.activeBaraChapter = ch.id;
                renderChapterPicker();
              });
              this.dom.pregameChapterTabs.appendChild(tab);
            }
          }

          if (this.dom.pregameChapterMeta) {
            const chapterStars = chapterLevels.reduce((acc, lvl) => acc + (Number(starsMap[lvl.id]) || 0), 0);
            const maxChStars = chapterLevels.length * 3;
            const totalStars = levels.reduce((acc, lvl) => acc + (Number(starsMap[lvl.id]) || 0), 0);
            this.dom.pregameChapterMeta.textContent =
              `Babak ${activeCh.id}: ${activeCh.name} | ${chapterStars}/${maxChStars} Bintang (Total ${totalStars}/${levels.length * 3})`;
          }

          levelGrid.innerHTML = '';
          for (const lvl of chapterLevels) {
            const globalIdx = lvl.id - 1;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `hub-level-btn${globalIdx === selectedIdx ? ' is-selected' : ''}`;
            btn.setAttribute('role', 'radio');
            btn.setAttribute('aria-checked', String(globalIdx === selectedIdx));
            const stars = Number(starsMap[lvl.id]) || 0;
            const numSpan = document.createElement('span');
            numSpan.className = 'hub-level-num';
            numSpan.textContent = `Level ${lvl.id}`;
            const nameSpan = document.createElement('span');
            nameSpan.className = 'hub-level-name';
            nameSpan.textContent = lvl.name;
            const starSpan = document.createElement('span');
            starSpan.className = 'hub-level-stars';
            starSpan.textContent = stars > 0 ? `${stars}/3 Bintang` : `Par ${lvl.parTime} dtk`;
            btn.appendChild(numSpan);
            btn.appendChild(nameSpan);
            btn.appendChild(starSpan);
            btn.addEventListener('click', () => baraCallbacks?.onConfigLevel?.(globalIdx));
            levelGrid.appendChild(btn);
          }
        };

        renderChapterPicker();
      } else {
        this.lastSyncedBaraLevelIdx = -1;
      }
    }

    this.dom.pregameReadyList.innerHTML = '';
    const activePlayers = session.activePlayerIds
      .map((id) => session.players.find((p) => p && p.id === id))
      .filter(Boolean);

    const connectedActive = activePlayers.filter((p) => p.connected);
    const supportsBots = game.id === 'neon-arena' || game.id === 'neon-drift';
    const maxBots = supportsBots ? Math.max(0, 4 - connectedActive.length) : 0;
    const minBots = supportsBots && connectedActive.length === 1 ? Math.min(1, maxBots) : 0;
    const currentBots = Number.isInteger(session.gameConfig?.botCount)
      ? Math.max(minBots, Math.min(maxBots, session.gameConfig.botCount))
      : minBots;

    if (this.dom.pregameBotsWrap && this.dom.pregameBotsBtns) {
      if (!supportsBots || maxBots <= 0) {
        this.dom.pregameBotsWrap.hidden = true;
        this.dom.pregameBotsBtns.innerHTML = '';
      } else {
        this.dom.pregameBotsWrap.hidden = false;
        this.dom.pregameBotsBtns.innerHTML = '';
        for (let n = minBots; n <= maxBots; n += 1) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-choice';
          btn.setAttribute('role', 'radio');
          btn.setAttribute('aria-checked', String(n === currentBots));
          btn.setAttribute('aria-pressed', String(n === currentBots));
          btn.textContent = n === 0 ? 'Tanpa Bot' : `${n} Bot`;
          btn.addEventListener('click', () => baraCallbacks?.onConfigBots?.(n));
          this.dom.pregameBotsBtns.appendChild(btn);
        }
      }
    }

    for (const p of activePlayers) {
      const li = document.createElement('li');
      li.className = `ready-item${p.ready ? ' is-ready' : ''}`;
      li.style.setProperty('--slot-accent', p.color);
      li.innerHTML = `
        <span class="ready-dot" aria-hidden="true"></span>
        <span class="ready-name">${escapeHtml(p.name)}</span>
        <span class="ready-state">${p.ready ? 'SIAP' : 'Menunggu'}</span>
      `;
      this.dom.pregameReadyList.appendChild(li);
    }

    const pregameBots = Array.isArray(session.pregameBots) ? session.pregameBots : [];
    for (const bot of pregameBots) {
      const li = document.createElement('li');
      li.className = 'ready-item is-ready';
      li.style.setProperty('--slot-accent', bot.color);
      li.innerHTML = `
        <span class="ready-dot" aria-hidden="true"></span>
        <span class="ready-name">${escapeHtml(bot.name)}</span>
        <span class="ready-state">BOT SIAP</span>
      `;
      this.dom.pregameReadyList.appendChild(li);
    }

    const readyCount = connectedActive.filter((p) => p.ready).length;
    this.dom.pregameCounter.textContent = pregameBots.length > 0
      ? `${readyCount} / ${connectedActive.length} pemain SIAP (+ ${pregameBots.length} Bot)`
      : `${readyCount} / ${connectedActive.length} pemain menekan SIAP di HP`;

    this.dom.btnForceStart.disabled = connectedActive.length < game.minPlayers;
    this.dom.btnForceStart.onclick = onForceStart;
    this.dom.btnPregameBack.onclick = onBackMenu;
  }

  renderResult(session, onPlayAgain, onChooseOther, onChangeMap, onNextLevel) {
    const res = session.lastResult;
    if (!res) return;

    this.dom.resultGameName.textContent = res.gameName;
    const summary = res.summary || {};
    const rows = Array.isArray(summary.rows) ? summary.rows : [];

    if (summary.isDraw) {
      this.dom.resultHeadline.textContent = 'Pertandingan Berakhir Seri';
    } else if (summary.headline) {
      this.dom.resultHeadline.textContent = summary.headline;
    } else if (summary.isCoop) {
      const levelText = summary.levelId ? `Level ${summary.levelId}` : res.gameName;
      this.dom.resultHeadline.textContent = `${summary.winnerName || res.gameName} - ${levelText}`;
    } else if (summary.winnerName) {
      this.dom.resultHeadline.textContent = `${summary.winnerName} Juara ${res.gameName}`;
    } else {
      this.dom.resultHeadline.textContent = 'Hasil Pertandingan';
    }

    const coopBox = this.dom.resultCoopSummary;
    const isKitchen = res.gameId === 'dapur-kilat';
    const isMaze = res.gameId === 'kejar-labirin';
    const isOcean = res.gameId === 'ikan-makan';
    const hasMapChoice = isKitchen || res.gameId === 'lantai-lava' || isMaze || isOcean;
    if (coopBox) {
      coopBox.hidden = !isKitchen;
      if (isKitchen) {
        const stars = Math.max(0, Math.min(3, Number(summary.stars) || 0));
        const lvlPrefix = summary.level ? `Lv.${summary.level} - ` : '';
        const starIcons = [0, 1, 2].map((idx) => {
          const filled = idx < stars;
          return `<svg class="coop-star-svg" viewBox="0 0 36 36" aria-hidden="true"><polygon points="18,3 22.6,12.5 33,14 25.5,21.2 27.3,31.5 18,26.6 8.7,31.5 10.5,21.2 3,14 13.4,12.5" fill="${filled ? '#F4B41A' : '#CBD5E1'}" stroke="#1C2730" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
        }).join('');
        coopBox.innerHTML = `
          <div class="coop-stars-row">
            ${starIcons}
            <span class="coop-stars-label">${stars} / 3 Bintang (${escapeHtml(lvlPrefix + (summary.mapName || 'Dapur'))})</span>
          </div>
          <div class="coop-stats-row">
            <div class="coop-stat-box">
              <span class="coop-stat-label">Skor Bersama</span>
              <strong class="coop-stat-value">${Number(summary.teamScore) || 0}</strong>
            </div>
            <div class="coop-stat-box">
              <span class="coop-stat-label">Pesanan Sukses</span>
              <strong class="coop-stat-value">${Number(summary.ordersSuccess) || 0}</strong>
            </div>
            <div class="coop-stat-box">
              <span class="coop-stat-label">Pesanan Gagal</span>
              <strong class="coop-stat-value">${Number(summary.ordersFailed) || 0}</strong>
            </div>
          </div>
        `;
      } else {
        coopBox.innerHTML = '';
      }
    }

    this.dom.resultTableBody.innerHTML = '';
    rows.forEach((row, idx) => {
      const tr = document.createElement('tr');
      const isBotRow = Boolean(row.isBot);
      const sessionPts = isBotRow ? 0 : (res.points?.[row.id] ?? 0);
      const pObj = isBotRow ? null : session.players.find((p) => p && p.id === row.id);
      const totalSession = pObj ? pObj.sessionScore : sessionPts;
      tr.innerHTML = `
        <td>#${RANK_BADGES[idx] || idx + 1}</td>
        <td>
          <span class="res-player-cell">
            <span class="res-swatch" style="background:${escapeHtml(row.color || '#F4B41A')};"></span>
            <span>${escapeHtml(row.name)}</span>
          </span>
        </td>
        <td>${escapeHtml(row.detail || `${row.matchScore ?? 0} pts`)}</td>
        <td class="res-earned">${isBotRow ? '-' : `+${sessionPts}`}</td>
        <td>${isBotRow ? '-' : totalSession}</td>
      `;
      this.dom.resultTableBody.appendChild(tr);
    });

    if (this.dom.btnResultNextLevel) {
      const canNext = isKitchen && Boolean(summary.hasNextLevel);
      this.dom.btnResultNextLevel.hidden = !canNext;
      if (canNext) {
        const nextLvl = (Number(summary.level) || 1) + 1;
        this.dom.btnResultNextLevel.textContent = `Level Berikutnya (Lv.${nextLvl})`;
      }
      this.dom.btnResultNextLevel.onclick = onNextLevel || null;
    }
    this.dom.btnResultAgain.onclick = onPlayAgain;
    if (this.dom.btnResultChangeMap) {
      this.dom.btnResultChangeMap.hidden = !hasMapChoice;
      this.dom.btnResultChangeMap.textContent = isKitchen
        ? 'Pilih Level'
        : isMaze
          ? 'Ganti Labirin'
          : isOcean
            ? 'Ganti Tema Lautan'
            : 'Ganti Peta';
      this.dom.btnResultChangeMap.onclick = onChangeMap || null;
    }
    this.dom.btnResultMenu.textContent = hasMapChoice ? 'Kembali ke Hub' : 'Pilih Game Lain';
    this.dom.btnResultMenu.onclick = onChooseOther;
  }

  renderScoreboard(session) {
    const body = this.dom.scoreboardBody;
    const empty = this.dom.scoreboardEmpty;
    body.innerHTML = '';

    const active = session.players
      .filter(Boolean)
      .sort((a, b) => (b.sessionScore - a.sessionScore) || (b.gamesWon - a.gamesWon) || (a.slot - b.slot));

    if (active.length === 0) {
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    active.forEach((p, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>#${idx + 1}</td>
        <td>
          <span class="res-player-cell">
            <span class="res-swatch" style="background:${escapeHtml(p.color)};"></span>
            <span>${escapeHtml(p.name)}${p.isHost ? ' (KAPTEN)' : ''}</span>
          </span>
        </td>
        <td>${p.gamesWon || 0}</td>
        <td><strong>${p.sessionScore || 0}</strong></td>
      `;
      body.appendChild(tr);
    });
  }

  spawnCheer(cheerLayer, { playerName, color, emoji }) {
    if (!cheerLayer) return;
    while (cheerLayer.children.length >= 18 && cheerLayer.firstElementChild) {
      cheerLayer.firstElementChild.remove();
    }
    const bubble = document.createElement('div');
    bubble.className = 'cheer-bubble';
    bubble.style.left = `${12 + Math.random() * 76}%`;
    bubble.style.setProperty('--cheer-color', color || '#F4B41A');
    bubble.innerHTML = `<span class="cheer-emoji">${escapeHtml(emoji)}</span><span class="cheer-author">${escapeHtml(playerName)}</span>`;
    cheerLayer.appendChild(bubble);
    window.setTimeout(() => {
      bubble.remove();
    }, 2200);
  }
}
