export { Button, type ButtonProps } from "./components/button";
export { buttonVariants } from "./components/button-variants";
export { Badge, type BadgeProps } from "./components/badge";
export { badgeVariants } from "./components/badge-variants";
export { Callout, type CalloutProps } from "./components/callout";
export { CodeBlock, type CodeBlockProps, type CodeAnnotation, type CodeFile } from "./components/code-block";
export { CodeGroup, type CodeGroupProps } from "./components/code-group";
export { CodeScene, type CodeSceneProps } from "./components/code-scene";
export { sceneStateAt, sceneTimeline, coveragePercent, type CodeScene as CodeSceneScript, type SceneAction, type SceneStep, type SceneFile, type SceneState, type SceneFrame } from "./lib/scene";
export {
  Terminal,
  type TerminalProps, type TerminalPrompt, type TerminalLine, type TranscriptMode,
  type TerminalRecordingOptions, type TerminalRecordingSource,
} from "./components/terminal";
export { CodeSample, type CodeSampleProps } from "./components/code-sample";
export {
  CodeSurface, CodeSurfaceTitleBar, CodeSurfaceBadge,
  type CodeSurfaceProps, type CodeSurfaceTitleBarProps,
} from "./components/code-surface";
export { codeChromeScript, type CodeChrome } from "./components/code-surface-styles";
export { CodeLines, type CodeLinesProps, type CodeFold, type CodeAnnotationBadge } from "./components/code-lines";
export { tokenStyleToCss } from "./lib/token-style";
export { syncLines, shellLines, plainLines, isShellLang } from "./components/highlight";
export { registerLanguage, type GrammarLoader } from "./components/highlight-registry";
// Shiki lives in its own entry, `@elide-dev/components/components/shiki`, so root imports never load it.
export type { HighlightedCode, HighlightOptions, TwoslashOptions } from "./components/shiki";
export { parseNotations, parseLineRanges, type ParsedNotations } from "./lib/notations";
export { tokenizeShell, DEFAULT_SUBCOMMANDS, type ShellTokenKind, type ShellTokenizeOptions } from "./lib/shell-tokens";
export { usePlayback, prefersReducedMotion, type UsePlaybackOptions } from "./components/use-playback";
export {
  createFrameChannel, createFrameClock, getFrameClock, observeVisibility, type FrameClock, type FrameSource, type FramePhase,
  createTaskChannel, createWorkerChannel,
  createPlayback, cueIndexAt, type Playback, type PlaybackClock, type PlaybackState, type PlaybackOptions,
} from "./lib/timing";
export {
  createTerminal, renderAnsi, stripAnsi, ansiColor, richColor,
  type VirtualTerminal, type TerminalScreen, type TerminalCursor, type TerminalOptions,
} from "./lib/vt";
export {
  parseAsciicast, normalizeCast, synthesizeCast, frameAt, CastRenderer, AsciicastError,
  type Cast, type CastEvent, type CastMarker, type CastTheme, type SynthesizeOptions,
} from "./lib/asciicast";
export { parseTranscript, commandText, transcriptText } from "./lib/terminal-transcript";
export type * from "./lib/code-model";
export { lineText, decorationCovers, linkify } from "./lib/code-model";
export {
  CommandPalette,
  type CommandPaletteProps,
  type CommandGroup,
  type CommandItem,
} from "./components/command-palette";
export { CopyButton, type CopyButtonProps, type CopyAction } from "./components/copy-button";
export { cn } from "./lib/utils";
export * from "./i18n/index";
export { ThemeProvider, type ThemeProviderProps } from "./components/theme-provider";
export { ThemeSwitch, type ThemeSwitchProps } from "./components/theme-switch";
export { useTheme, useThemePreference, type Theme, type ThemePreference } from "./components/theme-context";
export { Breadcrumbs, type BreadcrumbSegment, type BreadcrumbsProps } from "./components/breadcrumbs";
export { PageFooterNav, type PageFooterNavLink, type PageFooterNavProps } from "./components/page-footer-nav";

// --- Base UI primitives (shadcn `base-nova` registry, re-themed from tokens) ---
export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "./components/tooltip";
export {
  Popover, PopoverTrigger, PopoverContent, PopoverHeader, PopoverTitle, PopoverDescription,
} from "./components/popover";
export {
  DropdownMenu, DropdownMenuPortal, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuGroup, DropdownMenuLabel, DropdownMenuItem, DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuShortcut,
  DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent,
} from "./components/dropdown-menu";
export {
  Dialog, DialogTrigger, DialogPortal, DialogOverlay, DialogContent,
  DialogHeader, DialogFooter, DialogTitle, DialogDescription, DialogClose,
} from "./components/dialog";
export {
  Sheet, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetFooter, SheetTitle, SheetDescription,
} from "./components/sheet";
export { Separator } from "./components/separator";
export { ScrollArea, ScrollBar } from "./components/scroll-area";
export { Switch } from "./components/switch";
export { Tabs, TabsList, TabsTrigger, TabsContent } from "./components/tabs";
export { tabsListVariants } from "./components/tabs-variants";
export {
  NavigationMenu, NavigationMenuList, NavigationMenuItem, NavigationMenuTrigger,
  NavigationMenuContent, NavigationMenuLink, NavigationMenuIndicator,
  NavigationMenuPositioner,
} from "./components/navigation-menu";
export { navigationMenuTriggerStyle } from "./components/navigation-menu-variants";
export { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "./components/accordion";
export {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel,
  SelectScrollDownButton, SelectScrollUpButton, SelectSeparator, SelectTrigger, SelectValue,
} from "./components/select";

// --- Tier-2 docs composites (cycle 2, ported from the Elide Docs mockup) ---
export { navigationClasses, type NavigationStyle, type NavigationClass } from "./lib/navigation-styles";
export { AppNav, type AppNavProps, type NavLink } from "./components/app-nav";
export {
  SectionTabs, type SectionTabsProps, type SectionTabItem, type SectionTabsVersion,
} from "./components/section-tabs";
export {
  Sidebar, SectionSwitcher, SidebarGroup, SidebarItem,
  type SidebarProps, type SectionSwitcherProps, type SidebarGroupProps,
  type SidebarItemProps, type SidebarSection,
} from "./components/sidebar";
export {
  TableOfContents, type TableOfContentsProps, type TocItem,
} from "./components/table-of-contents";
export {
  MobileNav, type MobileNavProps, type MobileNavItem, type MobileNavGroup, type MobileNavSection,
} from "./components/mobile-nav";
export { CardGrid, FeatureCard, type CardGridProps, type FeatureCardProps } from "./components/card-grid";
export { StatStrip, type Stat, type StatStripProps } from "./components/stat-strip";
export { AiActions, type AiActionsProps, type AiActionItem } from "./components/ai-actions";
export { ClaudeIcon, MarkdownIcon, OpenAIIcon, type AssistantIconProps } from "./components/ai-icons";
export { CopyCommand, type CopyCommandProps } from "./components/copy-command";
export { StatusBadge, type ApiStatus, type StatusBadgeProps } from "./components/status-badge";
export { ApiMethod, ParamRow, type ApiMethodProps, type ParamRowProps } from "./components/api-method";
export {
  SupportMatrix, type SupportMatrixProps, type SupportMatrixColumn,
  type SupportRow, type SupportStatus,
} from "./components/support-matrix";

// As components are ported from the mockups they are exported here. Base-UI-backed
// primitives (Dialog, Popover, DropdownMenu, Combobox/Command, Tooltip, Tabs,
// Select, Sheet, NavigationMenu, ScrollArea, Accordion) are added via the shadcn
// registry — `bunx shadcn@latest add <name>` — then re-themed from tokens.

export { DeferredContent, type DeferredContentProps } from "./components/deferred-content";
export { ReadingProgress, type ReadingProgressProps } from "./components/reading-progress";
export {
  FadeIn, type FadeInProps,
  Loadable, type LoadableProps,
  LoadingBar, type LoadingBarProps, type LoadingBarState,
  ProgressBar, type ProgressBarProps,
  Skeleton, type SkeletonProps,
  SkeletonText, type SkeletonTextProps,
  Spinner, type SpinnerProps,
} from "./components/loaders";
export { AnchoredPopover, type AnchoredPopoverProps } from "./components/anchored-popover";
export { IslandContext } from "./components/island-context";
export { NativeSelect, type NativeSelectProps } from "./components/native-select";

// --- Software engineering reports ---
export { Sparkline, type SparklineProps } from "./components/sparkline";
export { BenchmarkComparison, type BenchmarkComparisonProps, type BenchmarkRow } from "./components/benchmark-comparison";
export { TrendDetail, type TrendDetailProps, type TrendSample } from "./components/trend-detail";
export { BenchmarkRegression, type BenchmarkRegressionProps, type BenchmarkRun } from "./components/benchmark-regression";
export { AnalysisFindings, type AnalysisFindingsProps, type AnalysisFinding } from "./components/analysis-findings";
export { FailureInspector, type FailureInspectorProps, type TestObservation, type TestAttempt } from "./components/failure-inspector";
export { ReleaseComparison, type ReleaseComparisonProps, type SuiteRelease, type SuiteResult } from "./components/release-comparison";
export { TestGrid, type TestGridProps, type TestOutcome, type TestResult } from "./components/test-grid";
export { CoverageSummary, type CoverageMetric, type CoverageSummaryProps } from "./components/coverage-summary";
export { CoverageMeter, type CoverageMeterProps } from "./components/coverage-meter";
export { coverageTier, type CoverageThresholds } from "./lib/coverage-tier";
export { quantityParts, type NumberPart } from "./lib/quantity-parts";
export { SourceInspector, type SourceInspectorProps, type SourceInspection, type SourceMark } from "./components/source-inspector";
export { CoverageTreemap, type CoverageTreemapProps, type CoverageFile } from "./components/coverage-treemap";
export { StackTrace, type StackTraceProps, type ElideExceptionSummary } from "./components/stack-trace";
export { SourcePath, type SourcePathProps } from "./components/source-path";
// SourceNamesProvider is imported from its module: a host wraps its own tree in it.
export { useSourceName, type SourceNames } from "./lib/source-names";
export { HintLayer } from "./components/hint-layer";
export { LanguageMark, type LanguageMarkProps } from "./components/language-mark";
export * from "./components/hover-card-layer";
// The cards draw only inside the layer; hosts give it models.
export { hoverCardLabels } from "./lib/hover-card-labels";
export {
  type CoverageCount, type CoverageFileCardModel, type CoverageFolderCardModel, type FindingCardModel,
  type GenericCardModel, type HoverCardKind, type HoverCardLabels, type HoverCardModel, type OutcomeCounts, type TaskCardModel, type TaskState,
  type TestCardModel, type TestGroupCardModel, type TestMoreCardModel,
} from "./components/hover-cards";
export { NativeDialog, type NativeDialogProps } from "./components/native-dialog";
export { RunVerdict, type RunVerdictProps, type RunVerdictState } from "./components/run-verdict";
export { RadioGroup, type RadioGroupProps, type RadioOption } from "./components/radio-group";
export { PreferencesDialog, PreferenceSection, type PreferencesDialogProps } from "./components/preferences-dialog";
export { colorVisions, type ColorVision } from "./lib/color-vision";
export { ByteSize, Duration } from "./components/measure";
export { byteFormat, durationFormat, useDurationFormat, type DurationFormat } from "./lib/duration";
export { TestReport, type TestReportProps, type TestCase, type TestFailure, type TestRunState } from "./components/test-report";
export { TestOutput, type TestOutputProps, type TestOutputChunk, type TestOutputStream } from "./components/test-output";
export { TestDetail, type TestDetailProps, type TestDetailSection } from "./components/test-detail";
export { ChangeIndicator, type ChangeDirection, type ChangeIndicatorProps, type ChangeTone } from "./components/change-indicator";
export { SummaryNumber, type SummaryNumberProps } from "./components/summary-number";
export { NumberCard, type NumberCardProps } from "./components/number-card";
export { MetricReadout, type MetricReadoutProps, type MetricState } from "./components/metric-readout";
export { InstallInstructions, type InstallInstructionsProps, type InstallRecipe, type InstallStep } from "./components/install-instructions";
export { BenchmarkRace, type BenchmarkRaceProps } from "./components/benchmark-race";
export { PackageCoordinate, type PackageCoordinateProps } from "./components/package-coordinate";
export { TestHistoryMatrix, type TestHistoryMatrixProps, type HistoryCase } from "./components/test-history-matrix";
export { TraceWaterfall, type TraceWaterfallProps, type TraceSpan } from "./components/trace-waterfall";
export { BinaryFootprintTreemap, type BinaryFootprintTreemapProps, type FootprintEntry } from "./components/binary-footprint-treemap";

// --- Data visualization ---
export { chartColor, formatChartValue, type ChartTone, type ChartSeries, type ChartCategory, type ChartData, type ChartProps } from "./lib/chart";
export { LineChart, type LineChartProps } from "./components/line-chart";
export { AreaChart, type AreaChartProps } from "./components/area-chart";
export { BarChart, type BarChartProps } from "./components/bar-chart";
export { PieChart, type PieChartProps, type PieSlice } from "./components/pie-chart";
export { UsageReport, type UsageReportProps, type UsagePeriod } from "./components/usage-report";

// --- API and source navigation ---
export { ApiSymbolDetails, type ApiSymbol, type ApiSymbolDetailsProps } from "./components/api-symbol-details";
export type { ExplorerLabels } from "./lib/explorer";
export { SymbolOutline, type SymbolOutlineProps } from "./components/symbol-outline";
export { ApiChangeViewer, type ApiChangeViewerProps } from "./components/api-change-viewer";
export { BuildArtifactBrowser, type ArtifactBuild, type BuildArtifactBrowserProps } from "./components/build-artifact-browser";
export { FileSourceViewer, type RepositoryFile, type DirectoryPage, type FileSourceViewerProps } from "./components/file-source-viewer";

export { DependencyPathViewer, type DependencyNode, type DependencyEdge, type DependencyPathViewerProps } from "./components/dependency-path-viewer";
export { SchemaFieldInspector, type InspectedField, type InspectedSchema, type SchemaFieldInspectorProps } from "./components/schema-field-inspector";
export { PatchViewer, type PatchFile, type PatchViewerProps } from "./components/patch-viewer";
export { EvidenceHandoff, type HandoffRequest, type EvidenceHandoffProps } from "./components/evidence-handoff";
export type { ReviewRange, ReviewObservation, ReviewProposal } from "./lib/review";
export { ProfileFlameGraph, type ProfileFrame, type ProfileSample, type ProfileFlameGraphProps } from "./components/profile-flame-graph";

export type { RunAttempt, RunInterval, RunLabels, RunPhase, RunStatus, RunStep } from "./lib/run";
export { RunTimeline, type RunTimelineProps } from "./components/run-timeline";
export { SessionReplay, type SessionRecord, type SessionReplayProps } from "./components/session-replay";
export { WorkflowDiagram, type WorkflowEdge, type WorkflowNode, type WorkflowEvent, type WorkflowDiagramProps } from "./components/workflow-diagram";
// LanguageMark, ApiMemberView and ApiMemberBody are parts of ApiMethod and ApiSymbolDetails, not components of their own.
export {
  AnnotationBadge, NullnessBadge, ApiKindGlyph, ApiSignature, ApiMember, JvmModuleDescriptor, JvmArtifactDetails,
  NativeImageMetadata, BuildReportPreview, BuildAttachments, DocsCatalogSwitcher, DocsCatalogSearch,
  type AnnotationBadgeProps, type NullnessBadgeProps, type SignatureToken, type ApiSignatureProps, type ApiMemberProps,
  type ApiLanguage, type JvmModuleDescriptorProps, type JvmArtifactDetailsProps, type NativeImageMetadataProps,
  type BuildReportPreviewProps, type BuildAttachmentsProps, type CatalogLink, type DocsCatalogSwitcherProps,
  type DocsCatalogSearchProps,
} from "./components/doclet";
export { componentClasses, type StyleModule, type ComponentStyle, type ComponentClass } from "./styles";
export { DataTable, type DataTableColumn, type DataTableRow, type DataTableDisclosure, type DataTableProps, type DataTableSort, type SortDirection, type SortValue } from "./components/data-table";
export { Pagination, type PaginationProps } from "./components/pagination";
export { FilterBar, type FilterBarProps, type FilterBarOptions } from "./components/filter-bar";
