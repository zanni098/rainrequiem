@echo off
chcp 65001 >nul
mode con cols=120 lines=54 >nul 2>&1
cd /d "%~dp0"
node cli\play.mjs %*
if errorlevel 1 pause
