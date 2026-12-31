param([switch]$Browser,[switch]$Legacy,[string]$PgBin='C:\Program Files\PostgreSQL\19\bin')
$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$dir=Join-Path ([IO.Path]::GetTempPath()) ("campus-pass-"+[guid]::NewGuid())
New-Item -ItemType Directory -Path $dir | Out-Null
$env:CAMPUS_PREVIEW=Join-Path $dir 'mail'
$env:POSTGRES_PASSWORD=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N')
$env:POSTGRES_USER='campus'
$env:PGPASSWORD=$env:POSTGRES_PASSWORD
$env:UNIVERSITY_DOMAIN='example.edu'
$env:SPRING_PROFILES_ACTIVE='local'
$env:SERVER_ADDRESS='127.0.0.1'
$env:SERVER_PORT='18082'
$env:CAMPUS_URL='http://127.0.0.1:18082'
$env:DATABASE_URL='jdbc:postgresql://127.0.0.1:55483/campus_phase2_test'
$env:PHASE2_ISOLATED='yes'
$env:SPRING_DATASOURCE_URL=$env:DATABASE_URL
$env:SPRING_FLYWAY_URL=$env:DATABASE_URL
$env:SPRING_FLYWAY_USER=$env:POSTGRES_USER
$env:SPRING_FLYWAY_PASSWORD=$env:POSTGRES_PASSWORD
$env:SPRING_DATASOURCE_PASSWORD=$env:POSTGRES_PASSWORD
$env:SPRING_DATASOURCE_USERNAME=$env:POSTGRES_USER
$env:SPRING_APPLICATION_JSON=$null
$jdk=Get-ChildItem 'C:\Program Files\Eclipse Adoptium' -Filter 'jdk-25*' | Select-Object -First 1
if($jdk){$env:JAVA_HOME=$jdk.FullName}
$mvn=(Get-Command mvn.cmd -ErrorAction SilentlyContinue).Source
if(!$mvn){$mvn=(Get-ChildItem "$HOME\.m2\wrapper" -Recurse -Filter mvn.cmd | Select-Object -First 1).FullName}
$pg=Join-Path $dir 'pg'
$running=$false
try{
 $env:PGPASSWORD | Set-Content "$dir\init" -Encoding ascii
 & "$PgBin\initdb.exe" -U campus --auth=scram-sha-256 --pwfile="$dir\init" -D $pg --no-sync --encoding=UTF8 --locale=C
 if($LASTEXITCODE){throw 'initdb failed'}
 & "$PgBin\pg_ctl.exe" -D $pg -l "$dir\pg.log" -o "-h 127.0.0.1 -p 55483" -w start
 if($LASTEXITCODE){throw 'pg_ctl failed'}
 $running=$true
 & "$PgBin\createdb.exe" -h 127.0.0.1 -p 55483 -U campus campus_phase2_test
 if($LASTEXITCODE){throw 'createdb failed'}
 if($Legacy){
  & "$PgBin\psql.exe" -X -h 127.0.0.1 -p 55483 -U campus -d campus_phase2_test -v ON_ERROR_STOP=1 -f src/main/resources/db/migration/V1__original.sql -c "INSERT INTO tickets VALUES(gen_random_uuid(),3,'legacy@example.edu'); UPDATE events SET remaining=remaining-1 WHERE id=3;"
  if($LASTEXITCODE){throw 'Legacy fixture failed'}
  $env:LEGACY_FIXTURE='yes'
 }else{$env:LEGACY_FIXTURE='no'}
 if($Browser){
  & $mvn -B package -DskipTests
  if($LASTEXITCODE){throw 'Packaging failed'}
  $app=Start-Process "$env:JAVA_HOME\bin\java.exe" -ArgumentList '-jar','target/campus-pass-1.0.0.jar' -WindowStyle Hidden -PassThru -RedirectStandardOutput "$dir\app.log" -RedirectStandardError "$dir\errors.log"
  for($i=0;$i -lt 60;$i++){
   if($app.HasExited){Get-Content "$dir\app.log" | Select-String "Caused by:|APPLICATION FAILED|Description:" | Select-Object -First 5; throw "App startup failed"}
   try{$null=Invoke-RestMethod "$env:CAMPUS_URL/api/events";break}catch{Start-Sleep 1}
  }
  if($app.HasExited -or $i -eq 60){throw 'Isolated app failed'}
  Push-Location web
  try{node check.mjs;if($LASTEXITCODE){throw 'Browser checks failed'}}finally{Pop-Location}
 }else{
  & $mvn -B test
  if($LASTEXITCODE){throw 'Tests failed'}
 }
}finally{
 if($app -and !$app.HasExited){Stop-Process -Id $app.Id}
 if($running){& "$PgBin\pg_ctl.exe" -D $pg -m fast -w stop}
 if((Split-Path $dir -Parent) -eq ([IO.Path]::GetTempPath().TrimEnd('\')) -and (Split-Path $dir -Leaf) -match '^campus-pass-[a-f0-9-]{36}$' -and !(Test-Path "$pg\postmaster.pid")){
  Remove-Item -LiteralPath $dir -Recurse -Force
 }
}



