@echo off
cd /d "%~dp0"
for %%P in (patcher asset-bridge) do (
 dotnet publish %%P -c Release -r win-x64 --self-contained false -p:PublishAot=false -p:IsAotCompatible=false -p:PublishReadyToRun=false -p:RunAnalyzers=false -p:TreatWarningsAsErrors=false -o %%P/publish
 if errorlevel 1 exit /b 1
)
