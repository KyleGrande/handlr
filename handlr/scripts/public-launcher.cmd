@echo off
setlocal DisableDelayedExpansion
if not defined HERDR_APP_HOME (
    if defined XDG_CONFIG_HOME (
        set "HERDR_APP_HOME=%XDG_CONFIG_HOME%\handlr"
    ) else (
        set "HERDR_APP_HOME=%LOCALAPPDATA%\Handlr"
    )
)
for %%D in (layouts workspaces core) do (
    if not exist "%HERDR_APP_HOME%\%%D\" mkdir "%HERDR_APP_HOME%\%%D" || exit /b 1
)
for %%F in (settings.json shared.json seen.json layouts\Handlr.json layouts\panel-workspace-native.svg workspaces\Handlr.json) do (
    if not exist "%HERDR_APP_HOME%\%%F" copy /-y "%~dp0first-run\%%F" "%HERDR_APP_HOME%\%%F" <nul >nul || exit /b 1
)

if "%~1"=="" (
    start "" "%~dp0herdr-app.exe"
    exit /b
)
"%~dp0herdr-app.exe" %*
exit /b %errorlevel%
