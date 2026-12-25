@echo off
title Laporan-Estimasi
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js belum terpasang. Unduh versi LTS dari https://nodejs.org, pasang, lalu klik dua kali berkas ini lagi.& pause & exit /b 1)
node scripts\buka.js & if errorlevel 1 (pause & exit /b 1) else exit /b 0
