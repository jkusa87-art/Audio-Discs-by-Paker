# Pilotaż asystenta Paker — Audio i Płyty (20.12.2026)

- Wspólny lokalny rdzeń 0.1.0, panel i mowa z gałęzi QR `feature/paker-assistant-pilot`, commit bc1d1f752e9f95695a6cb0b7be407a6e746e2598. Panel dostosowano do zamykania przez Android Wstecz i lokalnych zmiennych motywu.
- Wpisz lub powiedz „chcę nagrać płytę CD”, wybierz „audio cd” albo „płyta z danymi”, potem „dalej”. Po każdym poleceniu nowy odczyt napędów i nośnika; przy nieznanym stanie nie deklaruje gotowości. Sprawdza pusty zapisywalny CD-R/RW, liczbę plików, limit 99 ścieżek Audio CD i szacowaną pojemność. Szacunek nie zastępuje walidacji silnika nagrywania; pomocnik sprzętowy może zgłosić brak nośnika także przy problemie dostępu.
- „otwórz nagrywanie” w trybie wykonawcy tylko otwiera zakładkę. Asystent nie wywołuje zapisu, czyszczenia, wysuwania, formatu, montowania ani operacji na plikach. Użytkownik sam wybiera pliki i zatwierdza normalne okno nagrywania. Status aktywnego zadania z istniejącej kolejki. Nie przypisuje automatycznie zakończonych zadań do sesji poradnika.
- Wszystkie 14 języków panelu i poleceń, lokalna mowa jeśli dostępna w środowisku web/Electron. Android nie ma tu natywnego mostu ani napędu; pozostaje tekst. Nie dodano uprawnień, kluczy ani sieci. Bez dostawcy generatywnego.
- Przed wydaniem: test na rzeczywistym Windows z CD-R/RW, różnymi napędami, błędami odczytu, wymianą nośnika, wyborem plików, potwierdzeniem/odmową, przepełnieniem, 14 językami, mikrofonem i TTS, motywami i małym ekranem. Ręczna weryfikacja końcowego wyniku i kompatybilności aktualizacji. Nie publikować jako wersji produkcyjnej.

Testy: `node tests/test.js` i `node --test tests/assistant.test.js`.
