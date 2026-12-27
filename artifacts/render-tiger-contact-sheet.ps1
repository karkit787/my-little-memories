param([string]$Grid='artifacts/tiger-anatomy/foundation-grid.json',[string]$Prefix='artifacts/tiger-anatomy/foundation')
$ErrorActionPreference='Stop'
$items=@((Get-Content -Raw $Grid | ConvertFrom-Json).PSObject.Properties)
Add-Type -AssemblyName System.Drawing
$cols=($items | ForEach-Object {$_.Value.frames.Count} | Measure-Object -Maximum).Maximum
foreach($scale in @(1,3)){
  $cellW=46;$cellH=51
  $bitmap=[System.Drawing.Bitmap]::new([int]($cols*$cellW*$scale),[int]($items.Count*$cellH*$scale))
  $graphics=[System.Drawing.Graphics]::FromImage($bitmap);$graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#e1d5c2'))
  $font=[System.Drawing.Font]::new('Consolas',8*$scale);$i=0
  foreach($item in $items){
    $y=$i*$cellH*$scale;$graphics.DrawString($item.Name,$font,[System.Drawing.Brushes]::Black,2,$y+1);$j=0
    foreach($frame in $item.Value.frames){
      $x=$j*$cellW*$scale
      $graphics.DrawLine([System.Drawing.Pens]::Tan,[int]$x,[int]($y+(15+$frame.anchor.y)*$scale),[int]($x+42*$scale),[int]($y+(15+$frame.anchor.y)*$scale))
      for($row=0;$row -lt $frame.rows.Count;$row++){for($col=0;$col -lt $frame.rows[$row].Length;$col++){
        $pixel=[string]$frame.rows[$row][$col];$color=$frame.palette.$pixel
        if($color){$brush=[System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml($color));$graphics.FillRectangle($brush,[int]($x+$col*$scale),[int]($y+(15+$row)*$scale),$scale,$scale);$brush.Dispose()}
      }};$j++
    };$i++
  }
  $bitmap.Save((Join-Path (Get-Location) "$Prefix-$scale.png"));$graphics.Dispose();$bitmap.Dispose();$font.Dispose()
}
