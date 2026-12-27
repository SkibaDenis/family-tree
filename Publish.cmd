@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === 1. Проверка тестов ===
node test.cjs || exit /b 1
echo === 2. Сборка index.html и Drevo-Next.html ===
node build.cjs || exit /b 1
echo === 3. Публикация в GitHub ===
git add -A
git diff --cached --quiet && (
  echo Изменений для коммита нет.
  pause
  exit /b 0
)
set /p MSG="Описание изменений (Enter = Update family tree): "
if "%MSG%"=="" set MSG=Update family tree
git commit -m "%MSG%" || exit /b 1
git push origin main || exit /b 1
echo === Готово! Сайт обновится на GitHub Pages через 1-2 минуты. ===
pause
