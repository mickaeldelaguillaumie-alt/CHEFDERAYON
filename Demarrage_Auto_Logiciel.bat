@echo off
title Démarrage Chef de Rayon
pushd "%~dp0"

:: Ouvrir index.html dans Chrome (chemin robuste)
set "CHROME_PATH="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "CHROME_PATH=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "CHROME_PATH=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"

if defined CHROME_PATH (
  start "" "%CHROME_PATH%" "%~dp0index.html"
) else (
  start "" chrome "%~dp0index.html"
)

:: Ouvrir le dossier courant dans VS Code
code .

echo Chef de Rayon démarré — onglet 2 « Préparation Catalogue » disponible