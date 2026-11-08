Add-Type -AssemblyName System.Drawing

$logoPath = Join-Path $PSScriptRoot '..\public\Viola-Logo.png'
$outputPath = Join-Path $PSScriptRoot '..\public\viola-og.png'
$logoPath = [System.IO.Path]::GetFullPath($logoPath)
$outputPath = [System.IO.Path]::GetFullPath($outputPath)

$width = 1200
$height = 630
$bitmap = [System.Drawing.Bitmap]::new($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

function New-Brush([string] $color) {
    return [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml($color))
}

function Fill-RoundedRectangle($graphics, $brush, [float] $x, [float] $y, [float] $w, [float] $h, [float] $radius) {
    $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $diameter = $radius * 2
    $path.AddArc($x, $y, $diameter, $diameter, 180, 90)
    $path.AddArc($x + $w - $diameter, $y, $diameter, $diameter, 270, 90)
    $path.AddArc($x + $w - $diameter, $y + $h - $diameter, $diameter, $diameter, 0, 90)
    $path.AddArc($x, $y + $h - $diameter, $diameter, $diameter, 90, 90)
    $path.CloseFigure()
    $graphics.FillPath($brush, $path)
    $path.Dispose()
}

$background = New-Brush '#F7F3E8'
$ink = New-Brush '#44443E'
$muted = New-Brush '#77766D'
$gold = New-Brush '#D8C58B'
$deepGold = New-Brush '#9B8958'
$white = New-Brush '#FFFFFF'
$pale = New-Brush '#EEE7D3'
$graphics.Clear([System.Drawing.Color]::White)
$graphics.FillRectangle($background, 0, 0, $width, $height)
$graphics.FillEllipse($pale, 798, -260, 650, 650)
$graphics.FillEllipse($gold, 1024, 468, 220, 220)

# Left title and action.
$smallLogo = [System.Drawing.Image]::FromFile($logoPath)
$graphics.DrawImage($smallLogo, [System.Drawing.Rectangle]::new(82, 74, 48, 39))
$smallLogo.Dispose()
$agencyFont = [System.Drawing.Font]::new('Segoe UI', 21, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$kickerFont = [System.Drawing.Font]::new('Segoe UI', 14, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$titleFont = [System.Drawing.Font]::new('Segoe UI', 54, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$bodyFont = [System.Drawing.Font]::new('Segoe UI', 20, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$buttonFont = [System.Drawing.Font]::new('Segoe UI', 16, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$smallFont = [System.Drawing.Font]::new('Segoe UI', 12, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$graphics.DrawString('VIOLA AGENCY', $agencyFont, $ink, 145, 79)
$graphics.DrawString('A GOOD PLACE TO BEGIN', $kickerFont, $deepGold, 84, 170)
$graphics.DrawString('Make room for', $titleFont, $ink, 80, 206)
$graphics.DrawString('better ideas.', $titleFont, $ink, 80, 270)
$graphics.DrawString('Tell us about your business, your audience,', $bodyFont, $muted, 84, 358)
$graphics.DrawString('and where you want your brand to go.', $bodyFont, $muted, 84, 390)
Fill-RoundedRectangle $graphics $ink 84 455 258 54 14
$graphics.DrawString('Start your creative brief', $buttonFont, $white, 105, 471)
$graphics.DrawString('BRAND  ·  CONTENT  ·  STRATEGY', $smallFont, $deepGold, 84, 558)

# Right-hand brand panel with a generous, clean logo presentation.
$shadow = New-Brush '#E4DECF'
Fill-RoundedRectangle $graphics $shadow 699 77 425 476 28
Fill-RoundedRectangle $graphics $white 688 66 425 476 28
Fill-RoundedRectangle $graphics $gold 718 96 365 7 4
$logo = [System.Drawing.Image]::FromFile($logoPath)
$maxLogoWidth = 335.0
$maxLogoHeight = 292.0
$scale = [Math]::Min($maxLogoWidth / $logo.Width, $maxLogoHeight / $logo.Height)
$drawWidth = [int]($logo.Width * $scale)
$drawHeight = [int]($logo.Height * $scale)
$logoX = 688 + [int]((425 - $drawWidth) / 2)
$logoY = 121 + [int]((305 - $drawHeight) / 2)
$graphics.DrawImage($logo, [System.Drawing.Rectangle]::new($logoX, $logoY, $drawWidth, $drawHeight))
$graphics.DrawString('CREATIVE PARTNERSHIP', $smallFont, $muted, 778, 468)
$logo.Dispose()

$png = [System.Drawing.Imaging.ImageFormat]::Png
$bitmap.Save($outputPath, $png)

$graphics.Dispose()
$bitmap.Dispose()
@($agencyFont, $kickerFont, $titleFont, $bodyFont, $buttonFont, $smallFont, $background, $ink, $muted, $gold, $deepGold, $white, $pale, $shadow) | ForEach-Object { $_.Dispose() }

Write-Output "Created $outputPath ($width x $height)"

$logo = [System.Drawing.Image]::FromFile($logoPath)
foreach ($icon in @(@{ Size = 128; File = 'favicon.png' }, @{ Size = 180; File = 'apple-touch-icon.png' })) {
    $iconBitmap = [System.Drawing.Bitmap]::new($icon.Size, $icon.Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $iconGraphics = [System.Drawing.Graphics]::FromImage($iconBitmap)
    $iconGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $iconGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $iconGraphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#F7F3E8'))
    $maxIconSide = $icon.Size * 0.82
    $iconScale = [Math]::Min($maxIconSide / $logo.Width, $maxIconSide / $logo.Height)
    $iconWidth = [int]($logo.Width * $iconScale)
    $iconHeight = [int]($logo.Height * $iconScale)
    $iconX = [int](($icon.Size - $iconWidth) / 2)
    $iconY = [int](($icon.Size - $iconHeight) / 2)
    $iconGraphics.DrawImage($logo, [System.Drawing.Rectangle]::new($iconX, $iconY, $iconWidth, $iconHeight))
    $iconPath = Join-Path (Split-Path $outputPath -Parent) $icon.File
    $iconBitmap.Save($iconPath, $png)
    $iconGraphics.Dispose()
    $iconBitmap.Dispose()
    Write-Output "Created $iconPath ($($icon.Size) x $($icon.Size))"
}
$logo.Dispose()
