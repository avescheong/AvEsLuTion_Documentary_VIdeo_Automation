(() => {
  const THEME_STORAGE_KEY = 'aveslution_pages_theme_v1';

  const BEATS = [
    {
      index: 0,
      badge: 'BEAT #1/4',
      tag: 'SUMMER 1511 EIGHTEEN',
      exhibit: 'EXHIBIT 01',
      recipe: 'REVEAL PHOTO',
      title: 'EIGHTEEN WARSHIPS OFF MALACCA',
      desc: '1511: The Fall of Malacca & The Spice Trade Chokepoint',
      span: '0.0s – 19.7s · ZOOM IN',
      caption: 'In the summer of 1511, eighteen Portuguese warships anchored off the river mouth of Malacca.',
      vintage: false,
      progress: '25%',
    },
    {
      index: 1,
      badge: 'BEAT #2/4',
      tag: 'WHOEVER CONTROLLED NARROW',
      exhibit: 'EXHIBIT 02',
      recipe: 'YEAR CARD',
      title: 'WHOEVER CONTROLLED THE STRAIT',
      desc: 'Taxed every shipment of cloves, nutmeg, silk & tin between East & West.',
      span: '19.7s – 36.6s · PAN RIGHT',
      caption: 'Whoever controlled this narrow strait taxed every shipment moving between China and the Indian Ocean.',
      vintage: false,
      progress: '50%',
    },
    {
      index: 2,
      badge: 'BEAT #3/4',
      tag: 'BREACHED BRIDGE SEPIACUT',
      exhibit: 'REEL 12FPS',
      recipe: 'VINTAGE 2D INSERT',
      title: 'AUGUST STORM · BRIDGE BREACH',
      desc: 'Boiling-ink 12fps sepia cutaway + double-bordered silent intertitle.',
      span: '36.6s – 59.6s · VINTAGE CUTAWAY',
      caption: 'When Portuguese cannons breached the wooden bridge at dawn, global spice routes changed overnight.',
      vintage: true,
      progress: '75%',
    },
    {
      index: 3,
      badge: 'BEAT #4/4',
      tag: 'STRAIT OF MALACCA',
      exhibit: 'EXHIBIT 04',
      recipe: 'TITLE GLITCH',
      title: 'ONE CHOKEPOINT BUILT AN EMPIRE',
      desc: 'Closing Tagline: STRAIT OF MALACCA · -14 LUFS Mix Mastered',
      span: '59.6s – 75.5s · FINAL STINGER',
      caption: 'One narrow waterway had reshaped three centuries of maritime empire across Southeast Asia.',
      vintage: false,
      progress: '100%',
    },
  ];

  const SURFACES = {
    map_board: {
      label: 'MAP BOARD',
      pattern: 'CARTOGRAPHY ENGINE',
      hex: '#0F2837',
      accent: '#D0312D Signal Red',
      accentColor: '#d0312d',
      bg: 'radial-gradient(circle at top right, #123447, #0b1c29)',
      title: 'Map Board — Cartography & Route Strings',
      desc: 'Ideal for geopolitical chokepoints, historical empires, maritime blockades, and multi-region supply chains.',
      genre: 'History & Geopolitics',
      cardBg: '#efe9dc',
      cardInk: '#161b22',
    },
    paper_press: {
      label: 'PAPER PRESS',
      pattern: 'BROADSHEET ARCHIVE',
      hex: '#E9E2D0',
      accent: '#B91C1C Editorial Red',
      accentColor: '#b91c1c',
      bg: 'radial-gradient(circle at top right, #f3ede0, #dfd6c1)',
      title: 'Paper Press — Newsprint Columns & Dispatches',
      desc: 'Designed for financial scandals, institutional audits, investigative journalism, and policy explainers.',
      genre: 'Finance & Investigations',
      cardBg: '#ffffff',
      cardInk: '#111827',
    },
    scrapbook_dossier: {
      label: 'SCRAPBOOK',
      pattern: 'CORKBOARD THREADS',
      hex: '#3A291C',
      accent: '#DC2626 Evidence Pin',
      accentColor: '#dc2626',
      bg: 'radial-gradient(circle at top right, #4a3423, #241911)',
      title: 'Scrapbook Dossier — Warm Corkboard & Yarn',
      desc: 'Crafted for biographies, intelligence declassifications, cold mysteries, and multi-figure connections.',
      genre: 'Mysteries & Espionage',
      cardBg: '#efe6d1',
      cardInk: '#261a11',
    },
    chalk_case_board: {
      label: 'CHALK BOARD',
      pattern: 'PRECINCT CASE GRID',
      hex: '#132B24',
      accent: '#D97706 Case Amber',
      accentColor: '#d97706',
      bg: 'radial-gradient(circle at top right, #1a3a30, #0b1814)',
      title: 'Chalk Case Board — Precinct Slate & Chalk',
      desc: 'Tailored for criminal probes, biological deep dives, courtroom timelines, and forensic evidence breakdowns.',
      genre: 'Forensics & Science',
      cardBg: '#edf2ea',
      cardInk: '#111c18',
    },
    digital_coda: {
      label: 'DIGITAL CODA',
      pattern: 'CYBER HUD RADAR',
      hex: '#081020',
      accent: '#0891B2 Telemetry Cyan',
      accentColor: '#0891b2',
      bg: 'radial-gradient(circle at top right, #0e1d3d, #060914)',
      title: 'Digital Coda — Midnight HUD & Telemetry',
      desc: 'Purpose-built for AI breakthroughs, UFO/UAP radar dossiers, cybersecurity breaches, and space exploration.',
      genre: 'Tech & Aerospace',
      cardBg: '#0b1324',
      cardInk: '#f1f5f9',
    },
  };

  const BUNDLE_FILES = [
    {
      name: 'aveslution_episode_brief.json',
      role: 'Master Timeline & Render Spec',
      sample: `{
  "schema_version": "6.3.0",
  "production_engine": "master_cinema",
  "include_vintage_insert": true,
  "project": { "aspect_ratio": "16:9", "fps": 30, "duration_seconds": 90 },
  "render_settings": { "crf": 24, "motion_intensity": "documentary", "film_grain": "subtle" },
  "audio_mastering": { "music_mood": "dark_tension", "loudness_lufs": -14 }
}`,
    },
    {
      name: 'cues.json',
      role: 'Synced SFX & Vintage Cues',
      sample: `{
  "duration": 90,
  "music_mood": "dark_tension",
  "heartbeat": true,
  "whoosh": [0, 19.7, 36.6, 59.6],
  "type": [[0, 22], [19.7, 19]],
  "film": [[36.6, 59.6]],
  "engine": [[36.6, 49.2]]
}`,
    },
    {
      name: 'gemini_webchat_prompt.txt',
      role: '1-Paste Director Prompt',
      sample: `# **PIPELINE POWERED BY AvEsLuTion**
Production Engine: AvEsLuTion Master Cinema (Original Skill Pack)
PRO RENDER SPECS: 1920x1080 @ 30fps · CRF 24 · -14 LUFS
1. Read aveslution-documentary/SKILL.md & engine-guide.md
2. Draw coordinate grid map_grid.jpg & customize board_engine.py
3. Run stills QC contact sheet, render Vintage 2D insert & mix MP4.`,
    },
    {
      name: 'vo.mp3 / vo_script.txt',
      role: 'Spoken Narration Track',
      sample: `Clean narration exported without [BEAT] tags or timestamps.
Attach vo.mp3 / vo.wav in Step 3 to automatically pack your exact studio audio inside the ZIP bundle.`,
    },
    {
      name: 'README_RENDER.txt',
      role: 'Step-by-Step Render Guide',
      sample: `AvEsLuTion Documentary Studio — Master Cinema Render Guide
==========================================================
Engine:   AvEsLuTion Master Cinema (14 Core Files)
Upload this ZIP to Gemini Task / Code Interpreter & paste gemini_webchat_prompt.txt, or render locally on Python + FFmpeg.`,
    },
    {
      name: 'aveslution-documentary/SKILL.md',
      role: 'Master Cinema Orchestrator Spec',
      sample: `# AvEsLuTion Master Cinema Pipeline
1. Plan beat timeline + anchor world positions
2. Custom 5000x4100 world camera with zero hard cuts
3. Visual stills contact-sheet QC before encoding
4. Splice 12fps Vintage 2D Silent-Film cutaway
5. Sidechain drone & SFX bed at -14 LUFS`,
    },
    {
      name: 'aveslution-documentary/references/style-guide.md',
      role: 'Visual Rules & Typography Spec',
      sample: `# Evidence-Board Visual Rules
- Single accent highlight color rule (card pins, underline, strings)
- Handwritten red yarn + archival serif headline typography
- Crisp tracked paper corners with subtle drop shadow`,
    },
    {
      name: 'aveslution-documentary/references/engine-guide.md',
      role: 'Camera & Anchor Math Reference',
      sample: `# board_engine.py Coordinate API
- card_anchor(world, cx, cy, angle_deg)
- make_paper_tracked(title, exhibit, body)
- text_underline_world(...) & text_circle_world(...)`,
    },
    {
      name: 'aveslution-documentary/scripts/board_engine.py',
      role: '5000×4100 Evidence-Board Engine',
      sample: `# Continuous 5000x4100 Documentary World Camera
# Supports "stills t1,t2,..." contact-sheet QC mode and full smooth ease-in-out camera motion rendering via Pillow + FFmpeg pipe.`,
    },
    {
      name: 'aveslution-documentary/scripts/vintage_engine.py',
      role: '12fps Vintage 2D Silent-Film Engine',
      sample: `# Sepia Boiling-Ink Cutaway & Double-Bordered Intertitle
# Generates 12fps inked frames, 30fps impact flash, and authentic iris-in/iris-out film transitions.`,
    },
    {
      name: 'aveslution-documentary/scripts/sound_bed.py',
      role: 'Procedural Drone & Foley Generator',
      sample: `# Reads cues.json to synthesize ambient dark tension pad, typewriter key clicks with micro-jitter, paper whooshes, projector clatter & deep thuds.`,
    },
    {
      name: 'aveslution-documentary/scripts/align_timing.py',
      role: 'Audio-to-Beat Word Alignment',
      sample: `# Measures actual voiceover WAV/MP3 pauses & sentence boundaries to lock cut timings cleanly to real spoken cadence.`,
    },
    {
      name: 'aveslution-documentary/scripts/splice.sh',
      role: 'Seamless Vintage Insert Splicer',
      sample: `#!/usr/bin/env bash
# Concatenates main board reel segments around the rendered Vintage 2D Silent-Film cutaway at exact frame boundaries.`,
    },
    {
      name: 'aveslution-documentary/scripts/mix_and_mux.sh',
      role: 'Sidechain Ducking & Final MP4 Mux',
      sample: `#!/usr/bin/env bash
# Sidechain-compresses bed.wav against vo.mp3, runs FFmpeg loudnorm (-14 / -16 LUFS), and encodes H.264/AAC faststart MP4.`,
    },
  ];

  // Page Theme (White / Light Default + Optional Dark Theme)
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    if (isDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
    document.querySelectorAll('[data-set-theme]').forEach((btn) => {
      const btnTheme = btn.getAttribute('data-set-theme');
      btn.setAttribute('aria-pressed', String((isDark && btnTheme === 'dark') || (!isDark && btnTheme === 'light')));
    });
  }

  let initialTheme = 'light';
  try {
    if (localStorage.getItem(THEME_STORAGE_KEY) === 'dark') {
      initialTheme = 'dark';
    }
  } catch {
    // Default to light
  }
  applyTheme(initialTheme);

  document.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTheme(btn.getAttribute('data-set-theme') === 'dark' ? 'dark' : 'light');
    });
  });

  // Embedded Live Studio Controls
  const studioIframe = document.getElementById('studioIframe');
  const btnStudioReload = document.getElementById('btnStudioReload');
  const btnStudioExpand = document.getElementById('btnStudioExpand');

  if (btnStudioReload && studioIframe) {
    btnStudioReload.addEventListener('click', () => {
      const baseSrc = studioIframe.getAttribute('src') || './studio/';
      studioIframe.setAttribute('src', baseSrc);
    });
  }

  if (btnStudioExpand && studioIframe) {
    btnStudioExpand.addEventListener('click', () => {
      const expanded = studioIframe.classList.toggle('expanded');
      btnStudioExpand.setAttribute('aria-pressed', String(expanded));
      btnStudioExpand.textContent = expanded ? '↕ Standard View' : '↕ Tall View';
    });
  }

  // Mobile Menu Drawer
  const btnMenu = document.getElementById('btnMobileMenu');
  const mobileDrawer = document.getElementById('mobileDrawer');
  if (btnMenu && mobileDrawer) {
    btnMenu.addEventListener('click', () => {
      const next = !mobileDrawer.classList.contains('open');
      mobileDrawer.classList.toggle('open', next);
      btnMenu.setAttribute('aria-expanded', String(next));
    });
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileDrawer.classList.remove('open');
        btnMenu.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Hero Interactive Monitor
  let activeBeat = 0;
  let activeSurface = 'map_board';
  let isPlaying = true;

  const heroStage = document.getElementById('heroStage');
  const heroTagChip = document.getElementById('heroTagChip');
  const heroBeatCount = document.getElementById('heroBeatCount');
  const heroExhibitLabel = document.getElementById('heroExhibitLabel');
  const heroRecipe = document.getElementById('heroRecipe');
  const heroCardTitle = document.getElementById('heroCardTitle');
  const heroCardDesc = document.getElementById('heroCardDesc');
  const heroTimeSpan = document.getElementById('heroTimeSpan');
  const heroSubtitle = document.getElementById('heroSubtitle');
  const heroProgress = document.getElementById('heroProgress');
  const btnHeroPlay = document.getElementById('btnHeroPlay');

  function renderHeroStage() {
    const b = BEATS[activeBeat] || BEATS[0];
    const s = SURFACES[activeSurface] || SURFACES.map_board;
    if (heroStage) {
      heroStage.setAttribute('data-surface', activeSurface);
      heroStage.classList.toggle('is-vintage', Boolean(b.vintage));
    }
    if (heroTagChip) heroTagChip.textContent = b.tag;
    if (heroBeatCount) heroBeatCount.textContent = `${b.badge} · ${s.label}`;
    if (heroExhibitLabel) heroExhibitLabel.textContent = b.exhibit;
    if (heroRecipe) heroRecipe.textContent = b.recipe;
    if (heroCardTitle) heroCardTitle.textContent = b.title;
    if (heroCardDesc) heroCardDesc.textContent = b.desc;
    if (heroTimeSpan) heroTimeSpan.textContent = b.span;
    if (heroSubtitle) heroSubtitle.textContent = b.caption;
    if (heroProgress) heroProgress.style.width = b.progress;

    document.querySelectorAll('[data-beat-index]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-beat-index')) === activeBeat));
    });
    document.querySelectorAll('[data-hero-surface]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-hero-surface') === activeSurface));
    });
  }

  document.querySelectorAll('[data-beat-index]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeBeat = Number(btn.getAttribute('data-beat-index')) || 0;
      renderHeroStage();
    });
  });

  document.querySelectorAll('[data-hero-surface]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSurface = btn.getAttribute('data-hero-surface') || 'map_board';
      renderHeroStage();
    });
  });

  if (btnHeroPlay) {
    btnHeroPlay.addEventListener('click', () => {
      isPlaying = !isPlaying;
      btnHeroPlay.textContent = isPlaying ? '⏸ Pause Reel' : '▶ Play Reel';
    });
  }

  setInterval(() => {
    if (!isPlaying) return;
    activeBeat = (activeBeat + 1) % BEATS.length;
    renderHeroStage();
  }, 3600);

  // Theme Gallery Switcher
  const themePlate = document.getElementById('themePreviewPlate');
  const themePlatePattern = document.getElementById('themePlatePattern');
  const themePlateBadge = document.getElementById('themePlateBadge');
  const themePlateSample = document.getElementById('themePlateSample');
  const themePlateKicker = document.getElementById('themePlateKicker');
  const themePlateTitle = document.getElementById('themePlateTitle');
  const themePlateDesc = document.getElementById('themePlateDesc');
  const themeMetaGenre = document.getElementById('themeMetaGenre');
  const themeMetaAccent = document.getElementById('themeMetaAccent');

  function selectGallerySurface(key) {
    const s = SURFACES[key] || SURFACES.map_board;
    if (themePlate) themePlate.style.background = s.bg;
    if (themePlatePattern) themePlatePattern.textContent = s.pattern;
    if (themePlateBadge) themePlateBadge.textContent = `SURFACE · ${s.hex}`;
    if (themePlateSample) {
      themePlateSample.style.background = s.cardBg;
      themePlateSample.style.color = s.cardInk;
      themePlateSample.style.borderLeftColor = s.accentColor;
    }
    if (themePlateKicker) themePlateKicker.style.color = s.accentColor;
    if (themePlateTitle) themePlateTitle.textContent = s.title;
    if (themePlateDesc) themePlateDesc.textContent = s.desc;
    if (themeMetaGenre) themeMetaGenre.textContent = s.genre;
    if (themeMetaAccent) {
      themeMetaAccent.textContent = s.accent;
      themeMetaAccent.style.color = s.accentColor;
    }

    document.querySelectorAll('[data-gallery-surface]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-gallery-surface') === key));
    });
  }

  document.querySelectorAll('[data-gallery-surface]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectGallerySurface(btn.getAttribute('data-gallery-surface'));
    });
  });

  // Basic vs Pro Mode Highlight Tabs
  const cardBasic = document.getElementById('cardModeBasic');
  const cardAdv = document.getElementById('cardModeAdvanced');
  document.querySelectorAll('[data-mode-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const mode = tab.getAttribute('data-mode-tab');
      document.querySelectorAll('[data-mode-tab]').forEach((t) => {
        t.setAttribute('aria-selected', String(t === tab));
      });
      if (cardBasic) cardBasic.classList.toggle('active-highlight', mode === 'basic');
      if (cardAdv) cardAdv.classList.toggle('active-highlight', mode === 'advanced');
    });
  });

  // Interactive 14-File Bundle Explorer
  const bundleList = document.getElementById('bundleFileList');
  const bundleActiveName = document.getElementById('bundleActiveName');
  const bundleActiveRole = document.getElementById('bundleActiveRole');
  const bundleCodePreview = document.getElementById('bundleCodePreview');

  function selectBundleFile(idx) {
    const entry = BUNDLE_FILES[idx] || BUNDLE_FILES[0];
    if (bundleActiveName) bundleActiveName.textContent = entry.name;
    if (bundleActiveRole) bundleActiveRole.textContent = entry.role;
    if (bundleCodePreview) bundleCodePreview.textContent = entry.sample;
    if (bundleList) {
      bundleList.querySelectorAll('.bundle-file-btn').forEach((btn, i) => {
        btn.setAttribute('aria-selected', String(i === idx));
      });
    }
  }

  if (bundleList) {
    BUNDLE_FILES.forEach((f, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bundle-file-btn';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
      btn.innerHTML = `<span class="mono bundle-file-name">${idx + 1}. ${f.name}</span><span class="bundle-file-role">${f.role}</span>`;
      btn.addEventListener('click', () => selectBundleFile(idx));
      bundleList.appendChild(btn);
    });
    selectBundleFile(0);
  }

  // Copy CLI Commands
  document.querySelectorAll('.copy-cmd-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cmd = btn.getAttribute('data-copy') || '';
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(cmd).catch(() => {});
      }
      const orig = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => {
        btn.textContent = orig;
      }, 1600);
    });
  });

  // FAQ Accordion
  document.querySelectorAll('.faq-trigger').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const expanded = trigger.getAttribute('aria-expanded') === 'true';
      const panel = trigger.nextElementSibling;
      const icon = trigger.querySelector('span[aria-hidden="true"]');
      trigger.setAttribute('aria-expanded', String(!expanded));
      if (panel) panel.hidden = expanded;
      if (icon) icon.textContent = expanded ? '+' : '−';
    });
  });

  renderHeroStage();
  selectGallerySurface('map_board');
})();
