<div align="center">
  <a href="https://tupleloom.id.vn" target="_blank" rel="noopener noreferrer">
    <img src="./apps/web/public/favicon.svg" alt="TupleLoom Logo" width="84" height="84" />
  </a>

  <h1><a href="https://tupleloom.id.vn" target="_blank" rel="noopener noreferrer">TupleLoom</a></h1>

  <p>
    <strong>Local-First Visual Diagram, ERD &amp; Multi-Engine SQL Studio</strong>
  </p>

  <p>
    <a href="https://tupleloom.id.vn" target="_blank" rel="noopener noreferrer"><strong>Live Web App (tupleloom.id.vn)</strong></a>
    &nbsp;·&nbsp;
    <a href="#english"><strong>English</strong></a>
    &nbsp;·&nbsp;
    <a href="#tiếng-việt"><strong>Tiếng Việt</strong></a>
  </p>
</div>

---

<a id="english"></a>

## English

### Overview

**TupleLoom** is a modern, browser-based **Visual Diagram, ERD & Multi-Engine SQL Studio** built for developers, students, and engineering teams. It combines a full **UML 2.5 & Architecture Diagram Studio** (with Mermaid, PlantUML & AI assistance), an **interactive visual ERD canvas**, an in-browser **WebAssembly multi-engine SQL runtime** (**PostgreSQL 16**, **SQLite**, **DuckDB**), a **smart FK-safe data seeder**, **visual query & schema diagnostics**, and **real-time multiplayer collaboration**.

**Try it online:** <a href="https://tupleloom.id.vn" target="_blank" rel="noopener noreferrer">https://tupleloom.id.vn</a> (Landing Page at `/`, direct Workspace at `/app`)

TupleLoom works **100% offline in Guest Mode** directly in the browser (persisted via IndexedDB), and seamlessly upgrades to **Cloud Sync & Real-time Collaboration** when signed in with Email/Password, Google, or GitHub.

---

### Key Features

- **Visual Diagram Studio (60+ Shapes, UML 2.5 Connectors, Mermaid, PlantUML & AI)**
  - Drag-and-drop **8-group Shape Library (60+ shapes)**: *Basic, Flowchart, Activity & Swimlane, UML Class (Class, Abstract Class, Interface, Enum, Package, Object, UML Note), Use Case (Actor, System Actor, Use Case, System Boundary), Sequence (Lifeline, Actor/Boundary/Control/Entity MVC Lifelines, Activation Bar, Combined Fragment, Destruction X), State & DFD, and System Architecture (Cloud, CDN, WAF, API Gateway, Microservices, DB, Queue)*.
  - **13 True SVG UML 2.5 Connectors** (*Inheritance, Realization, Composition, Aggregation, Dependency, `<<include>>`, `<<extend>>`, Sync, Async, Return, Note Link*) plus **Self-Messages**, **Reverse Arrow**, and **multi-page tabs** inside a single project.
  - Full **Formatting & Alignment Toolbar** (fonts, B/I/U, light/pastel-first fill & stroke palettes, opacity, Format Painter, Bring to Front/Send to Back, multi-select Align, Lock/Unlock, Auto-Layout), **Diagram Version History & Visual Diff**, and **1-click ERD → UML Class Diagram** conversion.
  - Built-in **Mermaid (100% offline)** & **PlantUML** code dialog (insert crisp SVG blocks editable via double-click, or convert into editable canvas shapes) plus an **AI Diagram Assistant** (Gemini / OpenAI) with follow-up editing.

- **Interactive Landing Page & Mobile-Responsive Experience**
  - Dedicated product **Landing Page (`/`)** with animated interactive demos (*System Architecture, AI Diagramming, ERD & Live SQL, Mermaid & PlantUML*), live SVG template gallery, and direct workspace routing (`/app`).
  - Fully **Mobile-Responsive** across Landing Page, Dashboard, Diagram Studio, and ERD Studio (slide-over drawers, bottom-sheet inspectors, touch-friendly controls), with **Light Mode & English defaults** and a **dynamic Light/Dark browser tab favicon**.

- **In-Browser Multi-Engine SQL Runtime (WebAssembly)**
  - Execute real **PostgreSQL 16** (`PGlite` with IndexedDB persistence), **SQLite** (`sql.js` with `.sqlite`/`.db` import & export), and **DuckDB-WASM** (fast OLAP analytics with CSV/JSON ingestion) directly in the browser—no local database installation required.
  - Automatic per-project database isolation when switching workspaces or engines.

- **Modern Project Workspace & Interactive ERD Canvas**
  - Project dashboard with **Recents**, **Templates**, **Drafts**, **Cloud & Shared**, **Starred**, and **Trash**, complete with live **SVG mini-ERD previews**, grid/list view, search, and inline renaming.
  - **26 curated database templates** across 8 domains (*Commerce, Education, Healthcare, SaaS & Dev, Finance, Logistics, Media & Social, Hospitality*) ready to launch in one click.
  - Interactive `@xyflow/react` canvas featuring drag-and-drop tables, crow's-foot FK relations, Domain Frames, Sticky Notes, `dagre` auto-layout, Undo/Redo (`zundo`), and a compact top-left **Application Menu** (`File / Edit / View / Object / Database`).
  - **Reload State Persistence**: automatically restores your active tab, panel visibility, and per-project ERD zoom/pan position after a page refresh.

- **SQL Playground, Data Explorer & Smart Seeder**
  - **CodeMirror 6 SQL Editor** with dialect-aware highlighting, schema-aware autocomplete, SQL formatting (`Ctrl+S` auto-format option), customizable fonts (*Fira Code*, *JetBrains Mono*, etc.), tab width, multi-statement execution, Saved Queries, and Query History.
  - **Visual `EXPLAIN` Analyzer**: highlights sequential scan bottlenecks and suggests one-click `CREATE INDEX` optimizations.
  - **Editable Data Explorer**: browse tables, double-click cells to `UPDATE`, insert/delete rows (including composite primary keys), filter results, and export to CSV or JSON.
  - **Smart Data Seeder**: generates realistic Vietnamese or English sample rows in topological FK-safe order (10 to 10,000+ rows) offline via `@faker-js/faker`, with optional BYOK Gemini/OpenAI context seeding.

- **Schema Quality, Versioning & Multi-Target Export**
  - **Schema Guard & Linter**: real-time validation for missing PKs, FK type mismatches, non-unique targets, `N-N` relations (with 1-click Junction Table Quick Fix), unindexed foreign keys, and WASM dry-run DDL verification.
  - **Version Snapshots & Schema Diff**: save point-in-time snapshots, inspect visual table/column diffs, and restore previous versions.
  - **Code & Diagram Exports**: export DDL & ORM schemas to **PostgreSQL**, **MySQL 8**, **SQL Server (T-SQL)**, **SQLite**, **Prisma**, **Drizzle**, **TypeScript**, **DBML**, and full **SQL Data Dumps**, or export full-bounds crisp **PNG / SVG** ERD diagrams regardless of current zoom level or open panels.

- **Real-time Multiplayer & Optional Cloud Sync**
  - Optional authentication via **Email/Password**, **Google OAuth2**, or **GitHub OAuth2** with custom profile avatars.
  - Real-time **Socket.io** collaboration: live presence indicators, smooth multiplayer cursors, synchronized ERD updates, pinned table comments, shareable links (`/?share=<token>`), and role-based permissions (`Owner` / `Editor` / `Viewer`).

- **Bilingual UX & Customization**
  - Instant **English (`EN`)** and **Vietnamese (`VI`)** localization, **Dark / Light / System** themes, 6 accent colors, Command Palette (`Ctrl+K`), and Keyboard Shortcuts (`?`).

---

### Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript 5, Vite 7, Tailwind CSS v4, Zustand + Zundo, i18next |
| **Diagrams & Editor** | `@xyflow/react`, `@dagrejs/dagre`, `mermaid`, CodeMirror 6, `html-to-image`, `lucide-react` |
| **In-Browser SQL** | `@electric-sql/pglite` (PostgreSQL 16), `sql.js` (SQLite), `@duckdb/duckdb-wasm`, `idb-keyval` |
| **Backend & Realtime** | Fastify 5, Socket.io 4, Prisma ORM 6, PostgreSQL 16, Zod, JWT + OAuth2 |
| **Testing & DevOps** | Vitest, ESLint 9, Prettier, Docker Compose, Nginx, GitHub Actions CI |

---

### Architecture Overview

```mermaid
flowchart LR
    subgraph Client["Browser (Local-First Client)"]
        UI["React 19 + React Flow + CodeMirror 6"]
        IDB["IndexedDB (Projects & Local DB State)"]
        WASM["WASM Engines: PGlite · SQLite · DuckDB"]
        UI --> IDB
        UI --> WASM
    end

    subgraph Backend["Optional Cloud & Collaboration Stack"]
        Nginx["Nginx Reverse Proxy"]
        API["Fastify 5 + Socket.io + Prisma"]
        DB[("PostgreSQL 16")]
        Nginx --> API
        API --> DB
    end

    UI -- "REST /api & WSS /socket.io" --> Nginx
```

---

### Project Structure

```text
TupleLoom/
├── .github/
│   └── workflows/
│       └── ci.yml                       # GitHub Actions CI (lint, typecheck, test, build)
├── docker/
│   ├── api.Dockerfile                   # Multi-stage Fastify + Prisma API image
│   ├── web.Dockerfile                   # Multi-stage Vite build -> Nginx image
│   └── nginx.conf                       # Reverse proxy & COOP/COEP headers for WASM
├── packages/
│   └── shared/                          # Shared Zod schemas & TypeScript types
│       ├── src/
│       │   ├── api.ts                   # Auth, project & sync API contracts
│       │   ├── collaboration.ts         # Socket events, members, share & comment schemas
│       │   ├── schema.ts                # Table, column, relation, group & note models
│       │   ├── settings.ts              # User preference & studio settings contracts
│       │   └── index.ts
│       └── tests/
│           └── schema.test.ts
├── apps/
│   ├── web/                             # Frontend Studio (React + Vite + WASM engines)
│   │   ├── public/favicon.svg
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   ├── src/
│   │   │   ├── app/                     # App root & resizable Studio layout
│   │   │   ├── components/
│   │   │   │   ├── layout/              # TopHeader, AppMenu, Sidebar, BottomDrawer, StatusBar, CommandPalette, Shortcuts
│   │   │   │   └── ui/                  # Button, Modal, Switch, Kbd, Toast, UserAvatar & presets
│   │   │   ├── core/
│   │   │   │   ├── analyzer/            # Schema linter & EXPLAIN plan parser
│   │   │   │   ├── diff/                # Schema version diff engine
│   │   │   │   ├── exporters/           # SQL dialects, ORM exporters & SQL data dumper
│   │   │   │   ├── graph/               # Topological sort for FK-safe operations
│   │   │   │   ├── layout/              # Dagre ERD auto-layout
│   │   │   │   ├── seeder/              # Offline Faker seeder, semantic matcher & AI seeder
│   │   │   │   ├── sql/                 # DDL generator, parser, query splitter & formatter
│   │   │   │   ├── templates/           # 26 curated database templates & starter schema
│   │   │   │   └── types/               # Shared frontend engine types
│   │   │   ├── engines/                 # EngineManager + PGlite, SQLite & DuckDB adapters
│   │   │   ├── features/
│   │   │   │   ├── auth/                # Login, Register & OAuth2 modal
│   │   │   │   ├── collaboration/       # ShareModal, CommentsPanel & MultiplayerCursors
│   │   │   │   ├── dashboard/           # HomeDashboard & SVG MiniErdPreview
│   │   │   │   ├── data-grid/           # DataExplorer & ResultGrid
│   │   │   │   ├── data-seeder/         # SmartSeederModal
│   │   │   │   ├── erd/                 # ErdCanvas, ErdInspector, ImportModal & custom nodes
│   │   │   │   ├── exporter/            # ExportModal (Code, Data Dump, PNG/SVG)
│   │   │   │   ├── linter/              # SchemaLinterPanel
│   │   │   │   ├── query-analyzer/      # ExplainPanel
│   │   │   │   ├── settings/            # SettingsModal
│   │   │   │   ├── sql-editor/          # CodeMirrorSqlEditor & SqlPlayground
│   │   │   │   ├── versions/            # VersionsModal (snapshots & diffs)
│   │   │   │   └── workspace/           # MainWorkspace tab router
│   │   │   ├── i18n/                    # i18next setup & EN/VI locale dictionaries
│   │   │   ├── services/                # REST API client with token refresh
│   │   │   ├── stores/                  # Zustand stores (Schema, UI, Workspace, Engine, Query, Auth, Collab, Settings)
│   │   │   ├── styles/                  # Tailwind v4 theme tokens & global CSS
│   │   │   └── utils/                   # Classname & CSV/JSON export helpers
│   │   └── tests/                       # Vitest unit & PGlite WASM integration tests
│   └── api/                             # Backend API & Real-time Server (Fastify + Prisma)
│       ├── prisma/
│       │   └── schema.prisma            # PostgreSQL data model (Users, Projects, Members, Comments, etc.)
│       ├── src/
│       │   ├── config/env.ts            # Environment variable parser
│       │   ├── modules/
│       │   │   ├── auth/                # Auth, JWT refresh rotation & Google/GitHub OAuth2
│       │   │   ├── projects/            # Project CRUD, cloud migration & RBAC checks
│       │   │   ├── collaboration/       # Sharing, members, comments & Socket.io gateway
│       │   │   └── static/              # Unified SPA static serving with WASM COOP/COEP headers
│       │   ├── repositories/            # Prisma PostgreSQL & zero-setup Local JSON repositories
│       │   └── index.ts                 # Fastify server bootstrap
│       ├── tests/                       # API, Auth & Socket.io collaboration tests
│       └── .env.example
├── Dockerfile                           # Unified single-service production image (Web + API)
├── render.yaml                          # Render.com one-click Blueprint deployment config
├── docker-compose.yml                   # One-command Postgres 16 + API + Web stack
├── .env.docker.example                  # Docker environment template
├── eslint.config.js
├── tsconfig.base.json
└── package.json                         # npm workspaces root scripts
```

---

### Quick Start

#### Option 1: Docker Compose (Recommended)

Launch **PostgreSQL 16 + Fastify API + Nginx Web** with a single command:

```bash
# Optional: customize ports or OAuth2 credentials
cp .env.docker.example .env

# Build and start all services
docker compose up -d --build
```

Open **http://localhost:8080** in your browser.  
To stop the stack:

```bash
docker compose down
```

#### Option 2: Local Development

**Prerequisites:** Node.js >= 20 (tested on Node 22) and npm >= 10.

```bash
# 1. Install dependencies & generate Prisma client
npm install
npm run prisma:generate --workspace=@tupleloom/api

# 2. (Optional) Configure backend environment
# Leave DATABASE_URL empty to use zero-setup local JSON storage,
# or copy apps/api/.env.example -> apps/api/.env and point to PostgreSQL:
cp apps/api/.env.example apps/api/.env
# npm run prisma:push --workspace=@tupleloom/api
```

Start Backend and Frontend in two terminals:

```bash
# Terminal 1 — Fastify API + Socket.io (http://localhost:4000)
npm run dev:api

# Terminal 2 — Vite Studio Frontend (http://localhost:5173)
npm run dev
```

Open **http://localhost:5173**.

---

### Quality & Testing

```bash
npm run lint        # ESLint across all workspaces
npm run typecheck   # Strict TypeScript checks (shared, web, api)
npm run test        # Vitest unit & integration test suite
npm run build       # Production build for all packages
```

---

### License

MIT

---
---

<a id="tiếng-việt"></a>

## Tiếng Việt

### Giới thiệu

**TupleLoom** là ứng dụng thiết kế **Sơ đồ kỹ thuật (UML, Flowchart, Kiến trúc), ERD và phòng thực hành SQL đa nền tảng** chạy ngay trên trình duyệt, dành cho lập trình viên, sinh viên và đội ngũ kỹ thuật. Ứng dụng kết hợp **Diagram Studio đầy đủ chuẩn UML 2.5** (hỗ trợ Mermaid, PlantUML & AI), **bảng vẽ ERD tương tác trực quan**, **bộ máy thực thi SQL chạy bằng WebAssembly** (**PostgreSQL 16**, **SQLite**, **DuckDB**), **công cụ tạo dữ liệu mẫu thông minh**, **phân tích truy vấn & kiểm toán Schema**, cùng **cộng tác thời gian thực (Multiplayer)**.

**Trải nghiệm trực tuyến:** <a href="https://tupleloom.id.vn" target="_blank" rel="noopener noreferrer">https://tupleloom.id.vn</a> (Trang giới thiệu tại `/`, vào thẳng Workspace tại `/app`)

TupleLoom hoạt động **100% offline ở chế độ Khách (Guest Mode)** lưu trực tiếp trên trình duyệt (IndexedDB), và có thể nâng cấp mượt mà lên **Đồng bộ Cloud & Cộng tác nhóm** khi đăng nhập bằng Email/Mật khẩu, Google hoặc GitHub.

---

### Tính năng nổi bật

- **Diagram Studio trực quan (60+ Khối, Mũi tên chuẩn UML 2.5, Mermaid, PlantUML & AI)**
  - **Kho khối kéo thả 8 nhóm (60+ khối)**: *Cơ bản, Flowchart, Activity & Swimlane, UML Class (Class, Abstract Class, Interface, Enum, Package, Object, Ghi chú UML), Use Case (Actor, System Actor, Use Case, System Boundary), Sequence (Lifeline, Actor/Boundary/Control/Entity MVC, Activation Bar, Combined Fragment, Dấu X kết thúc), State & DFD, và Kiến trúc hệ thống (Cloud, CDN, WAF, API Gateway, Microservices, DB, Queue)*.
  - **13 loại đường nối chuẩn SVG UML 2.5** (*Kế thừa, Thực thi, Hợp thành, Tụ tập, Phụ thuộc, `<<include>>`, `<<extend>>`, Đồng bộ, Bất đồng bộ, Trả về, Nối ghi chú*) kèm **Self-Message**, **Đảo chiều mũi tên (Reverse)** và **đa trang (Multi-Page Tabs)** trong cùng một dự án.
  - Đầy đủ **thanh công cụ định dạng & căn chỉnh** (phông chữ, B/I/U, bảng màu sáng/pastel, độ mờ, Format Painter, thứ tự lớp, căn chỉnh nhiều khối, khóa vị trí, tự động dàn trang), **Lịch sử phiên bản & So sánh thay đổi cho Diagram**, và chuyển đổi **1 chạm ERD → UML Class Diagram**.
  - Hộp thoại vẽ bằng mã **Mermaid (chạy 100% offline)** & **PlantUML** (chèn trực tiếp khối SVG sửa lại bằng double-click hoặc chuyển thành khối kéo thả) kèm **Trợ lý AI Vẽ sơ đồ** (Gemini / OpenAI) hỗ trợ chat chỉnh sửa nối tiếp.

- **Landing Page tương tác & Giao diện chuẩn di động (Mobile Responsive)**
  - **Landing Page (`/`)** trực quan với demo tương tác 4 tab (*Kiến trúc hệ thống, AI Vẽ sơ đồ, ERD & SQL, Mermaid/PlantUML*), thư viện mẫu xem trước trực tiếp bằng SVG, và truy cập thẳng không gian làm việc qua `/app`.
  - Hỗ trợ **Mobile Responsive** toàn diện cho cả Landing Page, Dashboard, Diagram Studio và ERD Studio (ngăn kéo trượt, bảng thuộc tính Bottom Sheet), mặc định **giao diện Sáng & Tiếng Anh**, cùng **Favicon trên tab trình duyệt tự đổi theo Dark/Light Mode**.

- **Thực thi SQL đa Engine ngay trên trình duyệt (WebAssembly)**
  - Chạy trực tiếp **PostgreSQL 16** (`PGlite` lưu bền vững trên IndexedDB), **SQLite** (`sql.js` hỗ trợ nhập/xuất file `.sqlite`/`.db`), và **DuckDB-WASM** (phân tích dữ liệu OLAP, nạp CSV/JSON) mà không cần cài đặt Database trên máy.
  - Tự động cô lập dữ liệu giữa từng dự án và từng engine khi chuyển đổi.

- **Không gian làm việc hiện đại & Bảng vẽ ERD trực quan**
  - Trang quản lý dự án hỗ trợ **Gần đây**, **Mẫu có sẵn**, **Bản nháp**, **Cloud & Chia sẻ**, **Gắn sao** và **Thùng rác**, hiển thị **ảnh thu nhỏ Mini-ERD (SVG)**, chế độ xem Lưới/Danh sách, tìm kiếm và đổi tên trực tiếp.
  - **26 mẫu cơ sở dữ liệu chuẩn thực tế** thuộc 8 lĩnh vực (*Thương mại điện tử, Giáo dục, Y tế, SaaS & Dev, Tài chính, Vận tải, Truyền thông, Khách sạn & F&B*), tạo dự án chỉ với 1 lần nhấn.
  - Bảng vẽ `@xyflow/react` hỗ trợ kéo thả bảng, liên kết khóa ngoại crow's-foot, Khung nhóm (Domain Frame), Ghi chú (Sticky Note), tự động dàn trang (`dagre`), Hoàn tác/Làm lại (`zundo`) và **Menu ứng dụng** gọn gàng ở góc trên bên trái (`Tệp / Chỉnh sửa / Hiển thị / Đối tượng / Cơ sở dữ liệu`).
  - **Ghi nhớ trạng thái khi tải lại trang**: tự động khôi phục tab đang mở, trạng thái đóng/mở thanh bên & bảng dưới, cũng như mức zoom và vị trí khung nhìn ERD của từng dự án.

- **SQL Playground, Trình xem dữ liệu & Tạo dữ liệu mẫu thông minh**
  - **Trình soạn thảo SQL (CodeMirror 6)** có tô màu cú pháp theo từng hệ quản trị, gợi ý tên bảng/cột tự động, tự định dạng SQL (tùy chọn tự format khi nhấn `Ctrl+S`), tùy chỉnh phông chữ (*Fira Code*, *JetBrains Mono*...), độ rộng Tab, chạy nhiều câu lệnh cùng lúc, Lưu truy vấn và Lịch sử chạy.
  - **Phân tích `EXPLAIN` trực quan**: cảnh báo truy vấn quét toàn bảng (`Seq Scan`) và gợi ý tạo Index nhanh chỉ với 1 cú nhấp chuột.
  - **Trình xem & sửa dữ liệu bảng (Data Explorer)**: xem bảng, nhấp đúp ô để cập nhật (`UPDATE`), thêm/xóa dòng (hỗ trợ cả khóa chính phức hợp), tìm kiếm và xuất CSV/JSON.
  - **Tạo dữ liệu mẫu (Smart Seeder)**: sinh 10 đến 10.000+ dòng dữ liệu tiếng Việt/tiếng Anh tự nhiên theo đúng thứ tự khóa ngoại (topological sort) hoàn toàn offline qua `@faker-js/faker`, hỗ trợ thêm chế độ tạo theo ngữ cảnh bằng khóa API Gemini/OpenAI.

- **Kiểm toán Schema, Quản lý phiên bản & Xuất đa định dạng**
  - **Kiểm toán Schema (Schema Guard)**: phát hiện bảng thiếu khóa chính, lệch kiểu dữ liệu khóa ngoại, quan hệ `N-N` (hỗ trợ nút sửa nhanh tạo bảng trung gian), khóa ngoại chưa đánh chỉ mục và chạy thử DDL trên WASM trước khi xuất.
  - **Lịch sử phiên bản & So sánh Schema (Diff)**: lưu mốc phiên bản, xem thay đổi bảng/cột trực quan và khôi phục phiên bản cũ bất cứ lúc nào.
  - **Xuất mã nguồn & Xuất ảnh sơ đồ**: xuất sang **PostgreSQL**, **MySQL 8**, **SQL Server (T-SQL)**, **SQLite**, **Prisma**, **Drizzle**, **TypeScript**, **DBML**, xuất **SQL Data Dump** (kèm dữ liệu), và xuất ảnh sơ đồ **PNG / SVG** sắc nét theo toàn bộ kích thước thực tế (không bị cắt bởi mức zoom hay bảng điều khiển đang mở).

- **Cộng tác thời gian thực & Đồng bộ Cloud**
  - Hỗ trợ đăng nhập **Email/Mật khẩu**, **Google OAuth2** và **GitHub OAuth2**, tùy chọn ảnh đại diện cá nhân.
  - Cộng tác trực tuyến qua **Socket.io**: hiển thị người đang xem, con trỏ chuột nhiều người mượt mà, đồng bộ thao tác ERD tức thì, bình luận ghim theo bảng, chia sẻ liên kết (`/?share=<token>`) và phân quyền rõ ràng (`Chủ sở hữu` / `Chỉnh sửa` / `Chỉ xem`).

- **Song ngữ & Tùy biến giao diện**
  - Chuyển đổi tức thì **Tiếng Việt (`VI`)** và **Tiếng Anh (`EN`)**, chế độ **Tối / Sáng / Theo hệ thống**, 6 màu nhấn, bảng tìm kiếm nhanh (`Ctrl+K`) và bảng phím tắt (`?`).

---

### Công nghệ sử dụng

| Tầng hệ thống | Công nghệ chính |
| --- | --- |
| **Frontend** | React 19, TypeScript 5, Vite 7, Tailwind CSS v4, Zustand + Zundo, i18next |
| **ERD & Trình soạn thảo** | `@xyflow/react`, `@dagrejs/dagre`, CodeMirror 6, `html-to-image`, `lucide-react` |
| **SQL trên trình duyệt** | `@electric-sql/pglite` (PostgreSQL 16), `sql.js` (SQLite), `@duckdb/duckdb-wasm`, `idb-keyval` |
| **Backend & Thời gian thực** | Fastify 5, Socket.io 4, Prisma ORM 6, PostgreSQL 16, Zod, JWT + OAuth2 |
| **Kiểm thử & Triển khai** | Vitest, ESLint 9, Prettier, Docker Compose, Nginx, GitHub Actions CI |

---

### Cấu trúc thư mục

Xem chi tiết cấu trúc thư mục đầy đủ ở phần [Project Structure](#project-structure) phía trên:
- `packages/shared/` — Định nghĩa kiểu dữ liệu TypeScript và schema kiểm định Zod dùng chung giữa Frontend và Backend.
- `apps/web/` — Ứng dụng Studio phía trình duyệt (Dashboard, ERD Canvas, 3 Engine WASM, SQL Playground, Data Explorer, Smart Seeder, Linter, Exporter, Cài đặt, Song ngữ EN/VI).
- `apps/api/` — Máy chủ API Fastify 5 + Prisma ORM + xác thực OAuth2 + cổng Socket.io cho cộng tác thời gian thực.
- `Dockerfile`, `render.yaml`, `docker/` & `docker-compose.yml` — Cấu hình triển khai 1 dịch vụ lên Render/Railway hoặc chạy Docker Compose (PostgreSQL 16 + API + Nginx).
- `.github/workflows/ci.yml` — Luồng CI tự động kiểm tra Lint, Typecheck, Test và Build.

---

### Hướng dẫn chạy nhanh

#### Cách 1: Chạy bằng Docker Compose (Khuyên dùng)

Khởi chạy trọn bộ **PostgreSQL 16 + Fastify API + Nginx Web** chỉ bằng một lệnh:

```bash
# Tùy chọn: sao chép file môi trường nếu muốn đổi cổng hoặc cấu hình OAuth2
cp .env.docker.example .env

# Build và khởi động toàn bộ 3 container
docker compose up -d --build
```

Mở trình duyệt tại **http://localhost:8080**.  
Để dừng hệ thống:

```bash
docker compose down
```

#### Cách 2: Chạy trực tiếp trên máy (Local Development)

**Yêu cầu:** Node.js >= 20 (đã kiểm thử trên Node 22) và npm >= 10.

```bash
# 1. Cài đặt các gói phụ thuộc và sinh Prisma Client
npm install
npm run prisma:generate --workspace=@tupleloom/api

# 2. (Tùy chọn) Cấu hình môi trường Backend
# Để trống DATABASE_URL nếu muốn chạy nhanh không cần cài PostgreSQL (lưu JSON cục bộ),
# hoặc sao chép file mẫu và cấu hình chuỗi kết nối PostgreSQL:
cp apps/api/.env.example apps/api/.env
# npm run prisma:push --workspace=@tupleloom/api
```

Mở 2 cửa sổ terminal tại thư mục gốc:

```bash
# Terminal 1 — Máy chủ Fastify API + Socket.io (cổng 4000)
npm run dev:api

# Terminal 2 — Giao diện Studio Vite (cổng 5173)
npm run dev
```

Truy cập **http://localhost:5173**.

---

### Kiểm thử & Build

```bash
npm run lint        # Kiểm tra chuẩn mã nguồn ESLint toàn monorepo
npm run typecheck   # Kiểm tra kiểu TypeScript (shared, web, api)
npm run test        # Chạy bộ kiểm thử tự động Vitest
npm run build       # Build bản production cho cả 3 workspace
```

---

### Giấy phép

MIT
