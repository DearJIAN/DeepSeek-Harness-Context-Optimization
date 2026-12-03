param(
 [Parameter(Mandatory=$true)][string]$HarnessRoot,
 [Parameter(Mandatory=$true)][string]$Lab,
 [ValidateRange(1,10)][int]$Runs=3,
 [switch]$Live
)
$ErrorActionPreference='Stop'
$repo=Split-Path $PSScriptRoot -Parent
$labPath=(Resolve-Path -LiteralPath $Lab).Path
$check=& node "$repo/scripts/profile.mjs" check $labPath
if($LASTEXITCODE -ne 0 -or -not ($check|ConvertFrom-Json).installed){throw 'Install the bundle in the isolated lab first'}
$install=(Resolve-Path -LiteralPath $HarnessRoot).Path
$env:DSH_BENCH_ASAR=Join-Path $install 'resources/app.asar'
$env:DSH_HOME=$labPath
$env:DSH_AGENTS_HOME=Join-Path $labPath 'agents'
$env:DSH_PERMISSION_MODE='read-only'
$env:DSH_BENCH_RUNS=[string]$Runs
$env:DSH_BENCH_MODE=if($Live){'live'}else{'fixture'}
$cmd=Join-Path $install 'resources/runtime/cli/bin/dsh.cmd'
if((& $cmd --version | Select-Object -Last 1) -ne '0.2.2-rc.5'){throw 'Unsupported runtime'}
if($Live -and -not (Test-Path -LiteralPath (Join-Path $labPath '.credentials.yaml'))){throw 'Live mode requires a separately authorized account in this lab; credentials are never sourced by this script'}
$standard=& node "$repo/scripts/read-standard.mjs" $env:DSH_BENCH_ASAR
if($LASTEXITCODE -ne 0){throw 'Unable to read Standard declaration'}
$fixtureSource=(Resolve-Path "$PSScriptRoot/fixture.mjs").Path
$fixtureUri=[uri]::new($fixtureSource).AbsoluteUri
$fixtureSkill=(Resolve-Path "$PSScriptRoot").Path.Replace('\','/')
$standard=$standard -join "`n"
$standard=[regex]::Replace($standard,'(?m)^                - !!js process\.getBuiltinModule.*$',"                - '$fixtureSkill'")
$nodeCommand=ConvertTo-Json (Get-Command node).Source -Compress
$mcpScript=ConvertTo-Json (Join-Path $PSScriptRoot 'mcp-stdio.mjs') -Compress
$overlay=@"
- id: headless-runner
  disabled: true
- id: tool-skill
  disabled: true
- id: skill-filesystem
  config:
    includeDefaultRoots: false
    customSkillDirs: ['$fixtureSkill']
- insert:
    - id: agent-preset-registry
      name: '@deepseek-ai/dsh-agent-preset-registry'
      config:
        default: standard
    - id: fixture-mcp
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: fixture
        transport: stdio
        command: $nodeCommand
        args: [$mcpScript]
        failOnStartupError: true
    - id: benchmark-runner
      name: '$fixtureUri'
$standard
"@
if($Live){$overlay+="`n- id: credentials`n  disabled: false`n- id: authorization`n  disabled: false`n- id: deepseek-account`n  disabled: false`n"}
$overlayPath=Join-Path $labPath 'benchmark-overlay.yml'
[IO.File]::WriteAllText($overlayPath,$overlay)
$work=Join-Path $labPath 'workspace'
[IO.Directory]::CreateDirectory($work)|Out-Null
Push-Location $work
try {
 & $cmd --profile headless --patch $overlayPath 'isolated benchmark'
 exit $LASTEXITCODE
} finally { Pop-Location }
