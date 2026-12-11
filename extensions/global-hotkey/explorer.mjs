import { execFile } from "node:child_process";

/**
 * Selected file paths of the Explorer window (or desktop) with this HWND.
 * Uses the Shell COM API through PowerShell — only called once per drag.
 */
const SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
$target = [int64]$env:WHEEL_HWND
$shell = New-Object -ComObject Shell.Application
$paths = @()
foreach ($w in $shell.Windows()) {
  # Explorer tabs share one top-level HWND; the tab being dragged from has a selection.
  if ($w.HWND -eq $target) {
    $found = @()
    foreach ($i in $w.Document.SelectedItems()) { $found += $i.Path }
    if ($found.Count -gt 0) { $paths = $found; break }
  }
}
if ($paths.Count -eq 0) {
  $hwnd = 0
  $desktop = $shell.Windows().FindWindowSW(0, 0, 8, [ref]$hwnd, 1)
  if ($desktop) {
    foreach ($i in $desktop.Document.SelectedItems()) { $paths += $i.Path }
  }
}
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$paths | ConvertTo-Json -Compress
`;

export function selectedExplorerFiles(hwnd) {
  return new Promise((resolve) => {
    const encoded = Buffer.from(SCRIPT, "utf16le").toString("base64");
    execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-STA",
        "-ExecutionPolicy",
        "Bypass",
        "-EncodedCommand",
        encoded,
      ],
      {
        env: { ...process.env, WHEEL_HWND: String(hwnd) },
        windowsHide: true,
        timeout: 8000,
        maxBuffer: 1024 * 1024,
      },
      (err, stdout) => {
        if (err) return resolve([]);
        const text = stdout.toString().trim();
        if (!text) return resolve([]);
        try {
          const parsed = JSON.parse(text);
          resolve(Array.isArray(parsed) ? parsed : [parsed]);
        } catch {
          resolve([]);
        }
      },
    );
  });
}
