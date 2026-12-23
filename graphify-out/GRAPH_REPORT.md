# Graph Report - galerabet-main  (2026-12-23)

## Corpus Check
- 363 files · ~303,890 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 2, .cmd 1, .example 1)

## Summary
- 2526 nodes · 6148 edges · 183 communities (116 shown, 67 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 91 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1b1b93d7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- live-browser.js
- initGlobalBar
- modern-screenshot.umd.js
- el
- DashboardView.tsx
- TaskModal.tsx
- initPageChat
- TaskCommentsSection.tsx
- isTaskCompleted
- MaterialsView.tsx
- googleDrive.ts
- Galera.bet — Design System
- check_db.cjs
- renderDesignVisual
- handleManualEditActivity
- reportMetrics.ts
- RegistrationsView.tsx
- applyEditing
- setLiveState
- ref_fs
- mountSvelteComponentVariant
- SKILL.md
- live.md
- clientStatus.ts
- Responsive Design
- App.tsx
- query_tasks2.js
- onboard.md
- createLiveBrowserDomHelpers
- ref_path
- Operate mode depth (and Read notes)
- The Toolkit
- TasksContext.tsx
- AccessesView.tsx
- createLiveBrowserSessionState
- BulkTasksModal.tsx
- package.json
- ref_https
- compilerOptions
- ShellModel
- animate.md
- Handle `generate`
- Generate Report
- TaskKanbanCard.tsx
- New visual work
- optimize.md
- Impeccable Asset Producer
- Scan mode (approach C: auto-extract, then confirm descriptive language)
- .webView
- critique.md
- Simplify the Design
- Hardening Dimensions
- AppContext.tsx
- connectSSE
- clarify.md
- Nielsen's 10 Heuristics
- document.md
- polish.md
- quieter.md
- Product
- ShellView
- Generate Combined Critique Report
- Init flow
- ShellAppDelegate
- Common Cognitive Load Violations
- iOS platform
- Shape
- DashboardWebView
- Shell.swift
- Android platform
- roles.ts
- Persona-Based Design Testing
- SKILL.md
- WindowDragArea
- useTaskModalForm.ts
- current_accesses.tsx
- Generate Report
- Cognitive Load Assessment
- Impeccable Finish Reviewer
- Impeccable Manual Edit Applier
- live-browser-ignores.js
- TaskDriveAttachmentsTab.tsx
- @supabase/supabase-js
- Diagnostic Scan
- Visualize: Direction Comps & Asset Production
- RioSãoPaulo — Gestão de Demandas
- test_fetch.cjs
- update-funnel.mjs
- Adaptation Strategies
- useApp
- Region map
- Design System — RioSãoPaulo
- useTaskDriveFiles.ts
- SuggestionsView.tsx
- ReportsView.tsx
- Extract Flow
- Heuristics Scoring Guide
- scheduleAcceptCleanup
- dependencies
- colorize.md
- scripts
- query_triggers.js
- fix-clientes.mjs
- fix-dashboard-balance.mjs
- rewrite-modal.mjs
- rewrite-timeline.mjs
- /impeccable hooks
- strip-tabs.mjs
- AuthContext.tsx
- patch2.cjs
- patch3.cjs
- fix-attachments.mjs
- fix-desc.mjs
- fix-icons.mjs
- fix-timeline-full.mjs
- fix-toolbar.js
- fix-zindex.mjs
- patch.cjs
- patch.js
- patch_map_row.js
- test-full.js
- doctor.md
- update-grid.mjs
- test-safeParse.js
- vercel.json
- build-app.sh
- Package.swift
- rsp.sh
- center-funnel-text.mjs
- fix-card-spacing.mjs
- DashboardActiveTasks.tsx
- useTasksFilter.ts
- fix-date-theme.mjs
- fix-dates.mjs
- test-upload.js
- Impeccable Documenter
- fix-history.mjs
- fix_login.ts
- scratch_trigger.cjs
- fix-membros-wrapper.mjs
- fix-modal.mjs
- fix-pasta-button.mjs
- fix-right-col.mjs
- ReportsDataViz.tsx
- fix-timeline-details.mjs
- fix-timeline-full2.mjs
- fix-timeline-full3.mjs
- fix-timeline-props.mjs
- fix-toolbar.mjs
- NotificationsContext.tsx
- strip-borders.mjs
- update-dashboard-layout.mjs
- update_f12_db.cjs
- Operate
- test-decode.js
- onAnnotDown
- test-drive.js
- fix-checklists.mjs
- fix-comments.mjs
- fix-employee-modal.mjs
- fix-heights.mjs
- fix-members.mjs
- update-reports-layout.mjs
- update-workload-grid.mjs
- CreativeRankingWidget.tsx
- taskDelivery.ts
- ReportsFilters.tsx
- ReportsUI.tsx
- LoginView.tsx
- RealtimeHubService
- useCountUp

## God Nodes (most connected - your core abstractions)
1. `react` - 87 edges
2. `useApp()` - 62 edges
3. `lucide-react` - 54 edges
4. `Task` - 47 edges
5. `ReportsView()` - 38 edges
6. `connectSSE()` - 34 edges
7. `setLiveState()` - 33 edges
8. `resumeSession()` - 33 edges
9. `isTaskCompleted()` - 33 edges
10. `MainLayout()` - 32 edges

## Surprising Connections (you probably didn't know these)
- `Componentes base` --references--> `confirmDialog()`  [INFERRED]
  DESIGN.md → src/lib/dialogs.ts
- `Componentes base` --references--> `useFocusTrap()`  [INFERRED]
  DESIGN.md → src/hooks/useFocusTrap.ts
- `Componentes base` --references--> `alertDialog()`  [INFERRED]
  DESIGN.md → src/lib/dialogs.ts
- `Componentes base` --references--> `promptDialog()`  [INFERRED]
  DESIGN.md → src/lib/dialogs.ts
- `Componentes base` --references--> `useCountUp()`  [INFERRED]
  DESIGN.md → src/hooks/useCountUp.ts

## Import Cycles
- 2-file cycle: `src/context/AuthContext.tsx -> src/lib/taskUtils.ts -> src/context/AuthContext.tsx`

## Communities (183 total, 67 thin omitted)

### Community 0 - "live-browser.js"
Cohesion: 0.03
Nodes (123): applyGlobalBarLabelState(), applyLiveBarPreference(), applyPlaceholderSizingStyles(), averageRgb01(), bindEditBadgeProxy(), bufferToBase64(), buildInsertPlaceholderSnapshotFromDom(), buildPlaceholderResizeHandles() (+115 more)

### Community 1 - "initGlobalBar"
Cohesion: 0.10
Nodes (34): agentHasWorkInFlight(), agentStatusText(), barPaletteForTheme(), brandMarkSvg(), designPanelCss(), detectPageTheme(), ensureAgentPollTooltip(), fetchAgentPollingStatus() (+26 more)

### Community 2 - "modern-screenshot.umd.js"
Cohesion: 0.09
Nodes (53): ae(), be(), bt(), Ce(), Ct(), de(), dt(), _e() (+45 more)

### Community 3 - "el"
Cohesion: 0.08
Nodes (53): actionLabel(), applyConfigureBarChrome(), bindConfigureCountPillTooltip(), bindConfigureInlineControlHover(), bindConfigureModifierPillHover(), buildConfigureActionControl(), buildConfigureCountControl(), buildConfigureRow() (+45 more)

### Community 4 - "DashboardView.tsx"
Cohesion: 0.18
Nodes (19): DashboardHeader, DashboardHeaderProps, DashboardSprintOverview, DashboardSprintOverviewProps, DashboardStatCards, DashboardStatCardsProps, SPARK_BARS, SparkBars() (+11 more)

### Community 5 - "TaskModal.tsx"
Cohesion: 0.20
Nodes (16): CompactTimeline(), formatAbsoluteDate(), formatRelativeDate(), FullTimeline(), TaskActivityTimelineTab(), TYPE_CONFIG, UserAvatar(), TaskChecklistSection() (+8 more)

### Community 6 - "initPageChat"
Cohesion: 0.09
Nodes (49): armPageChatForTyping(), attachSteerFocusDebug(), attachSteerFocusGuard(), buildSteerProcessingDots(), buildSteerQueueHint(), clearSteerAwaitTimer(), clearSteerFocusRecoverTimer(), collapsePageChat() (+41 more)

### Community 7 - "TaskCommentsSection.tsx"
Cohesion: 0.13
Nodes (27): formatCommentTime(), TaskCommentsSection(), TaskDescriptionSection(), escapeHtml(), htmlToMarkdown(), markdownToHtml(), TaskRichTextEditor(), autolinkHtml() (+19 more)

### Community 8 - "isTaskCompleted"
Cohesion: 0.35
Nodes (14): computeDashboardMetrics(), computeWorkloadMembers(), filterDashboardTasks(), getActiveWorkloadCount(), getIndicatorColor(), isTaskAlerted(), EmployeeDetailModal(), getTaskOverdueDays() (+6 more)

### Community 9 - "MaterialsView.tsx"
Cohesion: 0.17
Nodes (25): Brand, BrandCover(), BrandLogo(), BrandPage(), buildBrand(), copyText(), cx(), hostOf() (+17 more)

### Community 10 - "googleDrive.ts"
Cohesion: 0.23
Nodes (20): useTaskModalForm(), createDriveFolder(), driveFetch(), extractDriveFileOrFolderId(), extractDriveFolderId(), fetchDriveItemsFromLink(), findDriveFolderByName(), getDriveFileDetails() (+12 more)

### Community 11 - "Galera.bet — Design System"
Cohesion: 0.04
Nodes (45): 1. Importar as fontes, 2. Copiar as CSS Variables, 3. Aplicar o reset base, 4. Usar os componentes, Animações, Backgrounds (do mais escuro ao mais claro), Border Radius, Botões (+37 more)

### Community 13 - "renderDesignVisual"
Cohesion: 0.08
Nodes (39): buildCollapsible(), buildColorModels(), buildDesignHeader(), buildListHtml(), buildRadiiModels(), buildTypographyModels(), cssSafe(), designEmptyMessage() (+31 more)

### Community 14 - "handleManualEditActivity"
Cohesion: 0.12
Nodes (37): agentTargetBusyReason(), agentTargetOverlayGone(), agentTargetTaken(), claimAgentTarget(), claimAndActOnAgentTarget(), clearStoredManualApplyState(), declineAgentTargetBusy(), declineAgentTargetUnresolvable() (+29 more)

### Community 15 - "reportMetrics.ts"
Cohesion: 0.12
Nodes (29): addDays(), buildPaceSeries(), ClientRow, computeMetrics(), DateRange, dayStart(), ddmm(), defaultCustomRange() (+21 more)

### Community 16 - "RegistrationsView.tsx"
Cohesion: 0.08
Nodes (19): FILTER_OPTIONS, FilesView(), ProjectsView(), EmployeeCard(), RegistrationsView(), RowMenu(), RowMenuItem, STATUS_PILL (+11 more)

### Community 17 - "applyEditing"
Cohesion: 0.07
Nodes (42): addManualContextText(), applyEditing(), buildLocatorForLeaf(), canRestoreManualEditElement(), collectEditableTextRows(), visit(), collectManualContextPieces(), walk() (+34 more)

### Community 18 - "setLiveState"
Cohesion: 0.08
Nodes (74): abandonForeignSession(), abandonSupersededGo(), actOnAgentTarget(), beginNewLiveConfiguration(), buildPickedAnchorSnapshot(), cancelEditing(), cancelEditingToPicking(), cancelInsertConfigure() (+66 more)

### Community 19 - "ref_fs"
Cohesion: 0.06
Nodes (13): content, content, content, content, content, content, content, content (+5 more)

### Community 21 - "mountSvelteComponentVariant"
Cohesion: 0.18
Nodes (16): applyOriginalAttrsToSvelteAnchor(), commitAcceptedSvelteComponentToDom(), componentModuleCandidates(), cyclingCounterText(), cyclingShownVariant(), describeMountFailure(), detectDevServerBase(), getMountedSvelteComponentAnchor() (+8 more)

### Community 22 - "SKILL.md"
Cohesion: 0.09
Nodes (20): Recommended Actions, Craft (deprecated alias), Apply, Live-mode signature params, Set the spatial thesis, Two isolated assessments, Verify, Visitor mode (+12 more)

### Community 23 - "live.md"
Cohesion: 0.07
Nodes (26): Step 1: Parse the request, Step 2: Reuse the page, then start, Step 3: Generate, Step 4: Accept and close, Cleanup, Exit, First-time setup, Handle `accept` (+18 more)

### Community 25 - "Responsive Design"
Cohesion: 0.08
Nodes (25): Assess Adaptation Challenge, Breakpoints: Content-Driven, Content Adaptation, Desktop Adaptation (Mobile → Desktop), Detect Input Method, Not Just Screen Size, Email Adaptation (Web → Email), Implement Adaptations, Layout Adaptation Patterns (+17 more)

### Community 26 - "App.tsx"
Cohesion: 0.08
Nodes (39): Componentes base, react-dom, AccessesView, App(), BulkTasksModal, CommandPaletteModal, DashboardView, EmployeeDetailModal (+31 more)

### Community 28 - "onboard.md"
Cohesion: 0.09
Nodes (22): Assess Onboarding Needs, Context Over Ceremony, Contextual Help, Design Onboarding Experiences, Documentation & Help, Empty State Design, Feature Discovery & Adoption, Guided Tours & Walkthroughs (+14 more)

### Community 29 - "createLiveBrowserDomHelpers"
Cohesion: 0.14
Nodes (16): createLiveBrowserDomHelpers(), cloneWithoutChrome(), cssId(), liveUiRoot(), makeFrozenAnchor(), own(), pickable(), raiseHitModal() (+8 more)

### Community 30 - "ref_path"
Cohesion: 0.09
Nodes (11): walk(), files, walk(), content, file, content, file, content (+3 more)

### Community 31 - "Operate mode depth (and Read notes)"
Cohesion: 0.22
Nodes (9): Color, Components, Layout, Motion, Operate mode depth (and Read notes), Product constraints, Product permissions, The product slop test (+1 more)

### Community 32 - "The Toolkit"
Cohesion: 0.10
Nodes (20): Animate complex properties, Assess What "Extraordinary" Means Here, For data-heavy interfaces, For functional UI, For performance-critical UI, For visual/marketing surfaces, Implement with Discipline, Interact with the device (+12 more)

### Community 33 - "TasksContext.tsx"
Cohesion: 0.15
Nodes (21): fetchLogs(), deliveredAtToDb(), describeStatusChange(), isDeliveryStatus(), parseActivityLog(), TasksContext, TasksProvider(), createNotifications() (+13 more)

### Community 34 - "AccessesView.tsx"
Cohesion: 0.14
Nodes (28): AccessDetail(), AccessesView(), AccessIcon(), AccessKind, CopyButton(), cx(), domainOf(), driveFileIcon() (+20 more)

### Community 35 - "createLiveBrowserSessionState"
Cohesion: 0.22
Nodes (15): createLiveBrowserSessionState(), clearHandled(), clearScrollY(), clearSession(), isHandled(), loadSession(), markHandled(), nextCheckpointRevision() (+7 more)

### Community 36 - "BulkTasksModal.tsx"
Cohesion: 0.13
Nodes (21): BulkTasksModal(), norm(), SourceTab, Step, STEPS, toDueDate(), NewTaskChooserModal(), OPTIONS (+13 more)

### Community 37 - "package.json"
Cohesion: 0.14
Nodes (18): devDependencies, autoprefixer@^10.4.21, esbuild@^0.25.0, jsdom@^30.1.2, tailwindcss@^4.1.14, @types/node@^22.14.0, typescript@~5.8.2, vitest@^5.0.0 (+10 more)

### Community 38 - "ref_https"
Cohesion: 0.16
Nodes (8): corsHeaders, ProvisionPayload, ALLOWED_DRIVE_PREFIXES, corsHeaders, corsHeaders, ManageEmployeePayload, corsFor(), requireUser()

### Community 39 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, experimentalDecorators, isolatedModules, jsx, lib, module (+9 more)

### Community 40 - "ShellModel"
Cohesion: 0.21
Nodes (5): RioSaoPauloApp, .body, ShellModel, .tab, ShellView

### Community 41 - "animate.md"
Cohesion: 0.12
Nodes (14): Accessibility and control, Choose material by meaning, Find the job, Implement to the runtime, Set the motion thesis, Timing and easing, Verify, Visitor mode (+6 more)

### Community 42 - "Handle `generate`"
Cohesion: 0.12
Nodes (16): 1. Read the screenshot (if present), 2. Wrap the element, 3. Load the action's reference, 4. Plan three variants: identity first, then mode, then axes, 5. Apply the freeform prompt (if present), 6. Deliver variants, 7. Parameters (composition-sized, 0-4 per variant), 8. Signal done (+8 more)

### Community 43 - "Generate Report"
Cohesion: 0.13
Nodes (14): 1. Accessibility (A11y), 2. Performance, 3. Theming, 4. Responsive Design, 5. Implementation Integrity (CRITICAL), Audit Health Score, Detailed Findings by Severity, Diagnostic Scan (+6 more)

### Community 44 - "TaskKanbanCard.tsx"
Cohesion: 0.22
Nodes (13): getTaskClientAndTags(), getTaskPriorityBadge(), MONTHS_PT, NAMED_DOT_COLORS, resolveDotColor(), TaskDueChip(), TaskKanbanCard, TaskMembersStack() (+5 more)

### Community 45 - "New visual work"
Cohesion: 0.14
Nodes (14): 1. Decide what is already true, 2. Ask what will change the work, 3. Choose the right amount of invention, 4. Commit the world, 5. Record the decision, 6. Build with full commitment, 7. Inspect and finish, Both paths (+6 more)

### Community 46 - "optimize.md"
Cohesion: 0.14
Nodes (13): Animation Performance, Assess Performance Issues, Core Web Vitals Optimization, Cumulative Layout Shift (CLS < 0.1), Interaction to Next Paint (INP < 200ms), Largest Contentful Paint (LCP < 2.5s), Loading Performance, Network Optimization (+5 more)

### Community 47 - "Impeccable Asset Producer"
Cohesion: 0.15
Nodes (11): Act on the receipt, Assemble and review, Plan and asset review, Plan, capture, serve, Core Rule, Decision Comps, Impeccable Asset Producer, Input Contract (+3 more)

### Community 48 - "Scan mode (approach C: auto-extract, then confirm descriptive language)"
Cohesion: 0.15
Nodes (13): Component translation rules, Narrative mapping, Scan mode (approach C: auto-extract, then confirm descriptive language), Schema, Step 1: Find the design assets, Step 2: Auto-extract what can be auto-extracted, Step 2b: Stage the frontmatter, Step 3: Ask the user for qualitative language (+5 more)

### Community 49 - ".webView"
Cohesion: 0.15
Nodes (3): NativeBridge, TabIcon, .body

### Community 50 - "critique.md"
Cohesion: 0.17
Nodes (11): Action Summary, Ask the User, Assessment A: Design Review, Assessment B: Detector + Browser Evidence, Assessment Orchestration, Deliver the Report, Hard Invariants, Persist the Snapshot (+3 more)

### Community 51 - "Simplify the Design"
Cohesion: 0.17
Nodes (11): Assess Current State, Code Simplification, Content Simplification, Document Removed Complexity, Information Architecture, Interaction Simplification, Layout Simplification, Plan Simplification (+3 more)

### Community 52 - "Hardening Dimensions"
Cohesion: 0.17
Nodes (11): Accessibility Resilience, Assess Hardening Needs, Edge Cases & Boundary Conditions, Error Handling, Hardening Dimensions, Input Validation & Sanitization, Internationalization (i18n), Performance Resilience (+3 more)

### Community 53 - "AppContext.tsx"
Cohesion: 0.07
Nodes (61): CreativeRankingWidgetProps, TaskModalFormData, TaskReferenceImage, TimelineActionItem, TaskKanbanCardProps, TasksFilterToolbarProps, TasksKanbanColumn, TasksKanbanView (+53 more)

### Community 54 - "connectSSE"
Cohesion: 0.07
Nodes (75): abortSvelteComponentInjection(), applyParamDefaults(), applyParamValue(), applyPlaceholderDimensions(), applySavedSessionMeta(), buildParamsPanel(), closedClipPath(), completeParameterGenerationIfReady() (+67 more)

### Community 55 - "clarify.md"
Cohesion: 0.18
Nodes (10): Actions and navigation, Audit the language, Errors and permissions, Forms, Help and instructional text, Loading, empty, and success states, Rewrite by function, Set the message hierarchy (+2 more)

### Community 56 - "Nielsen's 10 Heuristics"
Cohesion: 0.18
Nodes (11): 10. Help and Documentation, 1. Visibility of System Status, 2. Match Between System and Real World, 3. User Control and Freedom, 4. Consistency and Standards, 5. Error Prevention, 6. Recognition Rather Than Recall, 7. Flexibility and Efficiency of Use (+3 more)

### Community 57 - "document.md"
Cohesion: 0.18
Nodes (10): Pitfalls, Seed mode, Step 1: Route through new-work's workshop, Step 2: Write seed DESIGN.md, Step 3: Confirm, Style guidelines, The frontmatter: token schema, The markdown body: eight sections (canonical order) (+2 more)

### Community 58 - "polish.md"
Cohesion: 0.18
Nodes (10): 1. Establish the system, 2. Gather the evidence, 3. Triage, 4. Polish the whole path, 5. Verify and finish, Color, imagery, and icons, Content and code, Flow and hierarchy (+2 more)

### Community 59 - "quieter.md"
Cohesion: 0.18
Nodes (10): Assess Current State, Color Refinement, Composition Refinement, Motion Reduction, Plan Refinement, Refine the Design, Simplification, Verify Quality (+2 more)

### Community 60 - "Product"
Cohesion: 0.18
Nodes (10): Brand Commitments, Capabilities and Constraints, Evidence on Hand, Operating Context, Platform, Positioning, Product, Product Principles (+2 more)

### Community 61 - "ShellView"
Cohesion: 0.33
Nodes (5): DriveAppIcon, .body, .body, TopTabBar, .body

### Community 62 - "Generate Combined Critique Report"
Cohesion: 0.20
Nodes (10): Design Health Score, Design Specificity Verdict, Generate Combined Critique Report, Minor Observations, Overall Impression, Persona Red Flags, Priority Issues, Questions to Consider (+2 more)

### Community 63 - "Init flow"
Cohesion: 0.20
Nodes (10): Completion gate, Init flow, Step 1: Load current state, Step 2: Explore the project, Step 3: Interview for product truth, Step 4: Write PRODUCT.md, Step 5: Record workflow defaults, Step 6: Wrap up or resume (+2 more)

### Community 65 - "Common Cognitive Load Violations"
Cohesion: 0.22
Nodes (9): 1. The Wall of Options, 2. The Memory Bridge, 3. The Hidden Navigation, 4. The Jargon Barrier, 5. The Visual Noise Floor, 6. The Inconsistent Pattern, 7. The Multi-Task Demand, 8. The Context Switch (+1 more)

### Community 66 - "iOS platform"
Cohesion: 0.22
Nodes (9): Color & materials, Components & controls, iOS platform, Layout & structure, Motion, The iOS slop test, Touch targets, Typography (+1 more)

### Community 67 - "Shape"
Cohesion: 0.22
Nodes (8): Cadence, Confirm and stop, Phase 1: Discovery interview, Phase 2: Resolve the design direction, Phase 3: Write the brief, Round 1: purpose, people, and outcome, Round 2: material, behavior, and boundaries, Shape

### Community 69 - "Shell.swift"
Cohesion: 0.29
Nodes (6): AppKit, ShellTab, dashboard, drive, SwiftUI, WebKit

### Community 70 - "Android platform"
Cohesion: 0.25
Nodes (8): Android platform, Color & theming, Components & motion, Layout & structure, The Android slop test, Touch targets, Typography, Verifying the build

### Community 71 - "roles.ts"
Cohesion: 0.11
Nodes (38): lucide-react, react, AvatarCropDialog(), MAX_AVATAR_INPUT_BYTES, Offset, Props, validateAvatarFile(), Header() (+30 more)

### Community 72 - "Persona-Based Design Testing"
Cohesion: 0.25
Nodes (8): 1. Impatient Power User: "Alex", 2. Confused First-Timer: "Jordan", 3. Accessibility-Dependent User: "Sam", 4. Deliberate Stress Tester: "Riley", 5. Distracted Mobile User: "Casey", Persona-Based Design Testing, Project-Specific Personas, Selecting Personas

### Community 73 - "SKILL.md"
Cohesion: 0.10
Nodes (15): Before you finish, Scope is sovereign, The amplification, The skeleton test, Why it reads flat, Craft floor, Refuse, Verify (+7 more)

### Community 75 - "useTaskModalForm.ts"
Cohesion: 0.21
Nodes (13): clearTaskDraft(), draftKey(), forgetOpenTask(), getRememberedOpenTask(), hasDraftChanges(), loadTaskDraft(), NEW_TASK_DRAFT_ID, rememberOpenTask() (+5 more)

### Community 77 - "Generate Report"
Cohesion: 0.29
Nodes (7): Audit Health Score, Detailed Findings by Severity, Executive Summary, Generate Report, Patterns & Systemic Issues, Platform Conformance Verdict, Positive Findings

### Community 78 - "Cognitive Load Assessment"
Cohesion: 0.29
Nodes (7): Cognitive Load Assessment, Cognitive Load Checklist, Extraneous Load: Bad Design, Germane Load: Learning Effort, Intrinsic Load: The Task Itself, The Working Memory Rule, Three Types of Cognitive Load

### Community 79 - "Impeccable Finish Reviewer"
Cohesion: 0.29
Nodes (6): Checks, in order, Disposition, Impeccable Finish Reviewer, Input Contract, Output Contract, Verdict Pass

### Community 80 - "Impeccable Manual Edit Applier"
Cohesion: 0.29
Nodes (6): Checks, Entry Atomicity, Impeccable Manual Edit Applier, Input Contract, Output Contract, Workflow

### Community 81 - "live-browser-ignores.js"
Cohesion: 0.52
Nodes (6): globToRegex(), matchesScope(), normalizeIgnoreRule(), normalizeIgnoreValue(), pageCandidates(), resolveDetectIgnores()

### Community 82 - "TaskDriveAttachmentsTab.tsx"
Cohesion: 0.18
Nodes (20): describeAttachment(), formatBytes(), getExtension(), TaskDriveAttachmentsTab(), VideoThumb(), isTypingTarget(), TaskLightboxModal(), driveEmbedUrl() (+12 more)

### Community 83 - "@supabase/supabase-js"
Cohesion: 0.10
Nodes (9): @supabase/supabase-js, supabase, supabase, { createClient }, supabase, supabase, { createClient }, supabase (+1 more)

### Community 84 - "Diagnostic Scan"
Cohesion: 0.33
Nodes (6): 1. Accessibility (VoiceOver / TalkBack), 2. Performance, 3. Appearance & Theming, 4. Platform Conformance (CRITICAL), 5. Adaptivity, Diagnostic Scan

### Community 85 - "Visualize: Direction Comps & Asset Production"
Cohesion: 0.33
Nodes (5): After approval: the comp becomes a spec, Generate three compositional options, One approval point, Plates and provenance, Visualize: Direction Comps & Asset Production

### Community 87 - "RioSãoPaulo — Gestão de Demandas"
Cohesion: 0.33
Nodes (5): Edge Functions, Estrutura, RioSãoPaulo — Gestão de Demandas, Rodar localmente, Scripts

### Community 88 - "test_fetch.cjs"
Cohesion: 0.33
Nodes (4): { createClient }, env, fs, supabase

### Community 89 - "update-funnel.mjs"
Cohesion: 0.33
Nodes (5): after, before, content, endIdx, startIdx

### Community 90 - "Adaptation Strategies"
Cohesion: 0.25
Nodes (7): Adaptation Strategies, Assess Adaptation Challenge, Implement & Verify, Orientation & foldables, Phone → Tablet (iPad / large screens), Platform → platform (iOS ↔ Android), Web → native (porting a website or web app)

### Community 91 - "useApp"
Cohesion: 0.12
Nodes (25): AccessCard(), AccessCardProps, CommandPaletteModal(), EmployeesView(), LogsView(), AccessModal(), AccessModalProps, Required() (+17 more)

### Community 92 - "Region map"
Cohesion: 0.40
Nodes (4): Containment, Painted material, Region map, What varies independently

### Community 93 - "Design System — RioSãoPaulo"
Cohesion: 0.17
Nodes (11): Atalhos de teclado, Camada de compatibilidade do `index.css` (a remover com revisão visual), Cores de estado, Degradê da marca, Design System — RioSãoPaulo, Forma e espaço, Interação e acessibilidade (mínimo exigido), Pendências conhecidas (+3 more)

### Community 94 - "useTaskDriveFiles.ts"
Cohesion: 0.22
Nodes (13): useTaskDriveFiles(), captureVideoPoster(), promptDialog(), getFileRelativeDir(), deleteDriveFolder(), getTaskDeliveredFolderUrl(), uploadFileToDrive(), crc32() (+5 more)

### Community 95 - "SuggestionsView.tsx"
Cohesion: 0.09
Nodes (23): ProjectDetailModal(), formatShortDate(), RowMenu(), RowMenuItem, SuggestionsView(), TasksHeader, TasksHeaderProps, VIEW_OPTIONS (+15 more)

### Community 96 - "ReportsView.tsx"
Cohesion: 0.15
Nodes (26): computeClientBreakdown(), computeMemberBreakdown(), computeStageDistribution(), computeTimeInStages(), csvCell(), formatDays(), formatDuration(), isTaskAssignedTo() (+18 more)

### Community 97 - "Extract Flow"
Cohesion: 0.25
Nodes (7): Extract Flow, Step 1: Discover the Design System, Step 2: Identify Patterns, Step 3: Plan Extraction, Step 4: Extract & Enrich, Step 5: Migrate, Step 6: Document

### Community 98 - "Heuristics Scoring Guide"
Cohesion: 0.50
Nodes (4): Heuristics Scoring Guide, Issue Severity (P0–P3), Reference Material, Score Summary

### Community 99 - "scheduleAcceptCleanup"
Cohesion: 0.31
Nodes (11): acceptedDomAlreadyClean(), clearHandledWrapperReloadStamp(), deferredRecoverySuperseded(), ensureAcceptedDomClean(), findAcceptedRuntimeWrappers(), handledWrapperReloadKey(), reloadAfterMissingAcceptedDom(), restoreAcceptedDomFromSnapshot() (+3 more)

### Community 100 - "dependencies"
Cohesion: 0.12
Nodes (17): dependencies, fflate@^0.8.3, lucide-react@^0.546.0, react@^19.0.1, react-dom@^19.0.1, recharts@^2.15.4, @supabase/supabase-js@^2.112.3, @tailwindcss/vite@^4.1.14 (+9 more)

### Community 101 - "colorize.md"
Cohesion: 0.25
Nodes (7): Apply at system scale, Audit before choosing, Choose a strategy, Contrast and perception, Live-mode signature params, Verify, Visitor mode

### Community 102 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, build, clean, dev, lint, preview, rsp, test

### Community 103 - "query_triggers.js"
Cohesion: 0.40
Nodes (3): dotenv@^17.2.3, dotenv, supabase

### Community 104 - "fix-clientes.mjs"
Cohesion: 0.50
Nodes (3): content, endIdx, startIdx

### Community 105 - "fix-dashboard-balance.mjs"
Cohesion: 0.50
Nodes (3): tasksContent, viewContent, workloadContent

### Community 106 - "rewrite-modal.mjs"
Cohesion: 0.50
Nodes (3): content, endIdx, startIdx

### Community 107 - "rewrite-timeline.mjs"
Cohesion: 0.50
Nodes (3): content, endIdx, startIdx

### Community 108 - "/impeccable hooks"
Cohesion: 0.33
Nodes (6): Constraints, Failure modes, Flow, /impeccable hooks, Routing, Triage findings

### Community 109 - "strip-tabs.mjs"
Cohesion: 0.50
Nodes (3): content, endIdx, startIdx

### Community 110 - "AuthContext.tsx"
Cohesion: 0.36
Nodes (9): AuthContext, AuthContextType, AuthProvider(), getTodayDateStr(), STORAGE_KEYS, deleteLoginArtFromIndexedDB(), loadLoginArtFromIndexedDB(), openDB() (+1 more)

### Community 122 - "test-full.js"
Cohesion: 0.80
Nodes (4): driveFetch(), findDriveFolderByName(), test(), test2()

### Community 123 - "doctor.md"
Cohesion: 0.25
Nodes (7): Monorepo notes, Opting out of the boot check, Step 1: Run the pass, Step 2: Act by severity, Step 3: Deprecated fields are binding, Step 4: Do not overclaim on truth drift, What this owns, and what it does not

### Community 132 - "DashboardActiveTasks.tsx"
Cohesion: 0.15
Nodes (13): DashboardActiveTasks, DashboardActiveTasksProps, getStatusTone(), StatusPill(), StatusTone, TONES, formatTaskDueDate(), Avatar() (+5 more)

### Community 133 - "useTasksFilter.ts"
Cohesion: 0.21
Nodes (14): vitest, compareTaskDueDatesAscending(), defaultMemberFor(), filtersStorageKey(), getClientLogoFallback(), getTaskNumericTimestamp(), isDoneStatus(), loadPersistedFilters() (+6 more)

### Community 138 - "Impeccable Documenter"
Cohesion: 0.40
Nodes (4): Impeccable Documenter, Input Contract, Output Contract, Workflow

### Community 147 - "ReportsDataViz.tsx"
Cohesion: 0.18
Nodes (17): isTaskDelivered(), plural(), addDays(), Bucket, bucket(), buildBuckets(), ddmm(), maxDate() (+9 more)

### Community 153 - "NotificationsContext.tsx"
Cohesion: 0.17
Nodes (20): NotificationsContext, NotificationsContextType, NotificationsProvider(), announceNotification(), isNativeApp(), nativeHandler(), NativeMessage, requestNativeDriveToken() (+12 more)

### Community 157 - "Operate"
Cohesion: 0.50
Nodes (3): Comps, Directions, Operate

### Community 163 - "onAnnotDown"
Cohesion: 0.24
Nodes (15): beginEditPin(), buildAnnotationsForCapture(), buildPinElement(), cancelEditingPin(), finalizeEditingPin(), initAnnotOverlay(), localCoords(), onAnnotDown() (+7 more)

### Community 175 - "CreativeRankingWidget.tsx"
Cohesion: 0.30
Nodes (12): CreativeRankingWidget(), WorkloadMemberItem, DashboardWorkloadWidgetProps, BrandIconSquare(), cx(), Panel(), PanelHeader(), Pill() (+4 more)

### Community 176 - "taskDelivery.ts"
Cohesion: 0.29
Nodes (11): TaskStatusAndDates(), APPROVAL_STATUS_ID, deliveredAtFromDb(), formatDeliveredAt(), getDeliveryDateFromLog(), isApprovalStatus(), isMoveTo(), LogEntry (+3 more)

### Community 177 - "ReportsFilters.tsx"
Cohesion: 0.21
Nodes (11): CustomRange, DEFAULT_PERIOD, PERIOD_LABELS, ReportPeriod, Avatar(), CustomRangeFields(), FilterDropdown(), FilterOption (+3 more)

### Community 178 - "ReportsUI.tsx"
Cohesion: 0.18
Nodes (11): EmptyState(), formatDueDate(), MeterBar(), Sparkline(), StatCard(), StatChip(), StatTone, StatVariant (+3 more)

### Community 179 - "LoginView.tsx"
Cohesion: 0.46
Nodes (6): LoginView(), applyTheme(), getStoredTheme(), Theme, ThemeState, useThemeStore

## Knowledge Gaps
- **7 isolated node(s):** `PackageDescription`, `.tab`, `.body`, `.body`, `dashboard` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 887 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **67 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@supabase/supabase-js` connect `@supabase/supabase-js` to `dependencies`, `package.json`, `test-drive.js`, `query_triggers.js`, `test-upload.js`, `check_db.cjs`, `scratch_trigger.cjs`, `AppContext.tsx`, `test_fetch.cjs`, `test-full.js`, `query_tasks2.js`, `update_f12_db.cjs`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **What connects `PackageDescription`, `.tab`, `.body` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `live-browser.js` be split into smaller, more focused modules?**
  _Cohesion score 0.02931201550387597 - nodes in this community are weakly interconnected._
- **Why does `react` connect `roles.ts` to `DashboardActiveTasks.tsx`, `DashboardView.tsx`, `TaskModal.tsx`, `TaskCommentsSection.tsx`, `useTasksFilter.ts`, `MaterialsView.tsx`, `RegistrationsView.tsx`, `ReportsDataViz.tsx`, `NotificationsContext.tsx`, `App.tsx`, `TasksContext.tsx`, `AccessesView.tsx`, `BulkTasksModal.tsx`, `package.json`, `TaskKanbanCard.tsx`, `CreativeRankingWidget.tsx`, `ReportsFilters.tsx`, `ReportsUI.tsx`, `LoginView.tsx`, `AppContext.tsx`, `useCountUp`, `current_accesses.tsx`, `TaskDriveAttachmentsTab.tsx`, `useApp`, `useTaskDriveFiles.ts`, `SuggestionsView.tsx`, `ReportsView.tsx`, `dependencies`, `AuthContext.tsx`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `initGlobalBar` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `roles.ts` to `DashboardActiveTasks.tsx`, `DashboardView.tsx`, `TaskModal.tsx`, `TaskCommentsSection.tsx`, `MaterialsView.tsx`, `RegistrationsView.tsx`, `App.tsx`, `AccessesView.tsx`, `BulkTasksModal.tsx`, `package.json`, `TaskKanbanCard.tsx`, `ReportsFilters.tsx`, `LoginView.tsx`, `AppContext.tsx`, `current_accesses.tsx`, `TaskDriveAttachmentsTab.tsx`, `useApp`, `SuggestionsView.tsx`, `ReportsView.tsx`, `dependencies`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Should `modern-screenshot.umd.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08583959899749373 - nodes in this community are weakly interconnected._