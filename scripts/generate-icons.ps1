# Generates the PWA PNG icons from scratch using System.Drawing.
# Usage: powershell -ExecutionPolicy Bypass -File scripts/generate-icons.ps1
# Run from the web/ directory. Requires Windows PowerShell (5.1+) or pwsh on Windows.
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$outDir = Join-Path $PSScriptRoot "..\public"
$outDir = [System.IO.Path]::GetFullPath($outDir)

function New-OneFamilyIcon {
    param(
        [int]$Size,
        [string]$FileName,
        [double]$ContentScale = 0.62
    )

    $bmp = New-Object System.Drawing.Bitmap $Size, $Size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    # Rounded gradient background
    $rect = New-Object System.Drawing.Rectangle 0, 0, $Size, $Size
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $radius = [int]($Size * 0.22)
    $d = $radius * 2
    $path.AddArc(0, 0, $d, $d, 180, 90)
    $path.AddArc($Size - $d, 0, $d, $d, 270, 90)
    $path.AddArc($Size - $d, $Size - $d, $d, $d, 0, 90)
    $path.AddArc(0, $Size - $d, $d, $d, 90, 90)
    $path.CloseFigure()

    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $rect,
        [System.Drawing.Color]::FromArgb(255, 78, 125, 255),
        [System.Drawing.Color]::FromArgb(255, 47, 69, 166),
        [System.Drawing.Drawing2D.LinearGradientMode]::Vertical
    )
    $g.FillPath($brush, $path)

    # Receipt body with zig-zag bottom
    $content = $Size * $ContentScale
    $w = $content * 0.62
    $h = $content * 0.9
    $x = ($Size - $w) / 2
    $y = ($Size - $h) / 2
    $teeth = 4
    $tooth = $w / ($teeth * 2.0)
    $zig = $h * 0.075

    $receipt = New-Object System.Drawing.Drawing2D.GraphicsPath
    $corner = $w * 0.1
    $receipt.AddArc([float]$x, [float]$y, [float]($corner * 2), [float]($corner * 2), 180, 90)
    $receipt.AddLine([float]($x + $w - $corner), [float]$y, [float]($x + $w), [float]($y + $corner))
    $receipt.AddLine([float]($x + $w), [float]($y + $h - $zig), [float]($x + $w), [float]($y + $h - $zig))
    for ($i = 0; $i -lt $teeth; $i++) {
        $right = $x + $w - ($i * 2 * $tooth)
        $receipt.AddLine([float]$right, [float]($y + $h - $zig), [float]($right - $tooth), [float]($y + $h))
        $receipt.AddLine([float]($right - $tooth), [float]($y + $h), [float]($right - 2 * $tooth), [float]($y + $h - $zig))
    }
    $receipt.AddLine([float]$x, [float]($y + $h - $zig), [float]$x, [float]($y + $corner))
    $receipt.AddArc([float]$x, [float]$y, [float]($corner * 2), [float]($corner * 2), 270, -90)
    $receipt.CloseFigure()

    $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
    $g.FillPath($white, $receipt)

    # Receipt text lines
    $lineBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 47, 69, 166))
    $softBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(140, 47, 69, 166))
    $faintBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(90, 47, 69, 166))
    $lx = $x + $w * 0.22
    $ly = $y + $h * 0.2
    $lh = $h * 0.055
    $g.FillRectangle($lineBrush, [float]$lx, [float]$ly, [float]($w * 0.36), [float]$lh)
    $g.FillRectangle($softBrush, [float]$lx, [float]($ly + $lh * 2.2), [float]($w * 0.5), [float]$lh)
    $g.FillRectangle($faintBrush, [float]$lx, [float]($ly + $lh * 4.4), [float]($w * 0.28), [float]$lh)

    $bmp.Save((Join-Path $outDir $FileName), [System.Drawing.Imaging.ImageFormat]::Png)

    $g.Dispose()
    $bmp.Dispose()
}

New-OneFamilyIcon -Size 192 -FileName "pwa-192x192.png"
New-OneFamilyIcon -Size 512 -FileName "pwa-512x512.png"
New-OneFamilyIcon -Size 512 -FileName "maskable-icon-512x512.png" -ContentScale 0.46
New-OneFamilyIcon -Size 180 -FileName "apple-touch-icon-180x180.png"
Write-Host "Icons written to $outDir"
