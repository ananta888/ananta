@echo off
setlocal
wsl.exe -d Ubuntu -- bash -lc "~/.local/state/ananta/trio/online"
if errorlevel 1 (
  echo Hub oder Worker sind nicht erreichbar. Bitte den Status der Ananta-Dienste in Ubuntu pruefen.
  pause
  exit /b 1
)
start "" "%~dp0AnantaTrio.exe"
