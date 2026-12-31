Unicode true
!include "MUI2.nsh"
Name "Moonlight"
OutFile "../installer/Moonlight-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Moonlight"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "../icon.ico"
!define MUI_UNICON "../icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "side.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "side.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_WELCOMEPAGE_TITLE "Bem-vindo à Moonlight"
!define MUI_WELCOMEPAGE_TEXT "Este programa instala o guia da guild Moonlight para o MoonRO: database com sprites animados, timers de MVP, builds, agenda de WoE e BG com avisos, e a rádio do jogo.$\r$\n$\r$\nClique em Avançar para continuar."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Moonlight.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir a Moonlight agora"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"
VIProductVersion "1.10.0.0"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "ProductName" "Moonlight"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileDescription" "Instalador da Moonlight"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "CompanyName" "Guild Moonlight"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileVersion" "1.10.0"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "LegalCopyright" "Guild Moonlight"
Section "Moonlight"
  nsExec::Exec 'taskkill /F /IM Moonlight.exe'
  SetOutPath "$INSTDIR"
  File /r "../dist/Moonlight-win32-x64/*.*"
  WriteUninstaller "$INSTDIR\Desinstalar Moonlight.exe"
  CreateShortCut "$DESKTOP\Moonlight.lnk" "$INSTDIR\Moonlight.exe" "" "$INSTDIR\Moonlight.exe" 0
  CreateDirectory "$SMPROGRAMS\Moonlight"
  CreateShortCut "$SMPROGRAMS\Moonlight\Moonlight.lnk" "$INSTDIR\Moonlight.exe" "" "$INSTDIR\Moonlight.exe" 0
  CreateShortCut "$SMPROGRAMS\Moonlight\Desinstalar Moonlight.lnk" "$INSTDIR\Desinstalar Moonlight.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Moonlight" "DisplayName" "Moonlight · Guia do MoonRO"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Moonlight" "DisplayIcon" "$INSTDIR\Moonlight.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Moonlight" "Publisher" "Guild Moonlight"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Moonlight" "DisplayVersion" "1.10.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Moonlight" "UninstallString" '"$INSTDIR\Desinstalar Moonlight.exe"'
SectionEnd
Function .onInstSuccess
  IfSilent 0 +2
  Exec '"$INSTDIR\Moonlight.exe"'
FunctionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM Moonlight.exe'
  Delete "$DESKTOP\Moonlight.lnk"
  RMDir /r "$SMPROGRAMS\Moonlight"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Moonlight"
SectionEnd
