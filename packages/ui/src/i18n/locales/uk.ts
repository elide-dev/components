// Generated from uk.json. Run bun run i18n:generate; do not edit.
import type { Messages } from "../messages";
const messages: Messages = {
  "appNav": {
    "navLabel": "Основна навігація",
    "docsBadge": "ДОКУМЕНТАЦІЯ",
    "searchPlaceholder": "Пошук або запитання",
    "searchLabel": "Пошук",
    "toggleTheme": "Змінити тему",
    "language": "Мова",
    "changelog": "Історія змін",
    "install": "Установити"
  },
  "mobileNav": {
    "openNavigation": "Відкрити навігацію",
    "navLabel": "Мобільна навігація",
    "dialogLabel": "Меню навігації",
    "searchPlaceholder": "Пошук або запитання",
    "searchLabel": "Пошук",
    "changelog": "Історія змін",
    "sectionNavigation": "Навігація розділом {section}"
  },
  "sectionTabs": {
    "navLabel": "Розділи"
  },
  "sidebar": {
    "navLabel": "Бічна панель",
    "comingSoon": "Незабаром"
  },
  "tableOfContents": {
    "title": "На цій сторінці",
    "navLabel": "Зміст"
  },
  "codeBlock": {
    "copy": "Копіювати",
    "copied": "Скопійовано",
    "terminal": "Термінал",
    "text": "текст",
    "lines": "Рядків: {count}",
    "wrap": "Перенесення рядків",
    "added": "Додано",
    "removed": "Видалено",
    "breakpoint": "Точка зупинки",
    "currentLine": "Поточний рядок",
    "warning": "Попередження",
    "error": "Помилка",
    "showMore": "Показати ще рядків: {count}",
    "showLess": "Показати менше рядків",
    "line": "Рядок {n}",
    "note": "Примітка {n}",
    "folded": "Приховано рядків: {count}",
    "files": "Файли",
    "covered": "Покрито",
    "notCovered": "Не покрито",
    "partiallyCovered": "Частково покрито",
    "samples": "{percent} вибірок"
  },
  "terminal": {
    "copyCommands": "Копіювати команди",
    "recording": "Запис термінала",
    "play": "Відтворити",
    "pause": "Пауза",
    "restart": "Почати знову",
    "speed": "Швидкість відтворення: {speed}",
    "seek": "Позиція відтворення",
    "position": "{elapsed} з {total}",
    "loading": "Завантаження запису…",
    "unavailable": "Запис недоступний",
    "copyCommand": "Копіювати команду",
    "exitCode": "Код виходу {code}",
    "jumpTo": "Перейти до {label}"
  },
  "codeSample": {
    "code": "Код",
    "output": "Вивід",
    "panel": "Панель {n}"
  },
  "codeScene": {
    "label": "Огляд коду",
    "previous": "Попередній крок",
    "next": "Наступний крок",
    "play": "Відтворити огляд",
    "pause": "Призупинити огляд",
    "step": "Крок {current} з {total}",
    "locals": "Локальні змінні",
    "callStack": "Стек викликів",
    "coverage": "Покриття рядків {percent}"
  },
  "copyCommand": {
    "copy": "Копіювати",
    "copied": "Скопійовано"
  },
  "aiActions": {
    "title": "Використовувати з ШІ",
    "copyAsMarkdown": "Копіювати як Markdown",
    "copied": "Скопійовано"
  },
  "supportMatrix": {
    "caption": "Таблиця підтримки",
    "supported": "Підтримується",
    "partial": "Частково",
    "notSupported": "Не підтримується",
    "method": "Метод",
    "status": "Статус",
    "notes": "Примітки"
  },
  "statusBadge": {
    "implemented": "Реалізовано",
    "supported": "Підтримується",
    "partial": "Частково",
    "missing": "Відсутнє",
    "planned": "Заплановано",
    "intrinsic": "Вбудовано",
    "native": "Нативно",
    "compat": "Сумісно",
    "unsupported": "Не підтримується",
    "never": "Не підтримуватиметься"
  },
  "common": {
    "close": "Закрити",
    "noData": "Немає даних"
  },
  "breadcrumbs": {
    "navLabel": "Навігаційний ланцюжок"
  },
  "pageFooterNav": {
    "navLabel": "Навігація сторінками",
    "previous": "Назад",
    "next": "Далі"
  },
  "commandPalette": {
    "label": "Палітра команд",
    "placeholder": "Пошук документації, команд, API…",
    "empty": "Нічого не знайдено."
  },
  "statStrip": {
    "label": "Статистика"
  },
  "apiMethod": {
    "linkTo": "Посилання на {name}",
    "thisMethod": "цей метод",
    "parameters": "Параметри",
    "returns": "Повертає"
  },
  "callout": {
    "note": "Примітка",
    "tip": "Порада",
    "important": "Важливо",
    "warning": "Попередження",
    "caution": "Обережно"
  },
  "benchmarkComparison": {
    "baseline": "Базове значення",
    "candidate": "Кандидат",
    "improved": "Покращення на {percent}",
    "regressed": "Погіршення на {percent}",
    "unchanged": "Без змін",
    "unavailable": "Відносна зміна недоступна"
  },
  "testGrid": {
    "all": "Усі",
    "passed": "Пройдено",
    "failed": "Не пройдено",
    "errored": "Помилка",
    "skipped": "Пропущено",
    "unreported": "Немає даних",
    "reveal": "Показати вибране",
    "more": "… ще {count}",
    "moreProblems": "… ще збоїв: {count}, ще: {passed}",
    "moreGroups": "… ще груп: {count}",
    "moreGroupsDetail": "Тестів: {tests}, потребують уваги: {problems}"
  },
  "coverageMeter": {
    "value": "Покрито рядків: {covered} з {total} ({percent})",
    "missing": "Немає даних про покриття",
    "empty": "Немає виконуваних рядків",
    "missed": "пропущено",
    "covered": "покрито",
    "of": "з"
  },
  "coverageTreemap": {
    "missed": "не покрито: {count}",
    "rank": "№ {rank} з {count}",
    "share": "{percent} непокритих рядків",
    "ifCovered": "{percent} у разі покриття",
    "files": "Файлів: {count}",
    "least": "Найменше покриття",
    "select": "вибрати",
    "open": "відкрити",
    "ranked": "Файли за кількістю непокритих рядків",
    "gate": "Поріг {percent}",
    "target": "ціль {percent}"
  },
  "stackTrace": {
    "copy": "Копіювати трасування",
    "cause": "Спричинено",
    "context": "Під час обробки",
    "suppressed": "Придушено",
    "rootCause": "першопричина",
    "folded": "Кадри бібліотек і середовища: {count}",
    "fewer": "Менше кадрів",
    "frames": "Кадри: {count}",
    "shared": "Кадри, спільні з попереднім: {count}",
    "host": "Кадр хоста Elide",
    "member": "Помилка групи {n}",
    "generated": "Скомпільовано: {location}"
  },
  "testReport": {
    "waiting": "Очікування тестів",
    "progress": "{done} з {total}",
    "failed": "не пройдено: {count}",
    "errored": "з помилкою: {count}",
    "skipped": "пропущено: {count}",
    "passed": "пройдено: {count}",
    "ofTotal": "з {total}",
    "allPassed": "Пройдено всі: {count}",
    "stopped": "зупинено після {done} з {total}",
    "rateTitle": "Пройдено {passed} з {ran} виконаних, без пропущених",
    "remaining": "залишилось близько {time}",
    "failures": "Збої",
    "cases": "Набори",
    "showMore": "Показати ще: {count}",
    "overview": "Усі тести",
    "tests": "Тестів: {count}",
    "running": "виконується",
    "replay": "Повтор",
    "replayTitle": "Повторити прогін у власному темпі",
    "play": "Відтворити",
    "pause": "Пауза",
    "previous": "Попередній збій",
    "next": "Наступний збій",
    "position": "Позиція",
    "speed": "Швидкість",
    "close": "Закрити повтор",
    "elapsed": "Минуло",
    "progressLabel": "Виконано тестів",
    "firstFailure": "Перший збій: {name}",
    "expected": "Очікувано",
    "actual": "Отримано",
    "outcomePassed": "пройдено",
    "outcomeFailed": "перевірку не пройдено",
    "outcomeErrored": "помилка",
    "outcomeSkipped": "пропущено",
    "outcomeUnreported": "немає даних",
    "outcomePending": "ще не виконано",
    "outcomeRunning": "виконується",
    "latest": "Останній збій",
    "casesLabel": "Тести за наборами",
    "casesFailing": "Збої в {failing} з {cases} наборів",
    "caseSegment": "{group}: {state}, тестів: {tests}",
    "caseRun": "Наборів: {cases}; {state}, тестів: {tests}"
  },
  "analysisFindings": {
    "places": "місць: {count}",
    "more": "ще: {count}",
    "language": "Мова"
  },
  "sourceInspector": {
    "unavailable": "Код недоступний"
  },
  "barChart": {
    "over": "вище",
    "under": "нижче"
  },
  "apiSymbol": {
    "declaredIn": "Оголошено в",
    "annotations": "Анотації",
    "contracts": "Контракти",
    "seeAlso": "Див. також"
  },
  "catalogSwitcher": {
    "versions": "Версія",
    "modules": "Модуль"
  },
  "themeSwitch": {
    "label": "Тема: {current}. Перемкнути на {next}",
    "system": "системна",
    "light": "світла",
    "dark": "темна"
  },
  "preferences": {
    "open": "Налаштування",
    "title": "Налаштування",
    "theme": "Тема",
    "colorVision": "Кольоровий зір",
    "preview": "Кольори стану",
    "reset": "Скинути налаштування",
    "default": "Звичайний",
    "defaultDescription": "Стандартні кольори стану.",
    "protanopia": "Слабке сприйняття червоного (протанопія)",
    "protanopiaDescription": "Пройдене стає синім і відрізняється від збоїв.",
    "deuteranopia": "Слабке сприйняття зеленого (дейтеранопія)",
    "deuteranopiaDescription": "Пройдене стає синім і відрізняється від збоїв.",
    "tritanopia": "Слабке сприйняття синього (тританопія)",
    "tritanopiaDescription": "Бурштиновий і рівні покриття більше різняться яскравістю.",
    "achromatopsia": "Без кольору (ахроматопсія)",
    "achromatopsiaDescription": "Стан передається лише яскравістю та позначками.",
    "appearance": "Вигляд",
    "mode": "Режим",
    "coverageLow": "Низьке покриття",
    "coveragePartial": "Часткове",
    "coverageMet": "Досягнуто",
    "themeSystem": "Системна",
    "themeLight": "Світла",
    "themeDark": "Темна",
    "done": "Готово",
    "runFailed": "Запуск не вдався",
    "runSucceeded": "Запуск успішний",
    "runCanceled": "Запуск скасовано"
  },
  "hoverCard": {
    "passed": "Пройдено",
    "failed": "Не пройдено",
    "errored": "Помилка",
    "skipped": "Пропущено",
    "pending": "Очікує",
    "running": "Виконується",
    "unreported": "Немає даних",
    "duration": "Тривалість",
    "slow": "повільний",
    "attempt": "Спроба",
    "attemptOf": "{attempt} з {attempts}",
    "retries": "Повтори",
    "runner": "Виконавець",
    "expected": "Очікувано",
    "actual": "Отримано",
    "open": "Натисніть, щоб відкрити",
    "tests": "Тести",
    "slowest": "Найповільніші",
    "hidden": "ще {count}",
    "hiddenProblems": "потребують уваги: {problems}",
    "opensGroup": "Натисніть, щоб показати все з {target}",
    "opensList": "Натисніть, щоб показати всі",
    "lines": "Рядки",
    "branches": "Гілки",
    "functions": "Функції",
    "ratio": "{covered} / {total}",
    "belowTarget": "на {points} в. п. нижче цілі {target}",
    "aboveTarget": "на {points} в. п. вище цілі {target}",
    "atTarget": "На рівні цілі {target}",
    "missed": "Непокриті рядки",
    "missedShare": "{share} усіх непокритих",
    "uncovered": "Не покрито",
    "moreRanges": "+ще {count}",
    "files": "Файли",
    "worst": "Найгірший файл",
    "unmeasured": "Немає виконуваних рядків",
    "error": "Помилка",
    "warning": "Попередження",
    "note": "Примітка",
    "rule": "Правило",
    "location": "Розташування",
    "path": "Шлях",
    "state": "Стан",
    "new": "Нова",
    "existing": "Наявна",
    "resolved": "Виправлена",
    "occurrences": "Входження",
    "succeeded": "Успішно",
    "taskFailed": "Збій",
    "taskRunning": "Виконується",
    "queued": "У черзі",
    "taskSkipped": "Пропущено",
    "canceled": "Скасовано",
    "waited": "Очікування",
    "after": "Після",
    "cache": "Кеш",
    "cacheHit": "влучання",
    "cacheMiss": "промах",
    "output": "Вивід"
  },
  "testOutput": {
    "output": "Вивід",
    "streams": "Потоки",
    "all": "Усі",
    "stdout": "stdout",
    "stderr": "stderr",
    "log": "журнал",
    "search": "Пошук у виводі",
    "matches": "Збігів: {count}",
    "wrap": "Переносити",
    "copyAll": "Копіювати все",
    "openLog": "Відкрити повний журнал",
    "omitted": "Пропущено рядків: {count}",
    "empty": "Немає виводу",
    "openFull": "Відкрити весь вивід"
  },
  "testDetail": {
    "back": "← До випадків",
    "case": "Випадок",
    "duration": "Тривалість",
    "runner": "Ранер",
    "attempts": "Спроби",
    "attempt": "Спроба {n}",
    "result": "Результат",
    "output": "Вивід"
  },
  "loaders": {
    "loading": "Завантаження",
    "progress": "Перебіг виконання"
  }
};
export default messages;
