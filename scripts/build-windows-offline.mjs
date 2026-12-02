import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const RELEASE_DIR = path.join(ROOT_DIR, 'release');
const PKG_NAME = 'AvEsLuTion_Documentary_Studio_Windows_Offline';
const OUT_DIR = path.join(RELEASE_DIR, PKG_NAME);
const ZIP_PATH = path.join(RELEASE_DIR, `${PKG_NAME}.zip`);

function stripExternalFontLinks(html) {
  return html
    .replace(/^\s*<link[^>]+href=["']https?:\/\/fonts\.(?:googleapis|gstatic)\.com[^"']*["'][^>]*>\s*$/gim, '')
    .replace(/<link[^>]+href=["']https?:\/\/fonts\.(?:googleapis|gstatic)\.com[^"']*["'][^>]*>/gi, '')
    .replace(/\n{3,}/g, '\n\n');
}

function buildPowerShellServerScript() {
  return `param(
  [int]$Port = 0,
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$AppDir = [System.IO.Path]::GetFullPath((Join-Path $RootDir 'app'))

if (-not (Test-Path $AppDir)) {
  Write-Host "ERROR: Missing app directory at $AppDir" -ForegroundColor Red
  exit 1
}

$PortsToTry = if ($Port -gt 0) { @($Port) } else { 4173..4199 }
$Listener = $null
$SelectedPort = 0

foreach ($p in $PortsToTry) {
  $candidate = [System.Net.HttpListener]::new()
  $candidate.Prefixes.Add("http://localhost:$p/")
  try {
    $candidate.Start()
    $Listener = $candidate
    $SelectedPort = $p
    break
  } catch {
    try { $candidate.Close() } catch {}
  }
}

if ($null -eq $Listener) {
  Write-Host "ERROR: Could not bind any local port in $($PortsToTry[0])..$($PortsToTry[-1])." -ForegroundColor Red
  exit 1
}

$Url = "http://localhost:$SelectedPort/"
Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  AvEsLuTion Documentary Studio - Windows Offline Edition " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  Running locally at : $Url" -ForegroundColor Green
Write-Host "  App bundle folder  : $AppDir" -ForegroundColor Gray
Write-Host "  Stop server        : Press Ctrl+C or close this window" -ForegroundColor Yellow
Write-Host ""

if (-not $NoBrowser) {
  try {
    Start-Process $Url | Out-Null
  } catch {
    Write-Host "Open this URL manually in your browser: $Url" -ForegroundColor Yellow
  }
}

$MimeTypes = @{
  '.html' = 'text/html; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.mjs'  = 'application/javascript; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'
  '.ico'  = 'image/x-icon'
  '.txt'  = 'text/plain; charset=utf-8'
  '.wav'  = 'audio/wav'
  '.mp3'  = 'audio/mpeg'
}

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $Request = $Context.Request
    $Response = $Context.Response

    try {
      $RawPath = $Request.Url.AbsolutePath
      if ([string]::IsNullOrWhiteSpace($RawPath)) { $RawPath = '/' }

      if ($RawPath -like '/api/*' -or $RawPath -eq '/api') {
        $OfflineJson = '{"error":"Offline Windows package is running locally without a Gemini API server. Use Copy Autonomous 6-Topic Prompt, Import 6-Topic JSON, Copy Clean Script, and local audio upload instead."}'
        $Bytes = [System.Text.Encoding]::UTF8.GetBytes($OfflineJson)
        $Response.StatusCode = 503
        $Response.ContentType = 'application/json; charset=utf-8'
        $Response.ContentLength64 = $Bytes.Length
        $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
        continue
      }

      $RelPath = [System.Uri]::UnescapeDataString($RawPath.TrimStart('/'))
      if ([string]::IsNullOrWhiteSpace($RelPath)) {
        $RelPath = 'index.html'
      }

      $SafeRel = $RelPath.Replace('/', [System.IO.Path]::DirectorySeparatorChar)
      $CandidatePath = [System.IO.Path]::GetFullPath((Join-Path $AppDir $SafeRel))

      if (-not $CandidatePath.StartsWith($AppDir, [System.StringComparison]::OrdinalIgnoreCase)) {
        $Response.StatusCode = 403
        continue
      }

      if ((Test-Path $CandidatePath -PathType Container) -or (-not (Test-Path $CandidatePath -PathType Leaf))) {
        $CandidatePath = Join-Path $AppDir 'index.html'
      }

      $Ext = [System.IO.Path]::GetExtension($CandidatePath).ToLowerInvariant()
      $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { 'application/octet-stream' }
      $FileBytes = [System.IO.File]::ReadAllBytes($CandidatePath)

      $Response.StatusCode = 200
      $Response.ContentType = $ContentType
      $Response.Headers['Cache-Control'] = 'no-cache'
      $Response.ContentLength64 = $FileBytes.Length
      $Response.OutputStream.Write($FileBytes, 0, $FileBytes.Length)
    } catch {
      try {
        $Response.StatusCode = 500
      } catch {}
    } finally {
      try { $Response.OutputStream.Close() } catch {}
    }
  }
} finally {
  try { $Listener.Stop() } catch {}
  try { $Listener.Close() } catch {}
}
`;
}

function buildStartBat() {
  return [
    '@echo off',
    'title AvEsLuTion Documentary Studio (Windows Offline)',
    'cd /d "%~dp0"',
    'powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0studio_server.ps1"',
    'if errorlevel 1 (',
    '  echo.',
    '  echo Failed to start AvEsLuTion Documentary Studio local server.',
    '  echo You can still open AvEsLuTion_Documentary_Studio_Offline.html directly in Edge or Chrome.',
    '  pause',
    ')',
    '',
  ].join('\r\n');
}

function buildReadme() {
  return [
    'AvEsLuTion Documentary Studio — Windows Offline Package',
    '=======================================================',
    'No Node.js, Bun, Python, or internet connection required to run the Studio UI.',
    '',
    'OPTION 1: RECOMMENDED LAUNCHER (Start_Studio.bat)',
    '-------------------------------------------------',
    '1. If you downloaded this as a .zip file on Windows:',
    '   Right-click the .zip -> Properties -> check "Unblock" -> Apply, then extract.',
    '2. Double-click "Start_Studio.bat".',
    '3. Windows PowerShell starts a local offline server (http://localhost:4173+)',
    '   and opens the Studio automatically in your default browser.',
    '4. Leave the black console window open while using the Studio; close it or',
    '   press Ctrl+C when finished.',
    '',
    'OPTION 2: SINGLE-FILE STANDALONE HTML',
    '-------------------------------------',
    'Double-click "AvEsLuTion_Documentary_Studio_Offline.html" to open the entire',
    'Studio directly in Chrome or Microsoft Edge as a single self-contained file.',
    '(Note: Option 1 is recommended for full browser clipboard & localStorage support.)',
    '',
    '100% OFFLINE PRODUCTION WORKFLOW',
    '--------------------------------',
    'Step 1 (Format): Choose AvEsLuTion Master Cinema (14-file Original Skill Pack)',
    '  or Quick Board (7-file), aspect ratio (16:9 / 9:16 / 1:1), runtime, & theme.',
    'Step 2 (Topic & AI Pack):',
    '  - Pick across Recent News, Malaysian Historical, Biological & Animal, World',
    '    Historical, and UFO/UAP offline, OR',
    '  - Click "Copy Autonomous 6-Topic Prompt", paste into Gemini Web Chat,',
    '    and import the 6-topic JSON pack right back into Step 2.',
    'Step 3 (Voice & Beats):',
    '  - Copy the clean narration script for AvEsLution_Voice:',
    '    https://avescheong.github.io/AvEsLution_Voice/',
    '    or drop your local vo.mp3 / vo.wav file directly onto the dropzone.',
    '  - Preview the Live Master Cinema Stage (including Vintage 2D Silent-Film',
    '    cutaways), pin custom archival images per beat, and toggle Autonomous Gemini',
    '    Direction or manual Editable Beat Sheet.',
    'Step 4 (Export):',
    '  - Download the complete 14-file Master Cinema .zip bundle (full Original',
    '    Skill Pack: board_engine.py, vintage_engine.py, sound_bed.py, align_timing.py,',
    '    splice.sh, mix_and_mux.sh, SKILL.md, plus brief, cues & prompt) or 7-file',
    '    Quick Board .zip.',
    '',
    'Note: Live API buttons ("Fetch 6 Live Topics (API)", "Generate Built-In Voiceover")',
    'require the server with a GEMINI_API_KEY and intentionally stay offline here;',
    'use the Copy Prompt + JSON Import + local audio workflow instead.',
    '',
  ].join('\r\n');
}

async function main() {
  const viteCliPath = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!fs.existsSync(viteCliPath)) {
    throw new Error('Vite is not installed. Run "bun install" first.');
  }

  console.log('1/4 Building production bundle with Vite (--base=./)...');
  execFileSync(process.execPath, [viteCliPath, 'build', '--base=./'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });

  const distHtmlPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(distHtmlPath)) {
    throw new Error(`Expected ${distHtmlPath} after Vite build.`);
  }
  const rawDistHtml = fs.readFileSync(distHtmlPath, 'utf8');

  const jsMatch = rawDistHtml.match(/<script[^>]+src=["']\.?\/?(assets\/[^"']+\.js)["'][^>]*><\/script>/i);
  const cssMatch = rawDistHtml.match(/<link[^>]+href=["']\.?\/?(assets\/[^"']+\.css)["'][^>]*>/i);
  if (!jsMatch || !cssMatch) {
    throw new Error('Could not locate built JS or CSS asset references in dist/index.html.');
  }

  const jsRelPath = jsMatch[1];
  const cssRelPath = cssMatch[1];
  const jsAbsPath = path.join(DIST_DIR, jsRelPath);
  const cssAbsPath = path.join(DIST_DIR, cssRelPath);
  const jsCode = fs.readFileSync(jsAbsPath, 'utf8');
  const cssCode = fs.readFileSync(cssAbsPath, 'utf8');

  console.log('2/4 Preparing Windows offline directory...');
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  const appAssetsDir = path.join(OUT_DIR, 'app', 'assets');
  fs.mkdirSync(appAssetsDir, { recursive: true });

  const offlineAppHtml = stripExternalFontLinks(rawDistHtml);
  fs.writeFileSync(path.join(OUT_DIR, 'app', 'index.html'), offlineAppHtml, 'utf8');
  fs.copyFileSync(jsAbsPath, path.join(OUT_DIR, 'app', jsRelPath));
  fs.copyFileSync(cssAbsPath, path.join(OUT_DIR, 'app', cssRelPath));

  console.log('3/4 Building single-file standalone HTML (IIFE + inlined CSS)...');
  const iifeResult = await transform(jsCode, {
    format: 'iife',
    target: 'es2022',
    minify: true,
  });
  const safeInlineJs = iifeResult.code.replace(/<\/script/gi, '<\\/script');

  let singleFileHtml = offlineAppHtml
    .replace(cssMatch[0], `<style>\n${cssCode}\n</style>`)
    .replace(jsMatch[0], '');

  const bodyCloseIdx = singleFileHtml.lastIndexOf('</body>');
  if (bodyCloseIdx === -1) {
    throw new Error('Missing </body> tag in offline HTML template.');
  }
  singleFileHtml =
    singleFileHtml.slice(0, bodyCloseIdx) +
    `<script>\n${safeInlineJs}\n</script>\n` +
    singleFileHtml.slice(bodyCloseIdx);

  fs.writeFileSync(
    path.join(OUT_DIR, 'AvEsLuTion_Documentary_Studio_Offline.html'),
    singleFileHtml,
    'utf8',
  );
  fs.writeFileSync(path.join(OUT_DIR, 'studio_server.ps1'), buildPowerShellServerScript(), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'Start_Studio.bat'), buildStartBat(), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'README_WINDOWS_OFFLINE.txt'), buildReadme(), 'utf8');

  console.log('4/4 Creating distributable ZIP archive...');
  fs.rmSync(ZIP_PATH, { force: true });
  execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-ExecutionPolicy',
      'Bypass',
      '-Command',
      `Compress-Archive -Path "${OUT_DIR}" -DestinationPath "${ZIP_PATH}" -Force`,
    ],
    { cwd: ROOT_DIR, stdio: 'inherit' },
  );

  const zipSizeKb = (fs.statSync(ZIP_PATH).size / 1024).toFixed(1);
  const singleHtmlKb = (
    fs.statSync(path.join(OUT_DIR, 'AvEsLuTion_Documentary_Studio_Offline.html')).size / 1024
  ).toFixed(1);

  console.log('');
  console.log('Windows offline package built successfully:');
  console.log(`  Folder : ${OUT_DIR}`);
  console.log(`  ZIP    : ${ZIP_PATH} (${zipSizeKb} KB)`);
  console.log(`  Single : AvEsLuTion_Documentary_Studio_Offline.html (${singleHtmlKb} KB)`);
}

main().catch((err) => {
  console.error('Failed to build Windows offline package:', err);
  process.exit(1);
});
