@echo off
chcp 65001 >nul
mode con cols=106 lines=52 >nul 2>&1
cd /d "%~dp0"
if not exist "cli\node_modules\@napi-rs\canvas" (
  echo Installing terminal canvas backend...
  npm install --prefix cli
)
node cli\play.mjs %*
