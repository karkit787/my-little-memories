$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$studies = (Get-Content -Raw artifacts/avatar-review/frames.json | ConvertFrom-Json).PSObject.Properties
foreach ($scale in @(1,4)) {
  $cellW=([Math]::Max(100, 33*$scale)); $cellH=61*$scale+26
  $bitmap=[Drawing.Bitmap]::new([int]($cellW*6),[int]($cellH*8+32))
  $g=[Drawing.Graphics]::FromImage($bitmap)
  $g.Clear([Drawing.ColorTranslator]::FromHtml('#e1d5c2'))
  $font=[Drawing.Font]::new('Consolas',10)
  $labels=@('Standing','Sitting','Contact A','Passing A','Contact B','Passing B')
  for($i=0;$i -lt 6;$i++) { $g.DrawString($labels[$i],$font,[Drawing.Brushes]::Black,[float]($i*$cellW+8),4) }
  $index=0
  foreach ($study in $studies) {
    $frames=@($study.Value.stand)+@($study.Value.sit)+@($study.Value.walk)
    $top=32+$index*$cellH
    $g.DrawString($study.Name,$font,[Drawing.Brushes]::Black,4,[float]$top)
    for($column=0;$column -lt $frames.Count;$column++) {
      $frame=$frames[$column]
      $left=$column*$cellW+[Math]::Floor(($cellW-$frame.width*$scale)/2)
      $g.DrawLine([Drawing.Pens]::Tan,[int]($left-2),[int]($top+20+$frame.height*$scale),[int]($left+$frame.width*$scale+2),[int]($top+20+$frame.height*$scale))
      for($y=0;$y -lt $frame.height;$y++) { for($x=0;$x -lt $frame.width;$x++) {
        $color=$frame.palette.([string]$frame.rows[$y][$x]); if($color) {
          $brush=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($color))
          $g.FillRectangle($brush,[int]($left+$x*$scale),[int]($top+20+$y*$scale),$scale,$scale);$brush.Dispose()
        }
      }}
    }
    $index++
  }
  $bitmap.Save((Join-Path (Get-Location) "artifacts/avatar-review/contact-$scale.png")); $g.Dispose();$bitmap.Dispose();$font.Dispose()
}
