# Checks the desktop word card for real: starts a debug build of the app with
# LEXICOVE_TEST_CARD=1 (src-tauri/src/lib.rs opens a card a few seconds after start), waits for
# the card window to show, then captures it and fails if it is one flat colour (a blank black
# box, the bug fixed in 0.4.1). Needs the dev server on :5173 (npm run dev) for debug pages.
#
#   cargo build --manifest-path src-tauri/Cargo.toml
#   pwsh scripts/check-card.ps1
param(
  [string]$App = "src-tauri/target/debug/lexicove.exe",
  [int]$TimeoutSeconds = 60,
  [string]$Screenshot = "card-check.png"
)
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public static class CardCheck {
  public delegate bool EnumProc(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr p);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  // The card: the app's small visible window (the main one is much wider).
  public static int[] Find(uint target) {
    int[] found = null;
    EnumWindows((h, p) => {
      uint pid; GetWindowThreadProcessId(h, out pid);
      if (pid != target || !IsWindowVisible(h)) return true;
      RECT r; GetWindowRect(h, out r);
      int w = r.R - r.L;
      if (w > 200 && w < 900 && r.B - r.T > 150) { found = new int[] { r.L, r.T, w, r.B - r.T }; return false; }
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
"@
[void][CardCheck]::SetProcessDPIAware()

$env:LEXICOVE_TEST_CARD = '1'
$proc = Start-Process -FilePath $App -PassThru
try {
  $rect = $null
  for ($i = 0; $i -lt $TimeoutSeconds -and -not $rect; $i++) {
    Start-Sleep -Seconds 1
    $rect = [CardCheck]::Find([uint32]$proc.Id)
  }
  if (-not $rect) { throw "The word card did not show within $TimeoutSeconds s." }
  Write-Host "Card visible after about $i s: $($rect[2])x$($rect[3]) at $($rect[0]),$($rect[1])"

  Start-Sleep -Seconds 2   # let the page settle after showing
  $bitmap = New-Object System.Drawing.Bitmap $rect[2], $rect[3]
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.CopyFromScreen($rect[0], $rect[1], 0, 0, $bitmap.Size)
  $bitmap.Save($Screenshot, [System.Drawing.Imaging.ImageFormat]::Png)

  # A drawn card has text and buttons; a blank one is a single colour. Only the inside counts:
  # the window's edges include its shadow, where whatever lies behind the card shows through.
  $inset = 24
  $base = $bitmap.GetPixel($inset, [int]($rect[3] / 2))
  $different = 0; $total = 0
  for ($x = $inset; $x -lt $rect[2] - $inset; $x += 3) {
    for ($y = $inset; $y -lt $rect[3] - $inset; $y += 3) {
      $c = $bitmap.GetPixel($x, $y); $total++
      if ([Math]::Abs($c.R - $base.R) + [Math]::Abs($c.G - $base.G) + [Math]::Abs($c.B - $base.B) -gt 40) { $different++ }
    }
  }
  $graphics.Dispose(); $bitmap.Dispose()
  $share = [Math]::Round(100 * $different / $total, 2)
  Write-Host "Pixels unlike the background: $share %"
  if ($share -lt 0.5) { throw "The word card is blank (one flat colour). See $Screenshot." }
  Write-Host "The word card draws."
} finally {
  Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
}
