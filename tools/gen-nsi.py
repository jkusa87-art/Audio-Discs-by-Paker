#!/usr/bin/env python3
"""Tworzy desktop/installer/app.nsi (UTF-8 z BOM, 14 języków, English pierwszy)."""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N = json.load(open(os.path.join(ROOT, 'i18n', 'names.json'), encoding='utf-8'))
LANGS = [('en','ENGLISH','English'),('pl','POLISH','Polish'),('de','GERMAN','German'),('fr','FRENCH','French'),('es','SPANISH','Spanish'),('it','ITALIAN','Italian'),('pt','PORTUGUESEBR','PortugueseBR'),('nl','DUTCH','Dutch'),('cs','CZECH','Czech'),('sk','SLOVAK','Slovak'),('uk','UKRAINIAN','Ukrainian'),('ru','RUSSIAN','Russian'),('tr','TURKISH','Turkish'),('zh','SIMPCHINESE','SimpChinese')]
T = {
 'T_WELCOME_TEXT': {
  'en':'Free program from the Paker family – no account needed.$\\r$\\n$\\r$\\nRip CDs to MP3 and FLAC, convert audio files, burn data discs, audio CDs and MP3 discs for the car, create and burn ISO images and copy discs.$\\r$\\n$\\r$\\nClick Next to continue.',
  'pl':'Darmowy program z rodziny Paker – bez konta.$\\r$\\n$\\r$\\nZgrywanie płyt CD do MP3 i FLAC, konwersja plików audio, nagrywanie płyt z danymi, Audio CD i MP3 do auta, obrazy ISO i kopiowanie płyt.$\\r$\\n$\\r$\\nKliknij Dalej, aby kontynuować.',
  'de':'Kostenloses Programm aus der Paker-Familie – ohne Konto.$\\r$\\n$\\r$\\nCDs in MP3 und FLAC rippen, Audiodateien konvertieren, Daten-Discs, Audio-CDs und MP3-Discs fürs Auto brennen, ISO-Abbilder erstellen und brennen, Discs kopieren.$\\r$\\n$\\r$\\nKlicken Sie auf Weiter.',
  'fr':'Programme gratuit de la famille Paker – sans compte.$\\r$\\n$\\r$\\nExtraire des CD en MP3 et FLAC, convertir des fichiers audio, graver des disques de données, des CD audio et des MP3 pour la voiture, créer et graver des images ISO, copier des disques.$\\r$\\n$\\r$\\nCliquez sur Suivant pour continuer.',
  'es':'Programa gratuito de la familia Paker, sin cuenta.$\\r$\\n$\\r$\\nExtrae CD a MP3 y FLAC, convierte archivos de audio, graba discos de datos, CD de audio y MP3 para el coche, crea y graba imágenes ISO y copia discos.$\\r$\\n$\\r$\\nHaz clic en Siguiente para continuar.',
  'it':'Programma gratuito della famiglia Paker, senza account.$\\r$\\n$\\r$\\nEstrai CD in MP3 e FLAC, converti file audio, masterizza dischi dati, CD audio e MP3 per l’auto, crea e masterizza immagini ISO, copia dischi.$\\r$\\n$\\r$\\nFai clic su Avanti per continuare.',
  'pt':'Programa gratuito da família Paker – sem conta.$\\r$\\n$\\r$\\nExtraia CD para MP3 e FLAC, converta ficheiros de áudio, grave discos de dados, CD de áudio e MP3 para o carro, crie e grave imagens ISO e copie discos.$\\r$\\n$\\r$\\nClique em Seguinte para continuar.',
  'nl':'Gratis programma uit de Paker-familie – zonder account.$\\r$\\n$\\r$\\nCd’s rippen naar MP3 en FLAC, audiobestanden converteren, gegevensschijven, audio-cd’s en mp3 voor de auto branden, ISO-images maken en branden, schijven kopiëren.$\\r$\\n$\\r$\\nKlik op Volgende om door te gaan.',
  'cs':'Bezplatný program z rodiny Paker – bez účtu.$\\r$\\n$\\r$\\nRipování CD do MP3 a FLAC, převod zvukových souborů, vypalování datových disků, zvukových CD a MP3 do auta, obrazy ISO a kopírování disků.$\\r$\\n$\\r$\\nPokračujte kliknutím na Další.',
  'sk':'Bezplatný program z rodiny Paker – bez účtu.$\\r$\\n$\\r$\\nRipovanie CD do MP3 a FLAC, prevod zvukových súborov, napaľovanie dátových diskov, zvukových CD a MP3 do auta, obrazy ISO a kopírovanie diskov.$\\r$\\n$\\r$\\nPokračujte kliknutím na Ďalej.',
  'uk':'Безкоштовна програма з родини Paker – без облікового запису.$\\r$\\n$\\r$\\nКопіювання CD у MP3 і FLAC, конвертація аудіо, запис дисків з даними, аудіо-CD і MP3 для авто, образи ISO та копіювання дисків.$\\r$\\n$\\r$\\nНатисніть «Далі», щоб продовжити.',
  'ru':'Бесплатная программа из семейства Paker – без учётной записи.$\\r$\\n$\\r$\\nКопирование CD в MP3 и FLAC, конвертация аудио, запись дисков с данными, аудио-CD и MP3 для авто, образы ISO и копирование дисков.$\\r$\\n$\\r$\\nНажмите «Далее», чтобы продолжить.',
  'tr':'Paker ailesinden ücretsiz program – hesap gerekmez.$\\r$\\n$\\r$\\nCD’leri MP3 ve FLAC’a aktarın, ses dosyalarını dönüştürün, veri diskleri, ses CD’leri ve araç için MP3 yazın, ISO kalıpları oluşturup yazın, disk kopyalayın.$\\r$\\n$\\r$\\nDevam etmek için İleri’ye tıklayın.',
  'zh':'来自 Paker 系列的免费程序，无需账户。$\\r$\\n$\\r$\\n将 CD 抓取为 MP3 和 FLAC、转换音频文件、刻录数据光盘、音频 CD 和车载 MP3、创建并刻录 ISO 映像、复制光盘。$\\r$\\n$\\r$\\n单击“下一步”继续。'},
 'T_FINISH': {'en':'Done','pl':'Gotowe','de':'Fertig','fr':'Terminé','es':'Listo','it':'Fatto','pt':'Pronto','nl':'Klaar','cs':'Hotovo','sk':'Hotovo','uk':'Готово','ru':'Готово','tr':'Tamam','zh':'完成'},
 'T_FINISH_TEXT_X': {
  'en':'is installed.$\\r$\\n$\\r$\\nStart the program and insert a disc or add files.',
  'pl':'– zainstalowano.$\\r$\\n$\\r$\\nUruchom program i włóż płytę albo dodaj pliki.',
  'de':'ist installiert.$\\r$\\n$\\r$\\nStarten Sie das Programm und legen Sie eine Disc ein oder fügen Sie Dateien hinzu.',
  'fr':'est installé.$\\r$\\n$\\r$\\nLancez le programme et insérez un disque ou ajoutez des fichiers.',
  'es':'está instalado.$\\r$\\n$\\r$\\nInicia el programa e introduce un disco o añade archivos.',
  'it':'è installato.$\\r$\\n$\\r$\\nAvvia il programma e inserisci un disco o aggiungi file.',
  'pt':'está instalado.$\\r$\\n$\\r$\\nInicie o programa e insira um disco ou adicione ficheiros.',
  'nl':'is geïnstalleerd.$\\r$\\n$\\r$\\nStart het programma en plaats een schijf of voeg bestanden toe.',
  'cs':'je nainstalováno.$\\r$\\n$\\r$\\nSpusťte program a vložte disk nebo přidejte soubory.',
  'sk':'je nainštalované.$\\r$\\n$\\r$\\nSpustite program a vložte disk alebo pridajte súbory.',
  'uk':'встановлено.$\\r$\\n$\\r$\\nЗапустіть програму й вставте диск або додайте файли.',
  'ru':'установлено.$\\r$\\n$\\r$\\nЗапустите программу и вставьте диск или добавьте файлы.',
  'tr':'yüklendi.$\\r$\\n$\\r$\\nProgramı başlatın ve bir disk takın ya da dosya ekleyin.',
  'zh':'已安装。$\\r$\\n$\\r$\\n启动程序，放入光盘或添加文件。'},
 'T_RUN_X': {'en':'Run','pl':'Uruchom','de':'Starten:','fr':'Lancer','es':'Ejecutar','it':'Avvia','pt':'Executar','nl':'Start','cs':'Spustit','sk':'Spustiť','uk':'Запустити','ru':'Запустить','tr':'Çalıştır:','zh':'运行'},
 'M_X64': {'en':'This program requires 64-bit Windows 10 or 11.','pl':'Ten program wymaga 64-bitowego Windows 10 lub 11.','de':'Dieses Programm benötigt Windows 10 oder 11 (64 Bit).','fr':'Ce programme nécessite Windows 10 ou 11 en 64 bits.','es':'Este programa requiere Windows 10 u 11 de 64 bits.','it':'Questo programma richiede Windows 10 o 11 a 64 bit.','pt':'Este programa requer Windows 10 ou 11 de 64 bits.','nl':'Dit programma vereist 64-bits Windows 10 of 11.','cs':'Tento program vyžaduje 64bitový Windows 10 nebo 11.','sk':'Tento program vyžaduje 64-bitový Windows 10 alebo 11.','uk':'Для програми потрібна 64-бітна Windows 10 або 11.','ru':'Для программы нужна 64-разрядная Windows 10 или 11.','tr':'Bu program 64 bit Windows 10 veya 11 gerektirir.','zh':'本程序需要 64 位 Windows 10 或 11。'},
 'M_SHORTCUT': {'en':'Rip, convert and burn discs','pl':'Zgrywanie, konwersja i nagrywanie płyt','de':'Rippen, konvertieren und Discs brennen','fr':'Extraire, convertir et graver des disques','es':'Extraer, convertir y grabar discos','it':'Estrai, converti e masterizza dischi','pt':'Extrair, converter e gravar discos','nl':'Rippen, converteren en schijven branden','cs':'Ripování, převod a vypalování disků','sk':'Ripovanie, prevod a napaľovanie diskov','uk':'Копіювання, конвертація й запис дисків','ru':'Копирование, конвертация и запись дисков','tr':'Disk aktarma, dönüştürme ve yazma','zh':'抓取、转换和刻录光盘'},
 'T_CTX_CONV': {'en':'Convert with Audio & Discs','pl':'Konwertuj w Audio i Płyty','de':'Mit Audio & Discs konvertieren','fr':'Convertir avec Audio et Disques','es':'Convertir con Audio y Discos','it':'Converti con Audio e Dischi','pt':'Converter com Áudio e Discos','nl':'Converteren met Audio en Schijven','cs':'Převést v Audio a Disky','sk':'Previesť v Audio a Disky','uk':'Конвертувати в Аудіо і Диски','ru':'Конвертировать в Аудио и Диски','tr':'Ses ve Diskler ile dönüştür','zh':'用音频与光盘转换'},
 'T_CTX_AUDIOCD': {'en':'Burn audio CD (Audio & Discs)','pl':'Nagraj Audio CD (Audio i Płyty)','de':'Audio-CD brennen (Audio & Discs)','fr':'Graver un CD audio (Audio et Disques)','es':'Grabar CD de audio (Audio y Discos)','it':'Masterizza CD audio (Audio e Dischi)','pt':'Gravar CD de áudio (Áudio e Discos)','nl':'Audio-cd branden (Audio en Schijven)','cs':'Vypálit zvukové CD (Audio a Disky)','sk':'Napáliť zvukové CD (Audio a Disky)','uk':'Записати аудіо-CD (Аудіо і Диски)','ru':'Записать аудио-CD (Аудио и Диски)','tr':'Ses CD’si yaz (Ses ve Diskler)','zh':'刻录音频 CD（音频与光盘）'},
 'T_CTX_BURN': {'en':'Burn to disc (Audio & Discs)','pl':'Nagraj na płytę (Audio i Płyty)','de':'Auf Disc brennen (Audio & Discs)','fr':'Graver sur disque (Audio et Disques)','es':'Grabar en disco (Audio y Discos)','it':'Masterizza su disco (Audio e Dischi)','pt':'Gravar em disco (Áudio e Discos)','nl':'Op schijf branden (Audio en Schijven)','cs':'Vypálit na disk (Audio a Disky)','sk':'Napáliť na disk (Audio a Disky)','uk':'Записати на диск (Аудіо і Диски)','ru':'Записать на диск (Аудио и Диски)','tr':'Diske yaz (Ses ve Diskler)','zh':'刻录到光盘（音频与光盘）'},
}
lines = []
for k, v in T.items():
    for code, L, _ in LANGS:
        name = N[code]
        if k == 'T_FINISH_TEXT_X': lines.append(f'LangString T_FINISH_TEXT ${{LANG_{L}}} "{name} {v[code]}"')
        elif k == 'T_RUN_X': lines.append(f'LangString T_RUN ${{LANG_{L}}} "{v[code]} {name}"')
        else: lines.append(f'LangString {k} ${{LANG_{L}}} "{v[code]}"')
for code, L, _ in LANGS:
    lines.append(f'LangString APPTITLE ${{LANG_{L}}} "{N[code]}"'); lines.append(f'LangString T_WELCOME ${{LANG_{L}}} "{N[code]}"')
links_del = '\n'.join(f'  Delete "$SMPROGRAMS\\{N[c]}.lnk"' for c, _, _ in LANGS)
tpl = open(os.path.join(ROOT, 'tools', 'app.nsi.in'), encoding='utf-8').read()
out = tpl.replace('@LANGS@', '\n'.join(f'!insertmacro MUI_LANGUAGE "{n}"' for _, _, n in LANGS)).replace('@STRINGS@', '\n'.join(lines)).replace('@DELLINKS@', links_del)
open(os.path.join(ROOT, 'desktop', 'installer', 'app.nsi'), 'w', encoding='utf-8-sig').write(out)
print('ok')
