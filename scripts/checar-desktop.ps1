# Verificação semiautomática da integração dos cards com a área de trabalho.
# Uso (com o DeskGlass aberto):
#   powershell -ExecutionPolicy Bypass -File scripts\checar-desktop.ps1 -Acao estado
#   ... -Acao win-d   (pressiona Win+D, verifica, captura a tela e pressiona Win+D de novo)
#   ... -Acao win-m   (pressiona Win+M, verifica, captura a tela e restaura com Win+Shift+M)
#   ... -Acao print   (só captura a tela)
param(
    [ValidateSet('estado', 'win-d', 'win-m', 'print')]
    [string]$Acao = 'estado',
    [string]$Saida = (Join-Path $env:TEMP 'deskglass-checagem.png')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class DgWin {
    public delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc p, IntPtr l);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr GetWindowLongPtr(IntPtr h, int i);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string n);
    [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int attr, out int v, int size);
    public static List<IntPtr> ZOrder() {
        var list = new List<IntPtr>();
        EnumWindows((h, l) => { list.Add(h); return true; }, IntPtr.Zero);
        return list; // de cima para baixo
    }
    public static string Text(IntPtr h) { var s = new StringBuilder(256); GetWindowText(h, s, 256); return s.ToString(); }
    public static string Cls(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
    public static bool Cloaked(IntPtr h) { int v; return DwmGetWindowAttribute(h, 14, out v, 4) == 0 && v != 0; }
    public static void Keys(byte[] down) {
        foreach (var k in down) keybd_event(k, 0, 0, UIntPtr.Zero);
        for (int i = down.Length - 1; i >= 0; i--) keybd_event(down[i], 0, 2, UIntPtr.Zero);
    }
}
'@
[void][DgWin]::SetProcessDPIAware()

function Get-Estado {
    $z = [DgWin]::ZOrder()
    $progman = [DgWin]::FindWindow('Progman', [NullString]::Value)
    $progmanIdx = $z.IndexOf($progman)
    $cards = @()
    $apps = @()
    for ($i = 0; $i -lt $z.Count; $i++) {
        $h = $z[$i]
        if (-not [DgWin]::IsWindowVisible($h) -or [DgWin]::Cloaked($h)) { continue }
        $title = [DgWin]::Text($h)
        $ex = [DgWin]::GetWindowLongPtr($h, -20).ToInt64()
        $owner = [DgWin]::GetWindowLongPtr($h, -8)
        if ($title -like 'DeskGlass card*') {
            $cards += [pscustomobject]@{
                Card = $title; Z = $i; Minimizado = [DgWin]::IsIconic($h)
                ToolWindow = [bool]($ex -band 0x80); DonoProgman = ($owner -eq $progman)
            }
        } elseif ($title -and -not ($ex -band 0x80) -and $owner -eq [IntPtr]::Zero -and -not [DgWin]::IsIconic($h) -and $i -lt $progmanIdx) {
            $apps += [pscustomobject]@{ Janela = $title; Z = $i }
        }
    }
    [pscustomobject]@{ ProgmanZ = $progmanIdx; Cards = $cards; Apps = $apps }
}

function Show-Estado($rotulo) {
    $e = Get-Estado
    Write-Output "== $rotulo =="
    Write-Output ("Progman na posição Z {0}" -f $e.ProgmanZ)
    $e.Cards | Format-Table -AutoSize | Out-String | Write-Output
    $acimaDosCards = @($e.Apps | Where-Object { $e.Cards.Count -gt 0 -and $_.Z -gt ($e.Cards | Measure-Object Z -Minimum).Minimum })
    $visiveis = @($e.Cards | Where-Object { -not $_.Minimizado -and $_.Z -lt $e.ProgmanZ }).Count
    Write-Output ("Cards visíveis acima da área de trabalho: {0}/{1}" -f $visiveis, $e.Cards.Count)
    Write-Output ("Janelas de apps visíveis abaixo de algum card (deveria ser 0): {0}" -f $acimaDosCards.Count)
    if ($acimaDosCards.Count) { $acimaDosCards | Format-Table -AutoSize | Out-String | Write-Output }
}

function Save-Print($arquivo) {
    $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
    $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CopyFromScreen($b.Left, $b.Top, 0, 0, $bmp.Size)
    $bmp.Save($arquivo, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose()
    Write-Output "Captura salva em $arquivo"
}
Add-Type -AssemblyName System.Windows.Forms

switch ($Acao) {
    'estado' { Show-Estado 'Estado atual' }
    'print' { Save-Print $Saida }
    'win-d' {
        Show-Estado 'Antes do Win+D'
        [DgWin]::Keys([byte[]](0x5B, 0x44)); Start-Sleep -Milliseconds 1500
        Show-Estado 'Depois do Win+D'
        Save-Print $Saida
        [DgWin]::Keys([byte[]](0x5B, 0x44)); Start-Sleep -Milliseconds 1200
        Show-Estado 'Depois do segundo Win+D'
    }
    'win-m' {
        Show-Estado 'Antes do Win+M'
        [DgWin]::Keys([byte[]](0x5B, 0x4D)); Start-Sleep -Milliseconds 1500
        Show-Estado 'Depois do Win+M'
        Save-Print $Saida
        [DgWin]::Keys([byte[]](0x5B, 0x10, 0x4D)); Start-Sleep -Milliseconds 1200
        Show-Estado 'Depois do Win+Shift+M'
    }
}
