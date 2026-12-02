import type { AspectRatio, BeatRecipe, SurfaceId, TopicCategory, TopicOption, TtsVoiceName } from '../types/studio';

export const BRAND_NAME = 'AvEsLuTion - Documentary Videos Template';
export const VOICE_REPO_URL = 'https://avescheong.github.io/AvEsLution_Voice/';

export const FORMAT_CONFIG: Record<
  AspectRatio,
  { width: number; height: number; res: string; label: string; shortLabel: string }
> = {
  '16:9': { width: 1920, height: 1080, res: '1920x1080', label: '16:9 YouTube', shortLabel: '1920×1080' },
  '9:16': { width: 1080, height: 1920, res: '1080x1920', label: '9:16 Shorts', shortLabel: '1080×1920' },
  '1:1': { width: 1080, height: 1080, res: '1080x1080', label: '1:1 Square', shortLabel: '1080×1080' },
};

export const DURATION_PRESETS: Array<{ seconds: number; label: string }> = [
  { seconds: 60, label: '60s' },
  { seconds: 90, label: '90s' },
  { seconds: 180, label: '3 min' },
  { seconds: 300, label: '5 min' },
  { seconds: 600, label: '10 min' },
];

export type SurfacePattern = 'cartography' | 'broadsheet' | 'corkboard' | 'chalkboard' | 'cyber_hud';

export const SURFACE_CONFIG: Record<
  SurfaceId,
  {
    name: string;
    description: string;
    pattern: SurfacePattern;
    hex: string;
    gridHex: string;
    cardHex: string;
    inkHex: string;
    accentHex: string;
    secondaryAccentHex: string;
    cardDark?: boolean;
    bgr: [number, number, number];
  }
> = {
  map_board: {
    name: 'Map Board',
    description: 'Ocean navy · Maps, routes & geopolitics',
    pattern: 'cartography',
    hex: '#0e2a3b',
    gridHex: '#1b465e',
    cardHex: '#f4ecd8',
    inkHex: '#102430',
    accentHex: '#e11d48',
    secondaryAccentHex: '#38bdf8',
    bgr: [59, 42, 14],
  },
  paper_press: {
    name: 'Paper Press',
    description: 'Newsprint cream · Journalism & finance',
    pattern: 'broadsheet',
    hex: '#e9e0ca',
    gridHex: '#d0c4a8',
    cardHex: '#fcfaf3',
    inkHex: '#18181b',
    accentHex: '#b91c1c',
    secondaryAccentHex: '#475569',
    bgr: [202, 224, 233],
  },
  scrapbook_dossier: {
    name: 'Scrapbook Dossier',
    description: 'Warm corkboard · Mysteries & biographies',
    pattern: 'corkboard',
    hex: '#7c5838',
    gridHex: '#69482c',
    cardHex: '#f4e7c8',
    inkHex: '#23180f',
    accentHex: '#dc2626',
    secondaryAccentHex: '#d97706',
    bgr: [56, 88, 124],
  },
  chalk_case_board: {
    name: 'Chalk Case Board',
    description: 'Slate green · Crime boards & cold cases',
    pattern: 'chalkboard',
    hex: '#1d3c2e',
    gridHex: '#2b5441',
    cardHex: '#eef2e6',
    inkHex: '#13261d',
    accentHex: '#f59e0b',
    secondaryAccentHex: '#f43f5e',
    bgr: [46, 60, 29],
  },
  digital_coda: {
    name: 'Digital Coda',
    description: 'Cyber HUD · Tech, radar & data trails',
    pattern: 'cyber_hud',
    hex: '#070d1f',
    gridHex: '#13274a',
    cardHex: '#0f1d38',
    inkHex: '#e2e8f0',
    accentHex: '#06b6d4',
    secondaryAccentHex: '#3b82f6',
    cardDark: true,
    bgr: [31, 13, 7],
  },
};

export const BEAT_RECIPES: Array<{ id: BeatRecipe; label: string; hint: string }> = [
  { id: 'REVEAL_PHOTO', label: 'Reveal Photo', hint: 'Archival photo card pin-in' },
  { id: 'YEAR_CARD', label: 'Year Card', hint: 'Bold timeline date marker' },
  { id: 'NAME_TAG', label: 'Name Tag', hint: 'Key figure dossier card' },
  { id: 'DOC_FOCUS', label: 'Doc Focus', hint: 'Highlighted document excerpt' },
  { id: 'THESIS', label: 'Thesis', hint: 'Full-frame investigative pull-quote' },
  { id: 'STAMP', label: 'Stamp', hint: 'Classified red ink impact stamp' },
  { id: 'CONNECT', label: 'Connect', hint: 'Red string node-to-node link' },
  { id: 'NETWORK_REVEAL', label: 'Network Reveal', hint: 'Multi-node evidence cluster' },
  { id: 'VINTAGE_2D_INSERT', label: 'Vintage 2D Insert', hint: 'Archival cutaway graphic frame' },
  { id: 'TITLE_GLITCH', label: 'Title Glitch', hint: 'Closing title & tagline lockup' },
];

export const BEAT_MOTIONS: Array<{ id: import('../types/studio').BeatMotion; label: string }> = [
  { id: 'zoom_in', label: 'Zoom In' },
  { id: 'zoom_out', label: 'Zoom Out' },
  { id: 'pan_left', label: 'Pan Left' },
  { id: 'pan_right', label: 'Pan Right' },
  { id: 'static', label: 'Static' },
];

export const CATEGORY_LABELS: Record<TopicCategory, string> = {
  recent_news: 'Recent News',
  malaysian_historical: 'Malaysian Historical',
  biological_animal: 'Biological & Animal',
  historical: 'World Historical',
  ufo: 'UFO / UAP',
};

export const TTS_VOICES: Array<{ id: TtsVoiceName; label: string; tone: string }> = [
  { id: 'Charon', label: 'Charon', tone: 'Deep investigative narrator' },
  { id: 'Kore', label: 'Kore', tone: 'Crisp documentary anchor' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Authoritative historical baritone' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Measured modern explainer' },
  { id: 'Puck', label: 'Puck', tone: 'Energetic short-form host' },
];

export const TTS_STYLES: Array<{ id: string; label: string; prompt: string }> = [
  {
    id: 'investigative',
    label: 'Investigative Documentary',
    prompt: 'Measured, clear, authoritative investigative documentary narrator with natural pauses between sentences',
  },
  {
    id: 'broadcast',
    label: 'Broadcast Newsroom',
    prompt: 'Crisp, factual, articulate broadcast newsroom narrator with steady 140 WPM cadence',
  },
  {
    id: 'suspense',
    label: 'Archival Mystery',
    prompt: 'Low-key, intriguing archival documentary voice, calm and deliberate with subtle tension',
  },
];

export const CURATED_TOPICS: TopicOption[] = [
  {
    id: 'sarajevo-1914',
    title: 'Sarajevo 1914: The Spark That Ignited World War I',
    subtitle: 'THE SPARK',
    category: 'historical',
    surface: 'map_board',
    premise: 'How a wrong turn at Latin Bridge turned a local political assassination into a global war.',
    starterScript:
      'How did the assassination of one man help plunge Europe into World War I? On June 28, 1914, Archduke Franz Ferdinand, heir to the throne of Austria-Hungary, arrived in Sarajevo with his wife, Sophie. By the end of the morning, both would be dead, and within weeks Europe would be heading toward war. During the royal visit, a first bomb attack failed along the riverfront. Later, route confusion stalled the archduke’s open car directly beside nineteen-year-old Gavrilo Princip at Latin Bridge. Two shots echoed across the street, triggering alliance treaties that reshaped the twentieth century forever.',
  },
  {
    id: 'malacca-1511',
    title: '1511: The Fall of Malacca & The Spice Trade Chokepoint',
    subtitle: 'STRAIT OF MALACCA',
    category: 'malaysian_historical',
    surface: 'map_board',
    premise: 'How Portuguese fleets targeted the single narrow maritime strait that controlled global spice wealth.',
    starterScript:
      'In the summer of 1511, eighteen Portuguese warships anchored off the river mouth of Malacca, the richest maritime crossroads in Southeast Asia. Whoever controlled this narrow strait taxed every shipment of cloves, nutmeg, silk, and tin moving between China and the Indian Ocean. Sultan Mahmud Shah defended the wooden bridge linking the royal palace to the trading quarters across the river. After an initial assault stalled against war elephants and poisoned arrows, Afonso de Albuquerque seized a towering Chinese junk to storm the bridge at high tide. Once the bridge fell, global maritime trade shifted from Asian sultanates to European empires for centuries.',
  },
  {
    id: 'kuala-lumpur-1975-aia',
    title: '1975 Kuala Lumpur: The AIA Building Hostage Crisis',
    subtitle: 'NINTH FLOOR STANDOFF',
    category: 'malaysian_historical',
    surface: 'chalk_case_board',
    premise: 'Reconstructing the tense 79-hour diplomatic standoff inside Jalan Ampang’s AIA Building.',
    starterScript:
      'On the morning of August fourth, 1975, armed militants slipped past security at the American International Assurance building on Jalan Ampang in Kuala Lumpur and seized the ninth floor. Inside, fifty-three hostages—including the American consul and Swedish chargé d’affaires—were held behind barricaded glass offices. Police sealed off the heart of the capital while Malaysian cabinet ministers coordinated nonstop negotiations across three continents. Over seventy-nine tense hours, diplomatic cables flew between Kuala Lumpur, Tokyo, and Tripoli to secure a safe exchange without bloodshed inside the tower. When a chartered jet finally lifted off from Subang Airport, every hostage walked out alive.',
  },
  {
    id: 'malayan-tiger-belum',
    title: 'The Malayan Tiger: Ghost of the Belum Rainforest',
    subtitle: 'APEX CORRIDOR',
    category: 'biological_animal',
    surface: 'chalk_case_board',
    premise: 'Camera-trap grids in Perak expose how fewer than 150 Malayan tigers navigate fragmented jungle corridors.',
    starterScript:
      'Deep inside the ancient dipterocarp canopy of Royal Belum in northern Malaysia, motion-triggered trail cameras capture one of the rarest silhouettes on Earth. Fewer than one hundred fifty Malayan tigers survive in the wild, patrolling dense ridge lines where highway viaducts slice across historic hunting grounds. Acoustic sensors hidden along mossy riverbanks track barking deer and wild boar—the critical prey base sustaining every female cub. When poachers string steel cable snares along hidden salt licks, a single loss ripples across an entire breeding valley. Conservation rangers now patrol these green corridors day and night to keep an apex predator from vanishing into myth.',
  },
  {
    id: 'hydrothermal-hunters',
    title: 'Deep-Sea Hydrothermal Hunters: Life Without Sunlight',
    subtitle: 'ABYSSAL FIRE',
    category: 'biological_animal',
    surface: 'digital_coda',
    premise: 'How blind shrimp and armored vent snails thrive beside 380-degree volcanic chimneys in total darkness.',
    starterScript:
      'Two thousand meters beneath the ocean surface, sunlight vanishes completely and crushing water pressure exceeds two hundred atmospheres. Yet clustered around superheated black smoker chimneys, dense colonies of blind shrimp and iron-plated snails thrive beside toxic plumes hotter than molten lead. Instead of photosynthesis, specialized bacteria inside their gills harvest hydrogen sulfide gas straight from Earth’s volcanic crust to manufacture food. Infrared cameras mounted on remotely operated submersibles reveal shrimp crowding millimeters from scalding mineral vents without boiling alive. Out in the pitch-black abyss, chemosynthesis rewrote biology’s rules for where complex life can begin.',
  },
  {
    id: 'export-control-probe',
    title: 'The Export Control Probe: How AI Chips Crossed Borders',
    subtitle: 'THE SILICON TRAIL',
    category: 'recent_news',
    surface: 'paper_press',
    premise: 'Tracing how restricted high-density GPUs moved through shell distributors despite export bans.',
    starterScript:
      'When export bans tighten around cutting-edge silicon, the supply chain rarely stops; it reroutes. Trade manifests and corporate registries show how restricted accelerator shipments were broken down into smaller commercial lots across transit hubs. Newly registered trading firms with minimal office footprints appeared on customs invoices weeks before high-density server racks moved across borders. Investigators comparing serial ranges against cloud deployment clusters uncovered a quiet gray market built on dual-use exemptions. Follow the freight paperwork, and a single pallet of graphics cards tells the story of modern technological competition.',
  },
  {
    id: 'operation-dark-cable',
    title: 'Operation Dark Cable: Undersea Fiber Disruptions',
    subtitle: 'BENEATH THE SEABED',
    category: 'recent_news',
    surface: 'map_board',
    premise: 'Mapping anchor-drag incidents and transponder blackouts across critical subsea internet corridors.',
    starterScript:
      'Over ninety-five percent of intercontinental internet traffic does not travel by satellite; it runs through fiber-optic cables no thicker than a garden hose resting on the ocean floor. When two strategic subsea links went dark within twenty-four hours, maritime analysts pulled automated identification system tracks from the corridor. One cargo vessel had slowed sharply right above the cable route, dragging heavy steel across the seabed for miles. Repair ships raced against winter swells to splice hair-thin glass strands hundreds of meters below the surface. In an interconnected world, the quietest chokepoints lie far beneath the waves.',
  },
  {
    id: 'sovereign-gold-wave',
    title: 'The Sovereign Gold Repatriation Wave',
    subtitle: 'VAULT TO VAULT',
    category: 'recent_news',
    surface: 'digital_coda',
    premise: 'Why central banks quietly shifted hundreds of tons of physical bullion back into domestic vaults.',
    starterScript:
      'For decades, keeping national gold reserves inside foreign financial capitals was treated as routine efficiency. Then freezing sovereign assets became a front-line geopolitical tool, and reserve managers began auditing where their physical bars actually sat. Armored airlifts and discreet rail convoys moved hundreds of metric tons of stamped bullion back into domestic central bank vaults. Public balance sheets showed steady holdings, yet custody reports revealed a historic geographic shift. In an era of instant digital ledgers, physical possession quietly returned to the center of monetary strategy.',
  },
  {
    id: 'shadow-fleet-tankers',
    title: 'The Shadow Fleet: Tracking Sanctioned Oil Tankers',
    subtitle: 'GHOST TRANSPONDERS',
    category: 'recent_news',
    surface: 'map_board',
    premise: 'Reconstructing ship-to-ship transfers and spoofed maritime coordinates from open radar logs.',
    starterScript:
      'On public shipping maps, an aging oil tanker appeared to drift peacefully in open water for four straight days. Synthetic aperture radar imagery from orbit told a completely different story. Hundreds of nautical miles away, the same hull sat lashed side-by-side to a second vessel, pumping crude oil in total radio silence. By looping falsified GPS coordinates and rotating flags of convenience every few months, an armada of uninsured tankers slipped past traditional port oversight. Open-source satellite tracking has turned the high seas into a forensic puzzle solved one wake pattern at a time.',
  },
  {
    id: 'operation-mincemeat',
    title: 'Operation Mincemeat (1943): The Corpse That Fooled an Army',
    subtitle: 'THE BRIEFCASE',
    category: 'historical',
    surface: 'scrapbook_dossier',
    premise: 'How British intelligence planted forged invasion plans off Spain to mask the Sicily landing.',
    starterScript:
      'In April 1943, a Spanish fisherman spotted the body of a British Royal Marines officer drifting near Huelva, a leather briefcase still chained to his belt. Inside were personal love letters, theater ticket stubs, and a confidential letter implying Allied forces would invade Greece and Sardinia instead of Sicily. Every single detail had been crafted inside a basement room in Whitehall around a fictional identity named Major William Martin. German intelligence photographed the documents and shifted entire armored divisions away from the real target. When Allied troops landed on Sicily, one of history’s boldest deceptions had already saved tens of thousands of lives.',
  },
  {
    id: 'antwerp-diamond-heist',
    title: 'The Antwerp Diamond Vault Heist (2003)',
    subtitle: 'IMPOSSIBLE VAULT',
    category: 'historical',
    surface: 'chalk_case_board',
    premise: 'How a five-person crew bypassed 10 layers of magnetic, seismic, and Doppler security.',
    starterScript:
      'Two floors beneath the Antwerp Diamond Center sat a steel vault protected by ten overlapping security barriers, from infrared heat sensors to Doppler radar and a magnetic lock with one hundred million combinations. Over a quiet February weekend in 2003, a five-person crew walked past every single sensor without tripping one alarm. For two years, they had rented an office upstairs, studied the guard routines, cloned the vault key, and built a full-scale replica to rehearse in total darkness. More than one hundred million dollars in loose gems vanished before Monday morning. Their downfall came not from the vault’s high-tech defenses, but from a half-eaten salami sandwich left beside a highway.',
  },
  {
    id: 'uss-nimitz-2004',
    title: 'USS Nimitz 2004: The Tic-Tac Radar Encounter',
    subtitle: 'FLIR1 ARCHIVE',
    category: 'ufo',
    surface: 'map_board',
    premise: 'Cross-referencing AEGIS SPY-1 radar drops from 80,000 feet with F/A-18 visual intercepts.',
    starterScript:
      'For nearly two weeks off the coast of Southern California in November 2004, radar operators aboard the USS Princeton tracked anomalous returns dropping from eighty thousand feet to sea level in less than a second. On November fourteenth, two F/A-18 Super Hornets from the USS Nimitz were vectored toward a patch of churning white water under a clear sky. Hovering just above the waves was a smooth, white, forty-foot object shaped like a Tic-Tac, with no visible wings, rotors, or exhaust plume. As the lead pilot circled down for a closer look, the object mirrored his climb and accelerated beyond visual range in an instant. A second crew later captured the target on infrared video, turning a routine training exercise into the most scrutinized radar case in modern aviation.',
  },
  {
    id: 'rendlesham-forest-1980',
    title: 'Rendlesham Forest (1980): The Halt Memo',
    subtitle: 'RAF BENTWATERS',
    category: 'ufo',
    surface: 'chalk_case_board',
    premise: 'Examining Lt. Col. Charles Halt’s official memo, radiation readings, and cassette tape.',
    starterScript:
      'In late December 1980, security airmen stationed near RAF Woodbridge in Suffolk reported unusual lights descending into the pine trees of Rendlesham Forest. Two nights later, deputy base commander Lieutenant Colonel Charles Halt led a small patrol into the woods carrying a Geiger counter, light amplifiers, and a pocket microcassette recorder. On the audio tape, Halt narrates elevated radiation readings inside three triangular ground depressions before a pulsing red light weaves silently between the trees. Weeks later, his signed memorandum to the British Ministry of Defence became one of the rare official military accounts of an unexplained nighttime encounter. Four decades on, the Halt memo and tape remain a benchmark case study in how physical evidence meets eyewitness perception.',
  },
  {
    id: 'belgian-wave-1989',
    title: 'The Belgian Wave (1989–1990): F-16 Lock-On Logs',
    subtitle: 'BLACK TRIANGLE',
    category: 'ufo',
    surface: 'map_board',
    premise: 'Analyzing Belgian Air Force radar lock data and ground-station confirmations during the 1990 intercept.',
    starterScript:
      'On the night of March thirtieth, 1990, police officers and civilians across Belgium reported a silent, triangular craft with three bright lights moving slowly across the night sky. Ground radar stations at Glons and Semmerzake detected an uncorrelated target and scrambled two F-16 Fighting Falcons from Beauvechain Air Base. Over the next hour, the pilots achieved brief onboard radar locks, only to watch the target plunge thousands of feet and accelerate from one hundred fifty knots to supersonic speed without producing a sonic boom. Days later, the Belgian Air Force took the extraordinary step of holding a public press conference to share its radar recordings. Even with full telemetry on the table, the maneuvers logged that night defied every conventional aircraft profile on record.',
  },
];
