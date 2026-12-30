@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Enviando o site do Holylife para o GitHub...
echo.
where git >nul 2>nul
if errorlevel 1 (
  echo O Git nao esta instalado neste computador.
  echo Baixe em https://git-scm.com/download/win , instale e rode este arquivo de novo.
  pause
  exit /b 1
)
git add -A
git commit -m "Site: Netlify, politica de privacidade e textos novos"
git push
if errorlevel 1 (
  echo.
  echo Deu erro ao enviar. Tire um print desta janela e mande para o Claude.
) else (
  echo.
  echo Pronto! O site foi enviado. A Netlify vai publicar sozinha em 1 ou 2 minutos.
)
echo.
pause
