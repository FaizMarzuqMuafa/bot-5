@echo off
setlocal EnableExtensions
title Instagram Follow Manager - One Click
chcp 65001 >nul
cd /d "%~dp0"

echo ==========================================
echo      INSTAGRAM FOLLOW MANAGER BOT
echo ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 goto NODE_MISSING
where npm >nul 2>nul
if errorlevel 1 goto NPM_MISSING

if exist ".env" goto INSTALL_DEPS

echo Setup pertama kali - masukkan token BotFather.
echo Token hanya disimpan di file .env pada folder ini.
echo.
set /p "BOT_TOKEN=Masukkan BOT TOKEN: "
if not defined BOT_TOKEN goto TOKEN_EMPTY
> ".env" echo BOT_TOKEN=%BOT_TOKEN%
set "BOT_TOKEN="
echo Token tersimpan.
echo.

:INSTALL_DEPS
if exist "node_modules" goto RUN_BOT
echo [1/2] Menginstall dependency...
call npm install
if errorlevel 1 goto INSTALL_FAILED

:RUN_BOT
echo.
echo [2/2] Menjalankan bot...
echo Tekan Ctrl+C untuk menghentikan bot.
echo.
call npm start
echo.
echo Bot berhenti.
pause
exit /b 0

:NODE_MISSING
echo [ERROR] Node.js belum terpasang.
echo Install Node.js LTS dari https://nodejs.org/
pause
exit /b 1

:NPM_MISSING
echo [ERROR] npm tidak ditemukan. Install ulang Node.js LTS.
pause
exit /b 1

:TOKEN_EMPTY
echo [ERROR] Token kosong. Setup dibatalkan.
pause
exit /b 1

:INSTALL_FAILED
echo [ERROR] npm install gagal. Periksa koneksi internet.
pause
exit /b 1
