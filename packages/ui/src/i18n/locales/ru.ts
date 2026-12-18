// Generated from ru.json. Run bun run i18n:generate; do not edit.
import type { Messages } from "../messages";
const messages: Messages = {
  "appNav": {
    "navLabel": "Основная навигация",
    "docsBadge": "ДОКУМЕНТАЦИЯ",
    "searchPlaceholder": "Поиск или вопрос",
    "searchLabel": "Поиск",
    "toggleTheme": "Сменить тему",
    "language": "Язык",
    "changelog": "История изменений",
    "install": "Установить"
  },
  "mobileNav": {
    "openNavigation": "Открыть навигацию",
    "navLabel": "Мобильная навигация",
    "dialogLabel": "Меню навигации",
    "searchPlaceholder": "Поиск или вопрос",
    "searchLabel": "Поиск",
    "changelog": "История изменений",
    "sectionNavigation": "Навигация по разделу {section}"
  },
  "sectionTabs": {
    "navLabel": "Разделы"
  },
  "sidebar": {
    "navLabel": "Боковая панель",
    "comingSoon": "Скоро"
  },
  "tableOfContents": {
    "title": "На этой странице",
    "navLabel": "Оглавление"
  },
  "codeBlock": {
    "copy": "Копировать",
    "copied": "Скопировано",
    "terminal": "Терминал",
    "text": "текст",
    "lines": "Строк: {count}",
    "wrap": "Перенос строк",
    "added": "Добавлено",
    "removed": "Удалено",
    "breakpoint": "Точка останова",
    "currentLine": "Текущая строка",
    "warning": "Предупреждение",
    "error": "Ошибка",
    "showMore": "Показать ещё строк: {count}",
    "showLess": "Показать меньше строк",
    "line": "Строка {n}",
    "note": "Примечание {n}",
    "folded": "Скрыто строк: {count}",
    "files": "Файлы",
    "covered": "Покрыта",
    "notCovered": "Не покрыта",
    "partiallyCovered": "Частично покрыта",
    "samples": "{percent} выборок"
  },
  "terminal": {
    "copyCommands": "Копировать команды",
    "recording": "Запись терминала",
    "play": "Воспроизвести",
    "pause": "Пауза",
    "restart": "Начать заново",
    "speed": "Скорость воспроизведения: {speed}",
    "seek": "Позиция воспроизведения",
    "position": "{elapsed} из {total}",
    "loading": "Загрузка записи…",
    "unavailable": "Запись недоступна",
    "copyCommand": "Копировать команду",
    "exitCode": "Код выхода {code}",
    "jumpTo": "Перейти к {label}"
  },
  "codeSample": {
    "code": "Код",
    "output": "Вывод",
    "panel": "Панель {n}"
  },
  "codeScene": {
    "label": "Обзор кода",
    "previous": "Предыдущий шаг",
    "next": "Следующий шаг",
    "play": "Запустить обзор",
    "pause": "Приостановить обзор",
    "step": "Шаг {current} из {total}",
    "locals": "Локальные переменные",
    "callStack": "Стек вызовов",
    "coverage": "Покрытие строк {percent}"
  },
  "copyCommand": {
    "copy": "Копировать",
    "copied": "Скопировано"
  },
  "aiActions": {
    "title": "Использовать с ИИ",
    "copyAsMarkdown": "Копировать как Markdown",
    "copied": "Скопировано"
  },
  "supportMatrix": {
    "caption": "Таблица поддержки",
    "supported": "Поддерживается",
    "partial": "Частично",
    "notSupported": "Не поддерживается",
    "method": "Метод",
    "status": "Статус",
    "notes": "Примечания"
  },
  "statusBadge": {
    "implemented": "Реализовано",
    "supported": "Поддерживается",
    "partial": "Частично",
    "missing": "Отсутствует",
    "planned": "Запланировано",
    "intrinsic": "Встроено",
    "native": "Нативно",
    "compat": "Совместимо",
    "unsupported": "Не поддерживается",
    "never": "Не будет поддерживаться"
  },
  "common": {
    "close": "Закрыть",
    "noData": "Нет данных"
  },
  "breadcrumbs": {
    "navLabel": "Навигационная цепочка"
  },
  "pageFooterNav": {
    "navLabel": "Навигация по страницам",
    "previous": "Назад",
    "next": "Далее"
  },
  "commandPalette": {
    "label": "Палитра команд",
    "placeholder": "Поиск документации, команд, API…",
    "empty": "Ничего не найдено."
  },
  "statStrip": {
    "label": "Статистика"
  },
  "apiMethod": {
    "linkTo": "Ссылка на {name}",
    "thisMethod": "этот метод",
    "parameters": "Параметры",
    "returns": "Возвращает"
  },
  "callout": {
    "note": "Примечание",
    "tip": "Совет",
    "important": "Важно",
    "warning": "Предупреждение",
    "caution": "Осторожно"
  },
  "benchmarkComparison": {
    "baseline": "Исходное значение",
    "candidate": "Кандидат",
    "improved": "Улучшение на {percent}",
    "regressed": "Ухудшение на {percent}",
    "unchanged": "Без изменений",
    "unavailable": "Относительное изменение недоступно"
  },
  "testGrid": {
    "all": "Все",
    "passed": "Пройдены",
    "failed": "Провалены",
    "errored": "Ошибка",
    "skipped": "Пропущены",
    "unreported": "Нет данных",
    "reveal": "Показать выбранное",
    "more": "… ещё {count}",
    "moreProblems": "… ещё сбоев: {count}, ещё: {passed}",
    "moreGroups": "… ещё групп: {count}",
    "moreGroupsDetail": "Тестов: {tests}, требуют внимания: {problems}"
  },
  "coverageMeter": {
    "value": "Покрыто строк: {covered} из {total} ({percent})",
    "missing": "Нет данных о покрытии",
    "empty": "Нет исполняемых строк",
    "missed": "пропущено",
    "covered": "покрыто",
    "of": "из"
  },
  "coverageTreemap": {
    "missed": "не покрыто: {count}",
    "rank": "№ {rank} из {count}",
    "share": "{percent} непокрытых строк",
    "ifCovered": "{percent} при покрытии",
    "files": "Файлов: {count}",
    "least": "Наименьшее покрытие",
    "select": "выбрать",
    "open": "открыть",
    "ranked": "Файлы по числу непокрытых строк",
    "gate": "Порог {percent}",
    "target": "цель {percent}"
  },
  "stackTrace": {
    "copy": "Копировать трассировку",
    "cause": "Вызвано",
    "context": "При обработке",
    "suppressed": "Подавлено",
    "rootCause": "первопричина",
    "folded": "Кадры библиотек и среды: {count}",
    "fewer": "Меньше кадров",
    "frames": "Кадры: {count}",
    "shared": "Кадры, общие с предыдущим: {count}",
    "host": "Кадр хоста Elide",
    "member": "Ошибка группы {n}",
    "generated": "Скомпилировано: {location}"
  },
  "testReport": {
    "waiting": "Ожидание тестов",
    "progress": "{done} из {total}",
    "failed": "не пройдено: {count}",
    "errored": "с ошибкой: {count}",
    "skipped": "пропущено: {count}",
    "passed": "пройдено: {count}",
    "ofTotal": "из {total}",
    "allPassed": "Пройдены все: {count}",
    "stopped": "остановлено после {done} из {total}",
    "rateTitle": "Пройдено {passed} из {ran} выполненных, без пропущенных",
    "remaining": "осталось около {time}",
    "failures": "Сбои",
    "cases": "Наборы",
    "showMore": "Показать ещё: {count}",
    "overview": "Все тесты",
    "tests": "Тестов: {count}",
    "running": "выполняется",
    "replay": "Повтор",
    "replayTitle": "Повторить прогон в его собственном темпе",
    "play": "Воспроизвести",
    "pause": "Пауза",
    "previous": "Предыдущий сбой",
    "next": "Следующий сбой",
    "position": "Позиция",
    "speed": "Скорость",
    "close": "Закрыть повтор",
    "elapsed": "Прошло",
    "progressLabel": "Выполнено тестов",
    "firstFailure": "Первый сбой: {name}",
    "expected": "Ожидалось",
    "actual": "Получено",
    "outcomePassed": "пройден",
    "outcomeFailed": "проверка не пройдена",
    "outcomeErrored": "ошибка",
    "outcomeSkipped": "пропущен",
    "outcomeUnreported": "нет данных",
    "outcomePending": "ещё не выполнен",
    "outcomeRunning": "выполняется",
    "latest": "Последний сбой",
    "casesLabel": "Тесты по наборам",
    "casesFailing": "Сбои в {failing} из {cases} наборов",
    "caseSegment": "{group}: {state}, тестов: {tests}",
    "caseRun": "Наборов: {cases}; {state}, тестов: {tests}"
  },
  "analysisFindings": {
    "places": "мест: {count}",
    "more": "ещё: {count}",
    "language": "Язык"
  },
  "sourceInspector": {
    "unavailable": "Исходный код недоступен"
  },
  "barChart": {
    "over": "выше",
    "under": "ниже"
  },
  "apiSymbol": {
    "declaredIn": "Объявлено в",
    "annotations": "Аннотации",
    "contracts": "Контракты",
    "seeAlso": "См. также"
  },
  "catalogSwitcher": {
    "versions": "Версия",
    "modules": "Модуль"
  },
  "themeSwitch": {
    "label": "Тема: {current}. Переключить на {next}",
    "system": "системная",
    "light": "светлая",
    "dark": "тёмная"
  },
  "preferences": {
    "open": "Настройки",
    "title": "Настройки",
    "theme": "Тема",
    "colorVision": "Цветовое зрение",
    "preview": "Цвета статуса",
    "reset": "Сбросить настройки",
    "default": "Обычное",
    "defaultDescription": "Стандартные цвета статуса.",
    "protanopia": "Слабое восприятие красного (протанопия)",
    "protanopiaDescription": "Пройденное становится синим и отличается от сбоев.",
    "deuteranopia": "Слабое восприятие зелёного (дейтеранопия)",
    "deuteranopiaDescription": "Пройденное становится синим и отличается от сбоев.",
    "tritanopia": "Слабое восприятие синего (тританопия)",
    "tritanopiaDescription": "Янтарный и уровни покрытия сильнее различаются по яркости.",
    "achromatopsia": "Без цвета (ахроматопсия)",
    "achromatopsiaDescription": "Статус передаётся только яркостью и значками.",
    "appearance": "Оформление",
    "mode": "Режим",
    "coverageLow": "Низкое покрытие",
    "coveragePartial": "Частичное",
    "coverageMet": "Достигнуто",
    "themeSystem": "Системная",
    "themeLight": "Светлая",
    "themeDark": "Тёмная",
    "done": "Готово",
    "runFailed": "Запуск не удался",
    "runSucceeded": "Запуск успешен",
    "runCanceled": "Запуск отменён"
  },
  "hoverCard": {
    "passed": "Пройден",
    "failed": "Не пройден",
    "errored": "Ошибка",
    "skipped": "Пропущен",
    "pending": "Ожидает",
    "running": "Выполняется",
    "unreported": "Нет данных",
    "duration": "Длительность",
    "slow": "медленный",
    "attempt": "Попытка",
    "attemptOf": "{attempt} из {attempts}",
    "retries": "Повторы",
    "runner": "Исполнитель",
    "expected": "Ожидалось",
    "actual": "Получено",
    "open": "Нажмите, чтобы открыть",
    "tests": "Тесты",
    "slowest": "Самые медленные",
    "hidden": "ещё {count}",
    "hiddenProblems": "требуют внимания: {problems}",
    "opensGroup": "Нажмите, чтобы показать всё из {target}",
    "opensList": "Нажмите, чтобы показать все",
    "lines": "Строки",
    "branches": "Ветви",
    "functions": "Функции",
    "ratio": "{covered} / {total}",
    "belowTarget": "на {points} п. п. ниже цели {target}",
    "aboveTarget": "на {points} п. п. выше цели {target}",
    "atTarget": "На уровне цели {target}",
    "missed": "Непокрытые строки",
    "missedShare": "{share} всех непокрытых",
    "uncovered": "Не покрыто",
    "moreRanges": "+ещё {count}",
    "files": "Файлы",
    "worst": "Худший файл",
    "unmeasured": "Нет исполняемых строк",
    "error": "Ошибка",
    "warning": "Предупреждение",
    "note": "Примечание",
    "rule": "Правило",
    "location": "Расположение",
    "path": "Путь",
    "state": "Состояние",
    "new": "Новая",
    "existing": "Существующая",
    "resolved": "Исправлена",
    "occurrences": "Вхождения",
    "succeeded": "Успешно",
    "taskFailed": "Сбой",
    "taskRunning": "Выполняется",
    "queued": "В очереди",
    "taskSkipped": "Пропущена",
    "canceled": "Отменена",
    "waited": "Ожидание",
    "after": "После",
    "cache": "Кэш",
    "cacheHit": "попадание",
    "cacheMiss": "промах",
    "output": "Вывод"
  },
  "testOutput": {
    "output": "Вывод",
    "streams": "Потоки",
    "all": "Все",
    "stdout": "stdout",
    "stderr": "stderr",
    "log": "журнал",
    "search": "Поиск в выводе",
    "matches": "Совпадений: {count}",
    "wrap": "Переносить",
    "copyAll": "Копировать всё",
    "openLog": "Открыть полный журнал",
    "omitted": "Пропущено строк: {count}",
    "empty": "Нет вывода",
    "openFull": "Открыть весь вывод"
  },
  "testDetail": {
    "back": "← К случаям",
    "case": "Случай",
    "duration": "Длительность",
    "runner": "Раннер",
    "attempts": "Попытки",
    "attempt": "Попытка {n}",
    "result": "Результат",
    "output": "Вывод"
  },
  "loaders": {
    "loading": "Загрузка",
    "progress": "Ход выполнения"
  }
};
export default messages;
