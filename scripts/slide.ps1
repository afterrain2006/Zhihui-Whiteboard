param([string]$InFile, [int]$Page, [string]$OutDir)
$ErrorActionPreference='Stop'
$pp=$null
$deck=$null
try {
  $pp=New-Object -ComObject PowerPoint.Application
  $deck=$pp.Presentations.Open($InFile,-1,0,0)
  $count=$deck.Slides.Count
  if ($Page -lt 1 -or $Page -gt $count) { throw "PAGE_LIMIT $count" }
  $slide=$deck.Slides.Item($Page)
  $sw=$deck.PageSetup.SlideWidth
  $sh=$deck.PageSetup.SlideHeight
  $ratio=1920.0/[Math]::Max($sw,$sh)
  $slide.Export((Join-Path $OutDir 'slide.png'),'PNG',[int]($sw*$ratio),[int]($sh*$ratio))
  $rects=@()
  foreach ($shape in $slide.Shapes){
    try{
      if($shape.HasTextFrame -and $shape.TextFrame.HasText){
        $tr=$shape.TextFrame.TextRange
        if($tr.Text.Trim().Length -gt 0){
          $rects+=@{text=$tr.Text.Trim();x=$tr.BoundLeft / $sw;y=$tr.BoundTop / $sh;w=$tr.BoundWidth / $sw;h=$tr.BoundHeight / $sh}
        }
      }
      if($shape.HasTable){
        for($r=1;$r -le $shape.Table.Rows.Count;$r++){
          for($c=1;$c -le $shape.Table.Columns.Count;$c++){
            $cell=$shape.Table.Cell($r,$c).Shape
            $rects+=@{text=$cell.TextFrame.TextRange.Text;x=$cell.Left/$sw;y=$cell.Top/$sh;w=$cell.Width/$sw;h=$cell.Height/$sh}
          }
        }
      }
    }catch{}
    if($rects.Count -gt 250){break}
  }
  @{count=$count;refs=$rects} | ConvertTo-Json -Depth 5 -Compress | Set-Content -LiteralPath (Join-Path $OutDir 'slide.json') -Encoding UTF8
} finally {
  if($null -ne $deck){$deck.Close();[void][Runtime.InteropServices.Marshal]::ReleaseComObject($deck)}
  if($null -ne $pp){[void][Runtime.InteropServices.Marshal]::ReleaseComObject($pp)}
}
