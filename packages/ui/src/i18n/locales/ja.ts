// Generated from ja.json. Run bun run i18n:generate; do not edit.
import type { Messages } from "../messages";
const messages: Messages = {
  "appNav": {
    "navLabel": "メインナビゲーション",
    "docsBadge": "ドキュメント",
    "searchPlaceholder": "検索または質問",
    "searchLabel": "検索",
    "toggleTheme": "テーマを切り替え",
    "language": "言語",
    "changelog": "変更履歴",
    "install": "インストール"
  },
  "mobileNav": {
    "openNavigation": "ナビゲーションを開く",
    "navLabel": "モバイルナビゲーション",
    "dialogLabel": "ナビゲーションメニュー",
    "searchPlaceholder": "検索または質問",
    "searchLabel": "検索",
    "changelog": "変更履歴",
    "sectionNavigation": "{section}のナビゲーション"
  },
  "sectionTabs": {
    "navLabel": "セクション"
  },
  "sidebar": {
    "navLabel": "サイドバー",
    "comingSoon": "近日公開"
  },
  "tableOfContents": {
    "title": "このページの内容",
    "navLabel": "目次"
  },
  "codeBlock": {
    "copy": "コピー",
    "copied": "コピーしました",
    "terminal": "ターミナル",
    "text": "テキスト",
    "lines": "行数: {count}",
    "wrap": "行を折り返す",
    "added": "追加",
    "removed": "削除",
    "breakpoint": "ブレークポイント",
    "currentLine": "現在の行",
    "warning": "警告",
    "error": "エラー",
    "showMore": "さらに {count} 行を表示",
    "showLess": "表示を減らす",
    "line": "{n} 行目",
    "note": "注記 {n}",
    "folded": "{count} 行を非表示",
    "files": "ファイル",
    "covered": "カバー済み",
    "notCovered": "未カバー",
    "partiallyCovered": "一部カバー",
    "samples": "サンプルの {percent}"
  },
  "terminal": {
    "copyCommands": "コマンドをコピー",
    "recording": "ターミナルの録画",
    "play": "再生",
    "pause": "一時停止",
    "restart": "最初から再生",
    "speed": "再生速度: {speed}",
    "seek": "再生位置",
    "position": "{elapsed} / {total}",
    "loading": "録画を読み込み中…",
    "unavailable": "録画を利用できません",
    "copyCommand": "コマンドをコピー",
    "exitCode": "終了コード {code}",
    "jumpTo": "{label} へ移動"
  },
  "codeSample": {
    "code": "コード",
    "output": "出力",
    "panel": "パネル {n}"
  },
  "codeScene": {
    "label": "コードウォークスルー",
    "previous": "前のステップ",
    "next": "次のステップ",
    "play": "ウォークスルーを再生",
    "pause": "ウォークスルーを一時停止",
    "step": "ステップ {current} / {total}",
    "locals": "ローカル変数",
    "callStack": "コールスタック",
    "coverage": "行カバレッジ {percent}"
  },
  "copyCommand": {
    "copy": "コピー",
    "copied": "コピーしました"
  },
  "aiActions": {
    "title": "AI と使う",
    "copyAsMarkdown": "Markdown としてコピー",
    "copied": "コピーしました"
  },
  "supportMatrix": {
    "caption": "サポート状況表",
    "supported": "対応",
    "partial": "一部対応",
    "notSupported": "非対応",
    "method": "メソッド",
    "status": "状態",
    "notes": "備考"
  },
  "statusBadge": {
    "implemented": "実装済み",
    "supported": "対応",
    "partial": "一部対応",
    "missing": "未実装",
    "planned": "予定",
    "intrinsic": "組み込み",
    "native": "ネイティブ",
    "compat": "互換",
    "unsupported": "非対応",
    "never": "対応予定なし"
  },
  "common": {
    "close": "閉じる",
    "noData": "データなし"
  },
  "breadcrumbs": {
    "navLabel": "パンくずリスト"
  },
  "pageFooterNav": {
    "navLabel": "ページナビゲーション",
    "previous": "前へ",
    "next": "次へ"
  },
  "commandPalette": {
    "label": "コマンドパレット",
    "placeholder": "ドキュメント、コマンド、API を検索…",
    "empty": "結果が見つかりませんでした。"
  },
  "statStrip": {
    "label": "統計"
  },
  "apiMethod": {
    "linkTo": "{name}へのリンク",
    "thisMethod": "このメソッド",
    "parameters": "パラメーター",
    "returns": "戻り値"
  },
  "callout": {
    "note": "注記",
    "tip": "ヒント",
    "important": "重要",
    "warning": "警告",
    "caution": "注意"
  },
  "benchmarkComparison": {
    "baseline": "基準",
    "candidate": "候補",
    "improved": "{percent} 改善",
    "regressed": "{percent} 悪化",
    "unchanged": "変化なし",
    "unavailable": "相対変化を算出できません"
  },
  "testGrid": {
    "all": "すべて",
    "passed": "成功",
    "failed": "失敗",
    "errored": "エラー",
    "skipped": "スキップ",
    "unreported": "未報告",
    "reveal": "選択項目を表示",
    "more": "… 他 {count} 件",
    "moreProblems": "… 他 {count} 件の失敗、他 {passed} 件",
    "moreGroups": "… 他 {count} グループ",
    "moreGroupsDetail": "{tests} 件のテスト、要確認 {problems} 件"
  },
  "coverageMeter": {
    "value": "{total} 行中 {covered} 行をカバー（{percent}）",
    "missing": "カバレッジ情報なし",
    "empty": "実行可能な行なし",
    "missed": "未カバー",
    "covered": "カバー",
    "of": "中"
  },
  "coverageTreemap": {
    "missed": "未カバー {count}",
    "rank": "{count} 中 {rank} 位",
    "share": "未カバー行の {percent}",
    "ifCovered": "カバーすると {percent}",
    "files": "ファイル: {count}",
    "least": "最もカバー率が低い",
    "select": "選択",
    "open": "開く",
    "ranked": "未カバー行の多い順",
    "gate": "しきい値 {percent}",
    "target": "目標 {percent}"
  },
  "stackTrace": {
    "copy": "トレースをコピー",
    "cause": "原因",
    "context": "処理中の例外",
    "suppressed": "抑制された例外",
    "rootCause": "根本原因",
    "folded": "ライブラリとランタイムのフレーム {count} 件",
    "fewer": "フレームを減らす",
    "frames": "フレーム {count} 件",
    "shared": "上と共通のフレーム {count} 件",
    "host": "Elide ホストのフレーム",
    "member": "グループ内のエラー {n}",
    "generated": "コンパイル後の位置: {location}"
  },
  "testReport": {
    "waiting": "テストを待機中",
    "progress": "{done} / {total}",
    "failed": "失敗 {count} 件",
    "errored": "エラー {count} 件",
    "skipped": "スキップ {count} 件",
    "passed": "成功 {count} 件",
    "ofTotal": "/ {total}",
    "allPassed": "{count} 件すべて成功",
    "stopped": "{done} / {total} で停止",
    "rateTitle": "実行 {ran} 件中 {passed} 件成功（スキップを除く）",
    "remaining": "残り約 {time}",
    "failures": "失敗",
    "cases": "ケース",
    "showMore": "さらに {count} 件を表示",
    "overview": "すべてのテスト",
    "tests": "テスト {count} 件",
    "running": "実行中",
    "replay": "リプレイ",
    "replayTitle": "実行を実際のペースで再生",
    "play": "再生",
    "pause": "一時停止",
    "previous": "前の失敗",
    "next": "次の失敗",
    "position": "位置",
    "speed": "速度",
    "close": "リプレイを閉じる",
    "elapsed": "経過時間",
    "progressLabel": "実行済みテスト",
    "firstFailure": "最初の失敗: {name}",
    "expected": "期待値",
    "actual": "実際の値",
    "outcomePassed": "成功",
    "outcomeFailed": "アサーション失敗",
    "outcomeErrored": "エラー",
    "outcomeSkipped": "スキップ",
    "outcomeUnreported": "未報告",
    "outcomePending": "未実行",
    "outcomeRunning": "実行中",
    "latest": "最新の失敗",
    "casesLabel": "ケース別のテスト",
    "casesFailing": "{cases} ケース中 {failing} ケースに失敗あり",
    "caseSegment": "{group}: {state}、{tests} 件のテスト",
    "caseRun": "{cases} ケース: {state}、{tests} 件のテスト"
  },
  "analysisFindings": {
    "places": "{count} か所",
    "more": "他 {count} 件",
    "language": "言語"
  },
  "sourceInspector": {
    "unavailable": "ソースを表示できません"
  },
  "barChart": {
    "over": "超過",
    "under": "未満"
  },
  "apiSymbol": {
    "declaredIn": "宣言元",
    "annotations": "アノテーション",
    "contracts": "契約",
    "seeAlso": "関連項目"
  },
  "catalogSwitcher": {
    "versions": "バージョン",
    "modules": "モジュール"
  },
  "themeSwitch": {
    "label": "テーマ: {current}。{next}に切り替え",
    "system": "システム",
    "light": "ライト",
    "dark": "ダーク"
  },
  "preferences": {
    "open": "設定",
    "title": "設定",
    "theme": "テーマ",
    "colorVision": "色覚",
    "preview": "ステータス色",
    "reset": "既定に戻す",
    "default": "既定",
    "defaultDescription": "標準のステータス色。",
    "protanopia": "赤が弱い (1 型色覚)",
    "protanopiaDescription": "成功が青になり、失敗と区別しやすくなります。",
    "deuteranopia": "緑が弱い (2 型色覚)",
    "deuteranopiaDescription": "成功が青になり、失敗と区別しやすくなります。",
    "tritanopia": "青が弱い (3 型色覚)",
    "tritanopiaDescription": "琥珀色とカバレッジ段階の明るさの差が大きくなります。",
    "achromatopsia": "色なし (1 色覚)",
    "achromatopsiaDescription": "ステータスを明るさと記号だけで表します。",
    "appearance": "外観",
    "mode": "モード",
    "coverageLow": "カバレッジ低",
    "coveragePartial": "一部",
    "coverageMet": "達成",
    "themeSystem": "システム",
    "themeLight": "ライト",
    "themeDark": "ダーク",
    "done": "完了",
    "runFailed": "実行失敗",
    "runSucceeded": "実行成功",
    "runCanceled": "実行キャンセル"
  },
  "hoverCard": {
    "passed": "成功",
    "failed": "失敗",
    "errored": "エラー",
    "skipped": "スキップ",
    "pending": "保留中",
    "running": "実行中",
    "unreported": "未報告",
    "duration": "所要時間",
    "slow": "低速",
    "attempt": "試行",
    "attemptOf": "{attempts} 回中 {attempt} 回目",
    "retries": "リトライ",
    "runner": "ランナー",
    "expected": "期待値",
    "actual": "実際の値",
    "open": "クリックして開く",
    "tests": "テスト",
    "slowest": "最も遅いテスト",
    "hidden": "他 {count} 件",
    "hiddenProblems": "要確認 {problems} 件",
    "opensGroup": "クリックして {target} の一覧を表示",
    "opensList": "クリックしてすべて表示",
    "lines": "行",
    "branches": "分岐",
    "functions": "関数",
    "ratio": "{covered} / {total}",
    "belowTarget": "目標 {target} を {points} pt 下回る",
    "aboveTarget": "目標 {target} を {points} pt 上回る",
    "atTarget": "目標 {target} に到達",
    "missed": "未カバー行",
    "missedShare": "未カバー全体の {share}",
    "uncovered": "未カバー",
    "moreRanges": "+他 {count} 件",
    "files": "ファイル",
    "worst": "最も低いファイル",
    "unmeasured": "実行可能な行なし",
    "error": "エラー",
    "warning": "警告",
    "note": "注記",
    "rule": "ルール",
    "location": "場所",
    "path": "パス",
    "state": "状態",
    "new": "新規",
    "existing": "既存",
    "resolved": "解決済み",
    "occurrences": "発生回数",
    "succeeded": "成功",
    "taskFailed": "失敗",
    "taskRunning": "実行中",
    "queued": "待機中",
    "taskSkipped": "スキップ",
    "canceled": "キャンセル",
    "waited": "待機時間",
    "after": "依存先",
    "cache": "キャッシュ",
    "cacheHit": "ヒット",
    "cacheMiss": "ミス",
    "output": "出力"
  },
  "testOutput": {
    "output": "出力",
    "streams": "ストリーム",
    "all": "すべて",
    "stdout": "stdout",
    "stderr": "stderr",
    "log": "ログ",
    "search": "出力を検索",
    "matches": "{count} 件一致",
    "wrap": "折り返し",
    "copyAll": "すべてコピー",
    "openLog": "完全なログを開く",
    "omitted": "{count} 行を省略",
    "empty": "出力なし",
    "openFull": "出力全体を開く"
  },
  "testDetail": {
    "back": "← ケースに戻る",
    "case": "ケース",
    "duration": "所要時間",
    "runner": "ランナー",
    "attempts": "試行",
    "attempt": "試行 {n}",
    "result": "結果",
    "output": "出力"
  },
  "loaders": {
    "loading": "読み込み中",
    "progress": "進行状況"
  }
};
export default messages;
