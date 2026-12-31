; Instalator „Audio i Płyty by Paker” – NSIS 3, kodowanie UTF-8 z BOM
; Plik generowany: tools/gen-nsi.py z tools/app.nsi.in
Unicode true
ManifestDPIAware true
!define APPNAME "Audio i Płyty by Paker"
!define EXE "Audio i Plyty by Paker.exe"
!ifndef VERSION
  !define VERSION "1.7.21"
!endif
!ifndef SRCDIR
  !define SRCDIR "..\dist\win-unpacked"
!endif
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PakerAudioDiscs"

OutFile "AudioDiscs-Setup-${VERSION}.exe"
InstallDir "$PROGRAMFILES64\Audio i Płyty by Paker"
InstallDirRegKey HKLM "${UNINSTKEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 64
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "Instalator ${APPNAME}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 PakerSoft (pakersoft.com) – licencja GPL v3"
VIAddVersionKey "CompanyName" "Paker"

!include "MUI2.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!include "nsDialogs.nsh"
!include "skroty.nsh"
!include "wznowienie.nsh"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_REGISTRY_ROOT "HKLM"
!define MUI_LANGDLL_REGISTRY_KEY "Software\Paker\AudioDiscs"
!define MUI_LANGDLL_REGISTRY_VALUENAME "InstallerLanguage"

!define MUI_WELCOMEPAGE_TITLE "$(T_WELCOME)"
!define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW WelcomeAnimShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE WelcomeAnimLeave
!insertmacro MUI_PAGE_WELCOME
Page custom LangPageShow LangPageLeave

; ───── animowany ekran powitalny (4 klatki, kolejność tam i z powrotem) ─────
Var AnimIdx
Var AnimImg
Function WelcomeAnimShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\wa1.bmp" "welcome-1.bmp"
  File "/oname=$PLUGINSDIR\wa2.bmp" "welcome-2.bmp"
  File "/oname=$PLUGINSDIR\wa3.bmp" "welcome-3.bmp"
  File "/oname=$PLUGINSDIR\wa4.bmp" "welcome-4.bmp"
  StrCpy $AnimIdx 0
  StrCpy $AnimImg ""
  ${NSD_CreateTimer} WelcomeAnimTick 250
FunctionEnd
Function WelcomeAnimTick
  Push $0
  IntOp $AnimIdx $AnimIdx + 1
  ${If} $AnimIdx >= 6
    StrCpy $AnimIdx 0
  ${EndIf}
  ${If} $AnimIdx > 3
    IntOp $0 7 - $AnimIdx
  ${Else}
    IntOp $0 $AnimIdx + 1
  ${EndIf}
  ${If} $AnimImg != ""
    ${NSD_FreeImage} $AnimImg
  ${EndIf}
  ${NSD_SetStretchedImage} $mui.WelcomePage.Image "$PLUGINSDIR\wa$0.bmp" $AnimImg
  Pop $0
FunctionEnd
Function WelcomeAnimLeave
  ${NSD_KillTimer} WelcomeAnimTick
FunctionEnd

!insertmacro MUI_PAGE_LICENSE "license.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "$(T_FINISH)"
!define MUI_FINISHPAGE_TEXT "$(T_FINISH_TEXT)"
!define MUI_FINISHPAGE_RUN ""
!define MUI_FINISHPAGE_RUN_TEXT "$(T_RUN)"
!define MUI_FINISHPAGE_RUN_FUNCTION RunAsUser
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishImgShow
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!define LP_FULL
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "Dutch"
!insertmacro MUI_LANGUAGE "Czech"
!insertmacro MUI_LANGUAGE "Slovak"
!insertmacro MUI_LANGUAGE "Ukrainian"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "SimpChinese"
!include "langpage.nsh"
!insertmacro MUI_RESERVEFILE_LANGDLL

Name "$(APPTITLE)"
BrandingText "$(APPTITLE) ${VERSION}"
LangString T_WELCOME_TEXT ${LANG_ENGLISH} "Free program from the Paker family – no account needed.$\r$\n$\r$\nRip CDs to MP3 and FLAC, convert audio files, burn data discs, audio CDs and MP3 discs for the car, create and burn ISO images and copy discs.$\r$\n$\r$\nClick Next to continue."
LangString T_WELCOME_TEXT ${LANG_POLISH} "Darmowy program z rodziny Paker – bez konta.$\r$\n$\r$\nZgrywanie płyt CD do MP3 i FLAC, konwersja plików audio, nagrywanie płyt z danymi, Audio CD i MP3 do auta, obrazy ISO i kopiowanie płyt.$\r$\n$\r$\nKliknij Dalej, aby kontynuować."
LangString T_WELCOME_TEXT ${LANG_GERMAN} "Kostenloses Programm aus der Paker-Familie – ohne Konto.$\r$\n$\r$\nCDs in MP3 und FLAC rippen, Audiodateien konvertieren, Daten-Discs, Audio-CDs und MP3-Discs fürs Auto brennen, ISO-Abbilder erstellen und brennen, Discs kopieren.$\r$\n$\r$\nKlicken Sie auf Weiter."
LangString T_WELCOME_TEXT ${LANG_FRENCH} "Programme gratuit de la famille Paker – sans compte.$\r$\n$\r$\nExtraire des CD en MP3 et FLAC, convertir des fichiers audio, graver des disques de données, des CD audio et des MP3 pour la voiture, créer et graver des images ISO, copier des disques.$\r$\n$\r$\nCliquez sur Suivant pour continuer."
LangString T_WELCOME_TEXT ${LANG_SPANISH} "Programa gratuito de la familia Paker, sin cuenta.$\r$\n$\r$\nExtrae CD a MP3 y FLAC, convierte archivos de audio, graba discos de datos, CD de audio y MP3 para el coche, crea y graba imágenes ISO y copia discos.$\r$\n$\r$\nHaz clic en Siguiente para continuar."
LangString T_WELCOME_TEXT ${LANG_ITALIAN} "Programma gratuito della famiglia Paker, senza account.$\r$\n$\r$\nEstrai CD in MP3 e FLAC, converti file audio, masterizza dischi dati, CD audio e MP3 per l’auto, crea e masterizza immagini ISO, copia dischi.$\r$\n$\r$\nFai clic su Avanti per continuare."
LangString T_WELCOME_TEXT ${LANG_PORTUGUESEBR} "Programa gratuito da família Paker – sem conta.$\r$\n$\r$\nExtraia CD para MP3 e FLAC, converta ficheiros de áudio, grave discos de dados, CD de áudio e MP3 para o carro, crie e grave imagens ISO e copie discos.$\r$\n$\r$\nClique em Seguinte para continuar."
LangString T_WELCOME_TEXT ${LANG_DUTCH} "Gratis programma uit de Paker-familie – zonder account.$\r$\n$\r$\nCd’s rippen naar MP3 en FLAC, audiobestanden converteren, gegevensschijven, audio-cd’s en mp3 voor de auto branden, ISO-images maken en branden, schijven kopiëren.$\r$\n$\r$\nKlik op Volgende om door te gaan."
LangString T_WELCOME_TEXT ${LANG_CZECH} "Bezplatný program z rodiny Paker – bez účtu.$\r$\n$\r$\nRipování CD do MP3 a FLAC, převod zvukových souborů, vypalování datových disků, zvukových CD a MP3 do auta, obrazy ISO a kopírování disků.$\r$\n$\r$\nPokračujte kliknutím na Další."
LangString T_WELCOME_TEXT ${LANG_SLOVAK} "Bezplatný program z rodiny Paker – bez účtu.$\r$\n$\r$\nRipovanie CD do MP3 a FLAC, prevod zvukových súborov, napaľovanie dátových diskov, zvukových CD a MP3 do auta, obrazy ISO a kopírovanie diskov.$\r$\n$\r$\nPokračujte kliknutím na Ďalej."
LangString T_WELCOME_TEXT ${LANG_UKRAINIAN} "Безкоштовна програма з родини Paker – без облікового запису.$\r$\n$\r$\nКопіювання CD у MP3 і FLAC, конвертація аудіо, запис дисків з даними, аудіо-CD і MP3 для авто, образи ISO та копіювання дисків.$\r$\n$\r$\nНатисніть «Далі», щоб продовжити."
LangString T_WELCOME_TEXT ${LANG_RUSSIAN} "Бесплатная программа из семейства Paker – без учётной записи.$\r$\n$\r$\nКопирование CD в MP3 и FLAC, конвертация аудио, запись дисков с данными, аудио-CD и MP3 для авто, образы ISO и копирование дисков.$\r$\n$\r$\nНажмите «Далее», чтобы продолжить."
LangString T_WELCOME_TEXT ${LANG_TURKISH} "Paker ailesinden ücretsiz program – hesap gerekmez.$\r$\n$\r$\nCD’leri MP3 ve FLAC’a aktarın, ses dosyalarını dönüştürün, veri diskleri, ses CD’leri ve araç için MP3 yazın, ISO kalıpları oluşturup yazın, disk kopyalayın.$\r$\n$\r$\nDevam etmek için İleri’ye tıklayın."
LangString T_WELCOME_TEXT ${LANG_SIMPCHINESE} "来自 Paker 系列的免费程序，无需账户。$\r$\n$\r$\n将 CD 抓取为 MP3 和 FLAC、转换音频文件、刻录数据光盘、音频 CD 和车载 MP3、创建并刻录 ISO 映像、复制光盘。$\r$\n$\r$\n单击“下一步”继续。"
LangString T_FINISH ${LANG_ENGLISH} "Done"
LangString T_FINISH ${LANG_POLISH} "Gotowe"
LangString T_FINISH ${LANG_GERMAN} "Fertig"
LangString T_FINISH ${LANG_FRENCH} "Terminé"
LangString T_FINISH ${LANG_SPANISH} "Listo"
LangString T_FINISH ${LANG_ITALIAN} "Fatto"
LangString T_FINISH ${LANG_PORTUGUESEBR} "Pronto"
LangString T_FINISH ${LANG_DUTCH} "Klaar"
LangString T_FINISH ${LANG_CZECH} "Hotovo"
LangString T_FINISH ${LANG_SLOVAK} "Hotovo"
LangString T_FINISH ${LANG_UKRAINIAN} "Готово"
LangString T_FINISH ${LANG_RUSSIAN} "Готово"
LangString T_FINISH ${LANG_TURKISH} "Tamam"
LangString T_FINISH ${LANG_SIMPCHINESE} "完成"
LangString T_FINISH_TEXT ${LANG_ENGLISH} "Audio & Discs by Paker is installed.$\r$\n$\r$\nStart the program and insert a disc or add files."
LangString T_FINISH_TEXT ${LANG_POLISH} "Audio i Płyty by Paker – zainstalowano.$\r$\n$\r$\nUruchom program i włóż płytę albo dodaj pliki."
LangString T_FINISH_TEXT ${LANG_GERMAN} "Audio & Discs by Paker ist installiert.$\r$\n$\r$\nStarten Sie das Programm und legen Sie eine Disc ein oder fügen Sie Dateien hinzu."
LangString T_FINISH_TEXT ${LANG_FRENCH} "Audio et Disques by Paker est installé.$\r$\n$\r$\nLancez le programme et insérez un disque ou ajoutez des fichiers."
LangString T_FINISH_TEXT ${LANG_SPANISH} "Audio y Discos by Paker está instalado.$\r$\n$\r$\nInicia el programa e introduce un disco o añade archivos."
LangString T_FINISH_TEXT ${LANG_ITALIAN} "Audio e Dischi by Paker è installato.$\r$\n$\r$\nAvvia il programma e inserisci un disco o aggiungi file."
LangString T_FINISH_TEXT ${LANG_PORTUGUESEBR} "Áudio e Discos by Paker está instalado.$\r$\n$\r$\nInicie o programa e insira um disco ou adicione ficheiros."
LangString T_FINISH_TEXT ${LANG_DUTCH} "Audio en Schijven by Paker is geïnstalleerd.$\r$\n$\r$\nStart het programma en plaats een schijf of voeg bestanden toe."
LangString T_FINISH_TEXT ${LANG_CZECH} "Audio a Disky by Paker je nainstalováno.$\r$\n$\r$\nSpusťte program a vložte disk nebo přidejte soubory."
LangString T_FINISH_TEXT ${LANG_SLOVAK} "Audio a Disky by Paker je nainštalované.$\r$\n$\r$\nSpustite program a vložte disk alebo pridajte súbory."
LangString T_FINISH_TEXT ${LANG_UKRAINIAN} "Аудіо і Диски by Paker встановлено.$\r$\n$\r$\nЗапустіть програму й вставте диск або додайте файли."
LangString T_FINISH_TEXT ${LANG_RUSSIAN} "Аудио и Диски by Paker установлено.$\r$\n$\r$\nЗапустите программу и вставьте диск или добавьте файлы."
LangString T_FINISH_TEXT ${LANG_TURKISH} "Ses ve Diskler by Paker yüklendi.$\r$\n$\r$\nProgramı başlatın ve bir disk takın ya da dosya ekleyin."
LangString T_FINISH_TEXT ${LANG_SIMPCHINESE} "音频与光盘 by Paker 已安装。$\r$\n$\r$\n启动程序，放入光盘或添加文件。"
LangString T_RUN ${LANG_ENGLISH} "Run Audio & Discs by Paker"
LangString T_RUN ${LANG_POLISH} "Uruchom Audio i Płyty by Paker"
LangString T_RUN ${LANG_GERMAN} "Starten: Audio & Discs by Paker"
LangString T_RUN ${LANG_FRENCH} "Lancer Audio et Disques by Paker"
LangString T_RUN ${LANG_SPANISH} "Ejecutar Audio y Discos by Paker"
LangString T_RUN ${LANG_ITALIAN} "Avvia Audio e Dischi by Paker"
LangString T_RUN ${LANG_PORTUGUESEBR} "Executar Áudio e Discos by Paker"
LangString T_RUN ${LANG_DUTCH} "Start Audio en Schijven by Paker"
LangString T_RUN ${LANG_CZECH} "Spustit Audio a Disky by Paker"
LangString T_RUN ${LANG_SLOVAK} "Spustiť Audio a Disky by Paker"
LangString T_RUN ${LANG_UKRAINIAN} "Запустити Аудіо і Диски by Paker"
LangString T_RUN ${LANG_RUSSIAN} "Запустить Аудио и Диски by Paker"
LangString T_RUN ${LANG_TURKISH} "Çalıştır: Ses ve Diskler by Paker"
LangString T_RUN ${LANG_SIMPCHINESE} "运行 音频与光盘 by Paker"
LangString M_X64 ${LANG_ENGLISH} "This program requires 64-bit Windows 10 or 11."
LangString M_X64 ${LANG_POLISH} "Ten program wymaga 64-bitowego Windows 10 lub 11."
LangString M_X64 ${LANG_GERMAN} "Dieses Programm benötigt Windows 10 oder 11 (64 Bit)."
LangString M_X64 ${LANG_FRENCH} "Ce programme nécessite Windows 10 ou 11 en 64 bits."
LangString M_X64 ${LANG_SPANISH} "Este programa requiere Windows 10 u 11 de 64 bits."
LangString M_X64 ${LANG_ITALIAN} "Questo programma richiede Windows 10 o 11 a 64 bit."
LangString M_X64 ${LANG_PORTUGUESEBR} "Este programa requer Windows 10 ou 11 de 64 bits."
LangString M_X64 ${LANG_DUTCH} "Dit programma vereist 64-bits Windows 10 of 11."
LangString M_X64 ${LANG_CZECH} "Tento program vyžaduje 64bitový Windows 10 nebo 11."
LangString M_X64 ${LANG_SLOVAK} "Tento program vyžaduje 64-bitový Windows 10 alebo 11."
LangString M_X64 ${LANG_UKRAINIAN} "Для програми потрібна 64-бітна Windows 10 або 11."
LangString M_X64 ${LANG_RUSSIAN} "Для программы нужна 64-разрядная Windows 10 или 11."
LangString M_X64 ${LANG_TURKISH} "Bu program 64 bit Windows 10 veya 11 gerektirir."
LangString M_X64 ${LANG_SIMPCHINESE} "本程序需要 64 位 Windows 10 或 11。"
LangString M_SHORTCUT ${LANG_ENGLISH} "Rip, convert and burn discs"
LangString M_SHORTCUT ${LANG_POLISH} "Zgrywanie, konwersja i nagrywanie płyt"
LangString M_SHORTCUT ${LANG_GERMAN} "Rippen, konvertieren und Discs brennen"
LangString M_SHORTCUT ${LANG_FRENCH} "Extraire, convertir et graver des disques"
LangString M_SHORTCUT ${LANG_SPANISH} "Extraer, convertir y grabar discos"
LangString M_SHORTCUT ${LANG_ITALIAN} "Estrai, converti e masterizza dischi"
LangString M_SHORTCUT ${LANG_PORTUGUESEBR} "Extrair, converter e gravar discos"
LangString M_SHORTCUT ${LANG_DUTCH} "Rippen, converteren en schijven branden"
LangString M_SHORTCUT ${LANG_CZECH} "Ripování, převod a vypalování disků"
LangString M_SHORTCUT ${LANG_SLOVAK} "Ripovanie, prevod a napaľovanie diskov"
LangString M_SHORTCUT ${LANG_UKRAINIAN} "Копіювання, конвертація й запис дисків"
LangString M_SHORTCUT ${LANG_RUSSIAN} "Копирование, конвертация и запись дисков"
LangString M_SHORTCUT ${LANG_TURKISH} "Disk aktarma, dönüştürme ve yazma"
LangString M_SHORTCUT ${LANG_SIMPCHINESE} "抓取、转换和刻录光盘"
LangString T_CTX_CONV ${LANG_ENGLISH} "Convert with Audio & Discs"
LangString T_CTX_CONV ${LANG_POLISH} "Konwertuj w Audio i Płyty"
LangString T_CTX_CONV ${LANG_GERMAN} "Mit Audio & Discs konvertieren"
LangString T_CTX_CONV ${LANG_FRENCH} "Convertir avec Audio et Disques"
LangString T_CTX_CONV ${LANG_SPANISH} "Convertir con Audio y Discos"
LangString T_CTX_CONV ${LANG_ITALIAN} "Converti con Audio e Dischi"
LangString T_CTX_CONV ${LANG_PORTUGUESEBR} "Converter com Áudio e Discos"
LangString T_CTX_CONV ${LANG_DUTCH} "Converteren met Audio en Schijven"
LangString T_CTX_CONV ${LANG_CZECH} "Převést v Audio a Disky"
LangString T_CTX_CONV ${LANG_SLOVAK} "Previesť v Audio a Disky"
LangString T_CTX_CONV ${LANG_UKRAINIAN} "Конвертувати в Аудіо і Диски"
LangString T_CTX_CONV ${LANG_RUSSIAN} "Конвертировать в Аудио и Диски"
LangString T_CTX_CONV ${LANG_TURKISH} "Ses ve Diskler ile dönüştür"
LangString T_CTX_CONV ${LANG_SIMPCHINESE} "用音频与光盘转换"
LangString T_CTX_AUDIOCD ${LANG_ENGLISH} "Burn audio CD (Audio & Discs)"
LangString T_CTX_AUDIOCD ${LANG_POLISH} "Nagraj Audio CD (Audio i Płyty)"
LangString T_CTX_AUDIOCD ${LANG_GERMAN} "Audio-CD brennen (Audio & Discs)"
LangString T_CTX_AUDIOCD ${LANG_FRENCH} "Graver un CD audio (Audio et Disques)"
LangString T_CTX_AUDIOCD ${LANG_SPANISH} "Grabar CD de audio (Audio y Discos)"
LangString T_CTX_AUDIOCD ${LANG_ITALIAN} "Masterizza CD audio (Audio e Dischi)"
LangString T_CTX_AUDIOCD ${LANG_PORTUGUESEBR} "Gravar CD de áudio (Áudio e Discos)"
LangString T_CTX_AUDIOCD ${LANG_DUTCH} "Audio-cd branden (Audio en Schijven)"
LangString T_CTX_AUDIOCD ${LANG_CZECH} "Vypálit zvukové CD (Audio a Disky)"
LangString T_CTX_AUDIOCD ${LANG_SLOVAK} "Napáliť zvukové CD (Audio a Disky)"
LangString T_CTX_AUDIOCD ${LANG_UKRAINIAN} "Записати аудіо-CD (Аудіо і Диски)"
LangString T_CTX_AUDIOCD ${LANG_RUSSIAN} "Записать аудио-CD (Аудио и Диски)"
LangString T_CTX_AUDIOCD ${LANG_TURKISH} "Ses CD’si yaz (Ses ve Diskler)"
LangString T_CTX_AUDIOCD ${LANG_SIMPCHINESE} "刻录音频 CD（音频与光盘）"
LangString T_CTX_BURN ${LANG_ENGLISH} "Burn to disc (Audio & Discs)"
LangString T_CTX_BURN ${LANG_POLISH} "Nagraj na płytę (Audio i Płyty)"
LangString T_CTX_BURN ${LANG_GERMAN} "Auf Disc brennen (Audio & Discs)"
LangString T_CTX_BURN ${LANG_FRENCH} "Graver sur disque (Audio et Disques)"
LangString T_CTX_BURN ${LANG_SPANISH} "Grabar en disco (Audio y Discos)"
LangString T_CTX_BURN ${LANG_ITALIAN} "Masterizza su disco (Audio e Dischi)"
LangString T_CTX_BURN ${LANG_PORTUGUESEBR} "Gravar em disco (Áudio e Discos)"
LangString T_CTX_BURN ${LANG_DUTCH} "Op schijf branden (Audio en Schijven)"
LangString T_CTX_BURN ${LANG_CZECH} "Vypálit na disk (Audio a Disky)"
LangString T_CTX_BURN ${LANG_SLOVAK} "Napáliť na disk (Audio a Disky)"
LangString T_CTX_BURN ${LANG_UKRAINIAN} "Записати на диск (Аудіо і Диски)"
LangString T_CTX_BURN ${LANG_RUSSIAN} "Записать на диск (Аудио и Диски)"
LangString T_CTX_BURN ${LANG_TURKISH} "Diske yaz (Ses ve Diskler)"
LangString T_CTX_BURN ${LANG_SIMPCHINESE} "刻录到光盘（音频与光盘）"
LangString APPTITLE ${LANG_ENGLISH} "Audio & Discs by Paker"
LangString T_WELCOME ${LANG_ENGLISH} "Audio & Discs by Paker"
LangString APPTITLE ${LANG_POLISH} "Audio i Płyty by Paker"
LangString T_WELCOME ${LANG_POLISH} "Audio i Płyty by Paker"
LangString APPTITLE ${LANG_GERMAN} "Audio & Discs by Paker"
LangString T_WELCOME ${LANG_GERMAN} "Audio & Discs by Paker"
LangString APPTITLE ${LANG_FRENCH} "Audio et Disques by Paker"
LangString T_WELCOME ${LANG_FRENCH} "Audio et Disques by Paker"
LangString APPTITLE ${LANG_SPANISH} "Audio y Discos by Paker"
LangString T_WELCOME ${LANG_SPANISH} "Audio y Discos by Paker"
LangString APPTITLE ${LANG_ITALIAN} "Audio e Dischi by Paker"
LangString T_WELCOME ${LANG_ITALIAN} "Audio e Dischi by Paker"
LangString APPTITLE ${LANG_PORTUGUESEBR} "Áudio e Discos by Paker"
LangString T_WELCOME ${LANG_PORTUGUESEBR} "Áudio e Discos by Paker"
LangString APPTITLE ${LANG_DUTCH} "Audio en Schijven by Paker"
LangString T_WELCOME ${LANG_DUTCH} "Audio en Schijven by Paker"
LangString APPTITLE ${LANG_CZECH} "Audio a Disky by Paker"
LangString T_WELCOME ${LANG_CZECH} "Audio a Disky by Paker"
LangString APPTITLE ${LANG_SLOVAK} "Audio a Disky by Paker"
LangString T_WELCOME ${LANG_SLOVAK} "Audio a Disky by Paker"
LangString APPTITLE ${LANG_UKRAINIAN} "Аудіо і Диски by Paker"
LangString T_WELCOME ${LANG_UKRAINIAN} "Аудіо і Диски by Paker"
LangString APPTITLE ${LANG_RUSSIAN} "Аудио и Диски by Paker"
LangString T_WELCOME ${LANG_RUSSIAN} "Аудио и Диски by Paker"
LangString APPTITLE ${LANG_TURKISH} "Ses ve Diskler by Paker"
LangString T_WELCOME ${LANG_TURKISH} "Ses ve Diskler by Paker"
LangString APPTITLE ${LANG_SIMPCHINESE} "音频与光盘 by Paker"
LangString T_WELCOME ${LANG_SIMPCHINESE} "音频与光盘 by Paker"

; Uruchomienie programu na koncie użytkownika (bez uprawnień administratora) – przez Eksploratora.
Function RunAsUser
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
FunctionEnd

Var FinImg
Function FinishImgShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\fin.bmp" "welcome.bmp"
  ${NSD_SetStretchedImage} $mui.FinishPage.Image "$PLUGINSDIR\fin.bmp" $FinImg
FunctionEnd

Section "Program" SecMain
  SectionIn RO
  SetShellVarContext all
  !insertmacro PakerZapiszPrace "Audio i Plyty by Paker"
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 400
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "Audio i Płyty by Paker"
    StrCpy $INSTDIR "$INSTDIR\Audio i Płyty by Paker"
  ${EndIf}
  SetOutPath "$INSTDIR"
  File /r /x "*.pdb" "${SRCDIR}\*.*"
  File "license.txt"
  WriteUninstaller "$INSTDIR\Odinstaluj.exe"

  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}" "" "$INSTDIR\${EXE}"
  Delete "$SMPROGRAMS\Audio & Discs by Paker.lnk"
  Delete "$SMPROGRAMS\Audio i Płyty by Paker.lnk"
  Delete "$SMPROGRAMS\Audio & Discs by Paker.lnk"
  Delete "$SMPROGRAMS\Audio et Disques by Paker.lnk"
  Delete "$SMPROGRAMS\Audio y Discos by Paker.lnk"
  Delete "$SMPROGRAMS\Audio e Dischi by Paker.lnk"
  Delete "$SMPROGRAMS\Áudio e Discos by Paker.lnk"
  Delete "$SMPROGRAMS\Audio en Schijven by Paker.lnk"
  Delete "$SMPROGRAMS\Audio a Disky by Paker.lnk"
  Delete "$SMPROGRAMS\Audio a Disky by Paker.lnk"
  Delete "$SMPROGRAMS\Аудіо і Диски by Paker.lnk"
  Delete "$SMPROGRAMS\Аудио и Диски by Paker.lnk"
  Delete "$SMPROGRAMS\Ses ve Diskler by Paker.lnk"
  Delete "$SMPROGRAMS\音频与光盘 by Paker.lnk"
  CreateShortCut "$SMPROGRAMS\$(APPTITLE).lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"

  ; menu kontekstowe Eksploratora
  !macro CtxVerb KEY LABEL ARGS
    WriteRegStr HKLM "Software\Classes\${KEY}" "" "${LABEL}"
    WriteRegStr HKLM "Software\Classes\${KEY}" "Icon" "$INSTDIR\${EXE},0"
    WriteRegStr HKLM "Software\Classes\${KEY}" "MultiSelectModel" "Player"
    WriteRegStr HKLM "Software\Classes\${KEY}\command" "" '"$INSTDIR\${EXE}" ${ARGS} "%1"'
  !macroend
  !insertmacro CtxVerb "SystemFileAssociations\audio\shell\PakerAD.Convert" "$(T_CTX_CONV)" "--convert"
  !insertmacro CtxVerb "SystemFileAssociations\audio\shell\PakerAD.AudioCD" "$(T_CTX_AUDIOCD)" "--audiocd"
  !insertmacro CtxVerb "SystemFileAssociations\.flac\shell\PakerAD.Convert" "$(T_CTX_CONV)" "--convert"
  !insertmacro CtxVerb "SystemFileAssociations\.cue\shell\PakerAD.AudioCD" "$(T_CTX_AUDIOCD)" "--audiocd"
  !insertmacro CtxVerb "SystemFileAssociations\.iso\shell\PakerAD.Burn" "$(T_CTX_BURN)" "--burn"
  !insertmacro CtxVerb "SystemFileAssociations\.img\shell\PakerAD.Burn" "$(T_CTX_BURN)" "--burn"
  !insertmacro CtxVerb "SystemFileAssociations\.bin\shell\PakerAD.Burn" "$(T_CTX_BURN)" "--burn"
  !insertmacro CtxVerb "SystemFileAssociations\.nrg\shell\PakerAD.Burn" "$(T_CTX_BURN)" "--burn"
  !insertmacro CtxVerb "SystemFileAssociations\.mdf\shell\PakerAD.Burn" "$(T_CTX_BURN)" "--burn"
  !insertmacro CtxVerb "Directory\shell\PakerAD.Burn" "$(T_CTX_BURN)" "--burn"

  WriteRegStr HKLM "${UNINSTKEY}" "DisplayName" "$(APPTITLE)"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINSTKEY}" "Publisher" "pakersoft.com"
  WriteRegStr HKLM "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegStr HKLM "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Odinstaluj.exe" /S'
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINSTKEY}" "EstimatedSize" "$0"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

Function .onInstSuccess
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RUN" $R1
  ${IfNot} ${Errors}
    Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
  ${EndIf}
FunctionEnd

Function .onInit
  Call LangParse
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "$(M_X64)"
    Abort
  ${EndIf}
  SetRegView 64
FunctionEnd

Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
  SetRegView 64
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 300
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}"
  DeleteRegKey HKLM "Software\Paker\AudioDiscs"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "io.github.jkusa87art.audiodiscs"
  !insertmacro PakerUsunSkroty "$INSTDIR\${EXE}" all
  Delete "$SMPROGRAMS\Audio & Discs by Paker.lnk"
  Delete "$SMPROGRAMS\Audio i Płyty by Paker.lnk"
  Delete "$SMPROGRAMS\Audio & Discs by Paker.lnk"
  Delete "$SMPROGRAMS\Audio et Disques by Paker.lnk"
  Delete "$SMPROGRAMS\Audio y Discos by Paker.lnk"
  Delete "$SMPROGRAMS\Audio e Dischi by Paker.lnk"
  Delete "$SMPROGRAMS\Áudio e Discos by Paker.lnk"
  Delete "$SMPROGRAMS\Audio en Schijven by Paker.lnk"
  Delete "$SMPROGRAMS\Audio a Disky by Paker.lnk"
  Delete "$SMPROGRAMS\Audio a Disky by Paker.lnk"
  Delete "$SMPROGRAMS\Аудіо і Диски by Paker.lnk"
  Delete "$SMPROGRAMS\Аудио и Диски by Paker.lnk"
  Delete "$SMPROGRAMS\Ses ve Diskler by Paker.lnk"
  Delete "$SMPROGRAMS\音频与光盘 by Paker.lnk"
  ${un.GetFileName} "$INSTDIR" $0
  ${If} $0 == "Audio i Płyty by Paker"
    RMDir /r "$INSTDIR"
  ${Else}
    Delete "$INSTDIR\${EXE}"
    Delete "$INSTDIR\Odinstaluj.exe"
    RMDir "$INSTDIR"
  ${EndIf}
  DeleteRegKey HKLM "Software\Classes\SystemFileAssociations\audio\shell\PakerAD.Convert"
  DeleteRegKey HKLM "Software\Classes\SystemFileAssociations\audio\shell\PakerAD.AudioCD"
  DeleteRegKey HKLM "Software\Classes\SystemFileAssociations\.flac\shell\PakerAD.Convert"
  DeleteRegKey HKLM "Software\Classes\SystemFileAssociations\.cue\shell\PakerAD.AudioCD"
  DeleteRegKey HKLM "Software\Classes\SystemFileAssociations\.iso\shell\PakerAD.Burn"
  DeleteRegKey HKLM "Software\Classes\SystemFileAssociations\.img\shell\PakerAD.Burn"
  DeleteRegKey HKLM "Software\Classes\SystemFileAssociations\.bin\shell\PakerAD.Burn"
  DeleteRegKey HKLM "Software\Classes\SystemFileAssociations\.nrg\shell\PakerAD.Burn"
  DeleteRegKey HKLM "Software\Classes\SystemFileAssociations\.mdf\shell\PakerAD.Burn"
  DeleteRegKey HKLM "Software\Classes\Directory\shell\PakerAD.Burn"
  DeleteRegKey HKLM "${UNINSTKEY}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
