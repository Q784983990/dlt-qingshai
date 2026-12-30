$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
Add-Type -AssemblyName System.IO.Compression.FileSystem
$record=[ordered]@{}
foreach($folder in Get-ChildItem .. -Directory | Where-Object Name -Match '^R(0[1-9]|1\d|2[01])[-_]'){
  $s=$folder.Name.Split('_')[0]
  foreach($id in @($s)+$(if($s -eq 'R12'){@('R12-A')}else{@()})){
    if(!$id){continue}
    $base=$folder.FullName
    $zip=$base+'.zip'
    if($id -eq 'R12-A'){$base=Join-Path $base '独立复算';$zip=(Get-ChildItem -LiteralPath $base -Filter '*.zip').FullName}
    if(!(Test-Path -LiteralPath $zip)){$record[$id]=$null;continue}
    $z=[IO.Compression.ZipFile]::OpenRead($zip)
    try{
      $found=@{};$diff=@()
      foreach($e in $z.Entries){
        if(!$e.Name){continue}
        $name=$e.FullName.Replace('\','/')
        if($name.StartsWith($folder.Name+'/')){$name=$name.Substring($folder.Name.Length+1)}
        if($name.Contains('..') -or [IO.Path]::IsPathRooted($name) -or $found.ContainsKey($name)){throw $name}
        $s1=$e.Open()
        try{$h=(Get-FileHash -InputStream $s1).Hash}finally{$s1.Dispose()}
        $found[$name]=$h
        $path=Join-Path $base $name
        if(!(Test-Path -LiteralPath $path) -or (Get-FileHash -LiteralPath $path).Hash -ne $h){$diff+=$name}
      }
      $missing=@()
      foreach($file in Get-ChildItem -LiteralPath $base -Recurse -File){
        $r=[IO.Path]::GetRelativePath($base,$file.FullName).Replace('\','/')
        if(($id -eq 'R12' -and $r.StartsWith('独立复算/')) -or $file.FullName -eq $zip){continue}
        if(!$found.ContainsKey($r)){$missing+=$r}
      }
      $record[$id]=[ordered]@{zipSHA256=(Get-FileHash -LiteralPath $zip).Hash.ToLower();count=$found.Count;different=$diff;missing=$missing}
      Write-Output "$id $($found.Count) diff=$($diff.Count) missing=$($missing.Count)"
    }finally{$z.Dispose()}
  }
}
$record | ConvertTo-Json -Depth 5 |Set-Content R22_旧包核对.json -Encoding utf8NoBOM
