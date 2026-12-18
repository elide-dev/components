// Generated from de.json. Run bun run i18n:generate; do not edit.
import type { Messages } from "../messages";
const messages: Messages = {
  "appNav": {
    "navLabel": "Hauptnavigation",
    "docsBadge": "DOKU",
    "searchPlaceholder": "Suchen oder fragen",
    "searchLabel": "Suchen",
    "toggleTheme": "Farbschema wechseln",
    "language": "Sprache",
    "changelog": "Änderungsprotokoll",
    "install": "Installieren"
  },
  "mobileNav": {
    "openNavigation": "Navigation öffnen",
    "navLabel": "Mobile Navigation",
    "dialogLabel": "Navigationsmenü",
    "searchPlaceholder": "Suchen oder fragen",
    "searchLabel": "Suchen",
    "changelog": "Änderungsprotokoll",
    "sectionNavigation": "Navigation für {section}"
  },
  "sectionTabs": {
    "navLabel": "Bereiche"
  },
  "sidebar": {
    "navLabel": "Seitenleiste",
    "comingSoon": "Demnächst"
  },
  "tableOfContents": {
    "title": "Auf dieser Seite",
    "navLabel": "Inhaltsverzeichnis"
  },
  "codeBlock": {
    "copy": "Kopieren",
    "copied": "Kopiert",
    "terminal": "Terminal",
    "text": "Text",
    "lines": "Zeilen: {count}",
    "wrap": "Zeilen umbrechen",
    "added": "Hinzugefügt",
    "removed": "Entfernt",
    "breakpoint": "Haltepunkt",
    "currentLine": "Aktuelle Zeile",
    "warning": "Warnung",
    "error": "Fehler",
    "showMore": "{count} weitere Zeilen anzeigen",
    "showLess": "Weniger Zeilen anzeigen",
    "line": "Zeile {n}",
    "note": "Hinweis {n}",
    "folded": "{count} Zeilen ausgeblendet",
    "files": "Dateien",
    "covered": "Abgedeckt",
    "notCovered": "Nicht abgedeckt",
    "partiallyCovered": "Teilweise abgedeckt",
    "samples": "{percent} der Stichproben"
  },
  "terminal": {
    "copyCommands": "Befehle kopieren",
    "recording": "Terminalaufzeichnung",
    "play": "Abspielen",
    "pause": "Pausieren",
    "restart": "Neu starten",
    "speed": "Wiedergabegeschwindigkeit: {speed}",
    "seek": "Wiedergabeposition",
    "position": "{elapsed} von {total}",
    "loading": "Aufzeichnung wird geladen…",
    "unavailable": "Aufzeichnung nicht verfügbar",
    "copyCommand": "Befehl kopieren",
    "exitCode": "Exit-Code {code}",
    "jumpTo": "Springe zu {label}"
  },
  "codeSample": {
    "code": "Code",
    "output": "Ausgabe",
    "panel": "Bereich {n}"
  },
  "codeScene": {
    "label": "Code-Rundgang",
    "previous": "Vorheriger Schritt",
    "next": "Nächster Schritt",
    "play": "Rundgang abspielen",
    "pause": "Rundgang pausieren",
    "step": "Schritt {current} von {total}",
    "locals": "Lokale Variablen",
    "callStack": "Aufrufstapel",
    "coverage": "Zeilenabdeckung {percent}"
  },
  "copyCommand": {
    "copy": "Kopieren",
    "copied": "Kopiert"
  },
  "aiActions": {
    "title": "Mit KI verwenden",
    "copyAsMarkdown": "Als Markdown kopieren",
    "copied": "Kopiert"
  },
  "supportMatrix": {
    "caption": "Kompatibilitätsübersicht",
    "supported": "Unterstützt",
    "partial": "Teilweise",
    "notSupported": "Nicht unterstützt",
    "method": "Methode",
    "status": "Status",
    "notes": "Hinweise"
  },
  "statusBadge": {
    "implemented": "Implementiert",
    "supported": "Unterstützt",
    "partial": "Teilweise",
    "missing": "Nicht verfügbar",
    "planned": "Geplant",
    "intrinsic": "Intrinsisch",
    "native": "Nativ",
    "compat": "Kompatibel",
    "unsupported": "Nicht unterstützt",
    "never": "Wird nicht unterstützt"
  },
  "common": {
    "close": "Schließen",
    "noData": "Keine Daten"
  },
  "breadcrumbs": {
    "navLabel": "Brotkrümelnavigation"
  },
  "pageFooterNav": {
    "navLabel": "Seitennavigation",
    "previous": "Zurück",
    "next": "Weiter"
  },
  "commandPalette": {
    "label": "Befehlspalette",
    "placeholder": "Dokumentation, Befehle, APIs durchsuchen…",
    "empty": "Keine Ergebnisse gefunden."
  },
  "statStrip": {
    "label": "Statistiken"
  },
  "apiMethod": {
    "linkTo": "Link zu {name}",
    "thisMethod": "dieser Methode",
    "parameters": "Parameter",
    "returns": "Rückgabe"
  },
  "callout": {
    "note": "Hinweis",
    "tip": "Tipp",
    "important": "Wichtig",
    "warning": "Warnung",
    "caution": "Vorsicht"
  },
  "benchmarkComparison": {
    "baseline": "Referenz",
    "candidate": "Kandidat",
    "improved": "Um {percent} verbessert",
    "regressed": "Um {percent} verschlechtert",
    "unchanged": "Unverändert",
    "unavailable": "Relative Änderung nicht verfügbar"
  },
  "testGrid": {
    "all": "Alle",
    "passed": "Bestanden",
    "failed": "Fehlgeschlagen",
    "errored": "Fehler",
    "skipped": "Übersprungen",
    "unreported": "Nicht gemeldet",
    "reveal": "Auswahl anzeigen",
    "more": "… {count} weitere",
    "moreProblems": "… {count} weitere Fehlschläge, {passed} weitere",
    "moreGroups": "… {count} weitere Gruppen",
    "moreGroupsDetail": "{tests} Tests, {problems} brauchen Aufmerksamkeit"
  },
  "coverageMeter": {
    "value": "{covered} von {total} Zeilen abgedeckt ({percent})",
    "missing": "Keine Abdeckungsdaten",
    "empty": "Keine ausführbaren Zeilen",
    "missed": "verfehlt",
    "covered": "abgedeckt",
    "of": "von"
  },
  "coverageTreemap": {
    "missed": "{count} fehlend",
    "rank": "Nr. {rank} von {count}",
    "share": "{percent} der fehlenden Zeilen",
    "ifCovered": "{percent} bei voller Abdeckung",
    "files": "Dateien: {count}",
    "least": "Am wenigsten abgedeckt",
    "select": "auswählen",
    "open": "öffnen",
    "ranked": "Dateien nach fehlenden Zeilen sortiert",
    "gate": "Schwelle {percent}",
    "target": "Ziel {percent}"
  },
  "stackTrace": {
    "copy": "Trace kopieren",
    "cause": "Verursacht durch",
    "context": "Bei der Behandlung von",
    "suppressed": "Unterdrückt",
    "rootCause": "Grundursache",
    "folded": "{count} Bibliotheks- und Laufzeit-Frames",
    "fewer": "Weniger Frames",
    "frames": "{count} Frames",
    "shared": "{count} Frames wie oben",
    "host": "Elide-Host-Frame",
    "member": "Gruppierter Fehler {n}",
    "generated": "Kompiliert an {location}"
  },
  "testReport": {
    "waiting": "Warte auf Tests",
    "progress": "{done} von {total}",
    "failed": "{count} fehlgeschlagen",
    "errored": "{count} mit Fehler",
    "skipped": "{count} übersprungen",
    "passed": "{count} bestanden",
    "ofTotal": "von {total}",
    "allPassed": "Alle {count} bestanden",
    "stopped": "angehalten nach {done} von {total}",
    "rateTitle": "{passed} von {ran} ausgeführt, ohne übersprungene",
    "remaining": "noch etwa {time}",
    "failures": "Fehlschläge",
    "cases": "Testfälle",
    "showMore": "{count} weitere anzeigen",
    "overview": "Alle Tests",
    "tests": "{count} Tests",
    "running": "läuft",
    "replay": "Wiedergabe",
    "replayTitle": "Den Lauf in seinem eigenen Tempo wiedergeben",
    "play": "Abspielen",
    "pause": "Pause",
    "previous": "Vorheriger Fehlschlag",
    "next": "Nächster Fehlschlag",
    "position": "Position",
    "speed": "Geschwindigkeit",
    "close": "Wiedergabe schließen",
    "elapsed": "Verstrichen",
    "progressLabel": "Ausgeführte Tests",
    "firstFailure": "Erster Fehlschlag: {name}",
    "expected": "Erwartet",
    "actual": "Tatsächlich",
    "outcomePassed": "bestanden",
    "outcomeFailed": "Assertion fehlgeschlagen",
    "outcomeErrored": "Fehler",
    "outcomeSkipped": "übersprungen",
    "outcomeUnreported": "nicht gemeldet",
    "outcomePending": "noch nicht ausgeführt",
    "outcomeRunning": "läuft",
    "latest": "Letzter Fehlschlag",
    "casesLabel": "Tests nach Fall",
    "casesFailing": "{failing} von {cases} Fällen mit Fehlern",
    "caseSegment": "{group}: {state}, {tests} Tests",
    "caseRun": "{cases} Fälle: {state}, {tests} Tests"
  },
  "analysisFindings": {
    "places": "{count} Stellen",
    "more": "{count} weitere",
    "language": "Sprache"
  },
  "sourceInspector": {
    "unavailable": "Quelltext nicht verfügbar"
  },
  "barChart": {
    "over": "über",
    "under": "unter"
  },
  "apiSymbol": {
    "declaredIn": "Deklariert in",
    "annotations": "Annotationen",
    "contracts": "Verträge",
    "seeAlso": "Siehe auch"
  },
  "catalogSwitcher": {
    "versions": "Version",
    "modules": "Modul"
  },
  "themeSwitch": {
    "label": "Design: {current}. Wechseln zu {next}",
    "system": "System",
    "light": "hell",
    "dark": "dunkel"
  },
  "preferences": {
    "open": "Einstellungen",
    "title": "Einstellungen",
    "theme": "Design",
    "colorVision": "Farbsehen",
    "preview": "Statusfarben",
    "reset": "Auf Standard zurücksetzen",
    "default": "Standard",
    "defaultDescription": "Die üblichen Statusfarben.",
    "protanopia": "Rotschwäche (Protanopie)",
    "protanopiaDescription": "Bestanden wird blau und bleibt so von Fehlschlägen getrennt.",
    "deuteranopia": "Grünschwäche (Deuteranopie)",
    "deuteranopiaDescription": "Bestanden wird blau und bleibt so von Fehlschlägen getrennt.",
    "tritanopia": "Blauschwäche (Tritanopie)",
    "tritanopiaDescription": "Bernstein und die Abdeckungsstufen unterscheiden sich stärker in der Helligkeit.",
    "achromatopsia": "Keine Farbe (Achromatopsie)",
    "achromatopsiaDescription": "Der Status ist allein an Helligkeit und Zeichen zu erkennen.",
    "appearance": "Darstellung",
    "mode": "Modus",
    "coverageLow": "Geringe Abdeckung",
    "coveragePartial": "Teilweise",
    "coverageMet": "Erreicht",
    "themeSystem": "System",
    "themeLight": "Hell",
    "themeDark": "Dunkel",
    "done": "Fertig",
    "runFailed": "Lauf fehlgeschlagen",
    "runSucceeded": "Lauf erfolgreich",
    "runCanceled": "Lauf abgebrochen"
  },
  "hoverCard": {
    "passed": "Bestanden",
    "failed": "Fehlgeschlagen",
    "errored": "Fehler",
    "skipped": "Übersprungen",
    "pending": "Ausstehend",
    "running": "Läuft",
    "unreported": "Nicht gemeldet",
    "duration": "Dauer",
    "slow": "langsam",
    "attempt": "Versuch",
    "attemptOf": "{attempt} von {attempts}",
    "retries": "Wiederholungen",
    "runner": "Runner",
    "expected": "Erwartet",
    "actual": "Tatsächlich",
    "open": "Zum Öffnen klicken",
    "tests": "Tests",
    "slowest": "Am langsamsten",
    "hidden": "{count} weitere",
    "hiddenProblems": "{problems} brauchen Aufmerksamkeit",
    "opensGroup": "Klicken, um alle aus {target} aufzulisten",
    "opensList": "Klicken, um alle aufzulisten",
    "lines": "Zeilen",
    "branches": "Zweige",
    "functions": "Funktionen",
    "ratio": "{covered} / {total}",
    "belowTarget": "{points} Pkt. unter Ziel {target}",
    "aboveTarget": "{points} Pkt. über Ziel {target}",
    "atTarget": "Ziel {target} erreicht",
    "missed": "Fehlende Zeilen",
    "missedShare": "{share} aller fehlenden",
    "uncovered": "Nicht abgedeckt",
    "moreRanges": "+{count} weitere",
    "files": "Dateien",
    "worst": "Schwächste Datei",
    "unmeasured": "Keine ausführbaren Zeilen",
    "error": "Fehler",
    "warning": "Warnung",
    "note": "Hinweis",
    "rule": "Regel",
    "location": "Fundstelle",
    "path": "Pfad",
    "state": "Status",
    "new": "Neu",
    "existing": "Bestehend",
    "resolved": "Behoben",
    "occurrences": "Vorkommen",
    "succeeded": "Erfolgreich",
    "taskFailed": "Fehlgeschlagen",
    "taskRunning": "Läuft",
    "queued": "In Warteschlange",
    "taskSkipped": "Übersprungen",
    "canceled": "Abgebrochen",
    "waited": "Gewartet",
    "after": "Nach",
    "cache": "Cache",
    "cacheHit": "Treffer",
    "cacheMiss": "Fehltreffer",
    "output": "Ausgabe"
  },
  "testOutput": {
    "output": "Ausgabe",
    "streams": "Streams",
    "all": "Alle",
    "stdout": "stdout",
    "stderr": "stderr",
    "log": "Logs",
    "search": "Ausgabe durchsuchen",
    "matches": "{count} Treffer",
    "wrap": "Umbrechen",
    "copyAll": "Alles kopieren",
    "openLog": "Vollständiges Log öffnen",
    "omitted": "{count} Zeilen ausgelassen",
    "empty": "Keine Ausgabe",
    "openFull": "Gesamte Ausgabe öffnen"
  },
  "testDetail": {
    "back": "← Zurück zu den Fällen",
    "case": "Fall",
    "duration": "Dauer",
    "runner": "Runner",
    "attempts": "Versuche",
    "attempt": "Versuch {n}",
    "result": "Ergebnis",
    "output": "Ausgabe"
  },
  "loaders": {
    "loading": "Wird geladen",
    "progress": "Fortschritt"
  }
};
export default messages;
