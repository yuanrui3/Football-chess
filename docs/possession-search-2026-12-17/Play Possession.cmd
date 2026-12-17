@echo off
setlocal
title Football Chess - local Possession preview
set "runtime=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%runtime%" set "runtime=node"
"%runtime%" "%~dp0preview.mjs" --open
if errorlevel 1 pause
