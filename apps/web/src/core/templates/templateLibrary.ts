/**
 * Curated library of production-grade SQL DDL schemas across common software domains.
 * Every template includes clean PKs, FKs, constraints, and FK indexes so it passes
 * TupleLoom's Schema Linter and PostgreSQL / SQLite / DuckDB WASM engines cleanly.
 */

export interface TemplateDdlSpec {
  id: string;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  category: TemplateCategory;
  accentColor: string;
  keywords: RegExp;
  ddl: string;
}

export type TemplateCategory =
  | 'commerce'
  | 'education'
  | 'healthcare'
  | 'business'
  | 'hospitality'
  | 'entertainment'
  | 'finance'
  | 'logistics';

export const TEMPLATE_CATEGORIES: {
  id: TemplateCategory;
  labelVi: string;
  labelEn: string;
}[] = [
  { id: 'commerce', labelVi: 'Thương mại & F&B', labelEn: 'Commerce & F&B' },
  { id: 'education', labelVi: 'Giáo dục', labelEn: 'Education' },
  { id: 'healthcare', labelVi: 'Y tế & Sức khỏe', labelEn: 'Healthcare' },
  { id: 'business', labelVi: 'Doanh nghiệp & SaaS', labelEn: 'Business & SaaS' },
  { id: 'hospitality', labelVi: 'Du lịch & Khách sạn', labelEn: 'Travel & Hotel' },
  { id: 'entertainment', labelVi: 'Giải trí & MXH', labelEn: 'Media & Social' },
  { id: 'finance', labelVi: 'Tài chính', labelEn: 'Finance' },
  { id: 'logistics', labelVi: 'Vận tải & BĐS', labelEn: 'Logistics & Rental' },
];

export const EXTRA_TEMPLATE_SPECS: TemplateDdlSpec[] = [
  // ── COMMERCE & F&B ──────────────────────────────────────────────────────────
  {
    id: 'tpl_pos_cafe',
    nameVi: 'Quán Cà phê & Trà sữa (POS)',
    nameEn: 'Cafe & Milk Tea POS',
    descVi: 'Chi nhánh, danh mục đồ uống, thực đơn, bàn phục vụ, đơn hàng & thanh toán.',
    descEn: 'Branches, drink categories, menu items, tables, POS orders, and payments.',
    category: 'commerce',
    accentColor: '#f59e0b',
    keywords: /(cà phê|cafe|coffee|trà sữa|milk tea|pos|đồ uống|quán nước)/i,
    ddl: `
CREATE TABLE branches (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  address TEXT NOT NULL,
  phone VARCHAR(24) NOT NULL
);
CREATE TABLE menu_categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  display_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE menu_items (
  id SERIAL PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES menu_categories(id),
  name VARCHAR(140) NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE dining_tables (
  id SERIAL PRIMARY KEY,
  branch_id INTEGER NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  table_code VARCHAR(20) NOT NULL,
  seats INTEGER NOT NULL DEFAULT 4,
  status VARCHAR(24) NOT NULL DEFAULT 'available'
);
CREATE TABLE pos_orders (
  id UUID PRIMARY KEY,
  branch_id INTEGER NOT NULL REFERENCES branches(id),
  table_id INTEGER REFERENCES dining_tables(id),
  order_code VARCHAR(32) NOT NULL UNIQUE,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE pos_order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES pos_orders(id) ON DELETE CASCADE,
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
  size VARCHAR(16) NOT NULL DEFAULT 'M',
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price DECIMAL(10, 2) NOT NULL
);
CREATE INDEX idx_menu_items_category ON menu_items (category_id);
CREATE INDEX idx_dining_tables_branch ON dining_tables (branch_id);
CREATE INDEX idx_pos_orders_branch ON pos_orders (branch_id);
CREATE INDEX idx_pos_orders_table ON pos_orders (table_id);
CREATE INDEX idx_pos_order_items_order ON pos_order_items (order_id);
CREATE INDEX idx_pos_order_items_item ON pos_order_items (menu_item_id);
`,
  },
  {
    id: 'tpl_inventory',
    nameVi: 'Quản lý Kho & Nhà cung cấp',
    nameEn: 'Warehouse & Inventory',
    descVi: 'Kho hàng, nhà cung cấp, sản phẩm, phiếu nhập mua và nhật ký xuất nhập tồn.',
    descEn: 'Warehouses, suppliers, SKUs, purchase orders, and stock movement ledger.',
    category: 'commerce',
    accentColor: '#ea580c',
    keywords: /(kho|tồn kho|nhà cung cấp|warehouse|inventory|stock|supplier|nhập xuất)/i,
    ddl: `
CREATE TABLE warehouses (
  id SERIAL PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  location TEXT NOT NULL
);
CREATE TABLE suppliers (
  id UUID PRIMARY KEY,
  name VARCHAR(140) NOT NULL,
  contact_name VARCHAR(100),
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(24) NOT NULL
);
CREATE TABLE products (
  id UUID PRIMARY KEY,
  supplier_id UUID NOT NULL REFERENCES suppliers(id),
  sku VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  unit_cost DECIMAL(12, 2) NOT NULL,
  reorder_level INTEGER NOT NULL DEFAULT 10
);
CREATE TABLE purchase_orders (
  id UUID PRIMARY KEY,
  supplier_id UUID NOT NULL REFERENCES suppliers(id),
  warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
  status VARCHAR(24) NOT NULL DEFAULT 'draft',
  total_cost DECIMAL(12, 2) NOT NULL DEFAULT 0,
  ordered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE stock_movements (
  id BIGSERIAL PRIMARY KEY,
  warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
  product_id UUID NOT NULL REFERENCES products(id),
  movement_type VARCHAR(16) NOT NULL,
  quantity INTEGER NOT NULL,
  note TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_products_supplier ON products (supplier_id);
CREATE INDEX idx_po_supplier ON purchase_orders (supplier_id);
CREATE INDEX idx_po_warehouse ON purchase_orders (warehouse_id);
CREATE INDEX idx_stock_warehouse ON stock_movements (warehouse_id);
CREATE INDEX idx_stock_product ON stock_movements (product_id);
`,
  },

  // ── EDUCATION ───────────────────────────────────────────────────────────────
  {
    id: 'tpl_library',
    nameVi: 'Quản lý Thư viện (Library)',
    nameEn: 'Library Management',
    descVi: 'Thể loại, tác giả, đầu sách, độc giả, phiếu mượn & chi tiết mượn trả.',
    descEn: 'Book categories, authors, catalog books, readers, loans, and return items.',
    category: 'education',
    accentColor: '#14b8a6',
    keywords: /(thư viện|mượn sách|độc giả|library|book|reader|loan)/i,
    ddl: `
CREATE TABLE categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE
);
CREATE TABLE authors (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  country VARCHAR(80)
);
CREATE TABLE books (
  id SERIAL PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  author_id INTEGER NOT NULL REFERENCES authors(id),
  isbn VARCHAR(32) NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  publish_year INTEGER,
  quantity INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE readers (
  id UUID PRIMARY KEY,
  card_number VARCHAR(24) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(24),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE loans (
  id UUID PRIMARY KEY,
  reader_id UUID NOT NULL REFERENCES readers(id) ON DELETE CASCADE,
  borrow_date DATE NOT NULL,
  due_date DATE NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'borrowing'
);
CREATE TABLE loan_items (
  id BIGSERIAL PRIMARY KEY,
  loan_id UUID NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id),
  returned_at DATE,
  fine_amount DECIMAL(10, 2) NOT NULL DEFAULT 0
);
CREATE INDEX idx_books_category ON books (category_id);
CREATE INDEX idx_books_author ON books (author_id);
CREATE INDEX idx_loans_reader ON loans (reader_id);
CREATE INDEX idx_loan_items_loan ON loan_items (loan_id);
CREATE INDEX idx_loan_items_book ON loan_items (book_id);
`,
  },
  {
    id: 'tpl_lms',
    nameVi: 'Học trực tuyến (E-Learning / LMS)',
    nameEn: 'Online Learning (LMS)',
    descVi: 'Người dùng, khóa học, chương bài giảng, đăng ký học & tiến độ hoàn thành.',
    descEn: 'Instructors, students, courses, modules, lessons, enrollments, and progress.',
    category: 'education',
    accentColor: '#3b82f6',
    keywords: /(e-learning|lms|khóa học|học trực tuyến|udemy|coursera|bài giảng|lesson)/i,
    ddl: `
CREATE TABLE users (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  role VARCHAR(24) NOT NULL DEFAULT 'student',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE courses (
  id UUID PRIMARY KEY,
  instructor_id UUID NOT NULL REFERENCES users(id),
  slug VARCHAR(120) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  price DECIMAL(10, 2) NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE modules (
  id SERIAL PRIMARY KEY,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE lessons (
  id SERIAL PRIMARY KEY,
  module_id INTEGER NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  video_url TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE enrollments (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  progress_percent INTEGER NOT NULL DEFAULT 0,
  enrolled_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE lesson_completions (
  id BIGSERIAL PRIMARY KEY,
  enrollment_id UUID NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  completed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_courses_instructor ON courses (instructor_id);
CREATE INDEX idx_modules_course ON modules (course_id);
CREATE INDEX idx_lessons_module ON lessons (module_id);
CREATE INDEX idx_enrollments_user ON enrollments (user_id);
CREATE INDEX idx_enrollments_course ON enrollments (course_id);
CREATE INDEX idx_completions_enrollment ON lesson_completions (enrollment_id);
CREATE INDEX idx_completions_lesson ON lesson_completions (lesson_id);
`,
  },

  // ── HEALTHCARE ──────────────────────────────────────────────────────────────
  {
    id: 'tpl_hospital',
    nameVi: 'Bệnh viện & Nhà thuốc (Hospital)',
    nameEn: 'Hospital & Pharmacy',
    descVi: 'Chuyên khoa, bác sĩ, bệnh nhân, hồ sơ bệnh án, thuốc & kê đơn điều trị.',
    descEn: 'Departments, doctors, patients, medical records, medicines, and prescriptions.',
    category: 'healthcare',
    accentColor: '#0ea5e9',
    keywords: /(bệnh viện|bệnh án|nhà thuốc|đơn thuốc|bác sĩ|hospital|pharmacy|doctor|medicine)/i,
    ddl: `
CREATE TABLE departments (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  floor INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE doctors (
  id UUID PRIMARY KEY,
  department_id INTEGER NOT NULL REFERENCES departments(id),
  full_name VARCHAR(120) NOT NULL,
  license_no VARCHAR(40) NOT NULL UNIQUE,
  phone VARCHAR(24)
);
CREATE TABLE patients (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  gender VARCHAR(16) NOT NULL,
  birth_date DATE NOT NULL,
  phone VARCHAR(24) NOT NULL,
  insurance_code VARCHAR(40) UNIQUE
);
CREATE TABLE medical_records (
  id UUID PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES doctors(id),
  diagnosis TEXT NOT NULL,
  visit_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE medicines (
  id SERIAL PRIMARY KEY,
  sku VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  stock_qty INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE prescriptions (
  id BIGSERIAL PRIMARY KEY,
  record_id UUID NOT NULL REFERENCES medical_records(id) ON DELETE CASCADE,
  medicine_id INTEGER NOT NULL REFERENCES medicines(id),
  dosage VARCHAR(120) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX idx_doctors_department ON doctors (department_id);
CREATE INDEX idx_records_patient ON medical_records (patient_id);
CREATE INDEX idx_records_doctor ON medical_records (doctor_id);
CREATE INDEX idx_prescriptions_record ON prescriptions (record_id);
CREATE INDEX idx_prescriptions_medicine ON prescriptions (medicine_id);
`,
  },
  {
    id: 'tpl_gym',
    nameVi: 'Phòng Gym & Fitness',
    nameEn: 'Gym & Fitness Club',
    descVi: 'Gói tập, hội viên, huấn luyện viên PT, thẻ tập, lớp nhóm & lịch đặt.',
    descEn: 'Membership plans, members, trainers, active subscriptions, classes, and bookings.',
    category: 'healthcare',
    accentColor: '#22c55e',
    keywords: /(gym|fitness|thể hình|hội viên|huấn luyện viên|yoga|pt|tập luyện)/i,
    ddl: `
CREATE TABLE membership_plans (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  duration_days INTEGER NOT NULL,
  price DECIMAL(10, 2) NOT NULL
);
CREATE TABLE members (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(24) NOT NULL,
  joined_at DATE NOT NULL
);
CREATE TABLE trainers (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  specialty VARCHAR(100) NOT NULL,
  hourly_rate DECIMAL(10, 2) NOT NULL
);
CREATE TABLE member_subscriptions (
  id UUID PRIMARY KEY,
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  plan_id INTEGER NOT NULL REFERENCES membership_plans(id),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active'
);
CREATE TABLE fitness_classes (
  id SERIAL PRIMARY KEY,
  trainer_id UUID NOT NULL REFERENCES trainers(id),
  title VARCHAR(120) NOT NULL,
  scheduled_at TIMESTAMP NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 20
);
CREATE TABLE class_bookings (
  id BIGSERIAL PRIMARY KEY,
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES fitness_classes(id) ON DELETE CASCADE,
  booked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_subs_member ON member_subscriptions (member_id);
CREATE INDEX idx_subs_plan ON member_subscriptions (plan_id);
CREATE INDEX idx_classes_trainer ON fitness_classes (trainer_id);
CREATE INDEX idx_bookings_member ON class_bookings (member_id);
CREATE INDEX idx_bookings_class ON class_bookings (class_id);
`,
  },

  // ── BUSINESS & SAAS ─────────────────────────────────────────────────────────
  {
    id: 'tpl_hrm',
    nameVi: 'Quản lý Nhân sự & Chấm công (HRM)',
    nameEn: 'HR & Payroll Management',
    descVi: 'Phòng ban, chức vụ, nhân viên, chấm công hằng ngày, đơn nghỉ phép & bảng lương.',
    descEn: 'Departments, positions, employees, daily attendance, leave requests, and payroll.',
    category: 'business',
    accentColor: '#6366f1',
    keywords: /(nhân sự|chấm công|bảng lương|nhân viên|hrm|payroll|employee|attendance|phòng ban)/i,
    ddl: `
CREATE TABLE departments (
  id SERIAL PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL
);
CREATE TABLE positions (
  id SERIAL PRIMARY KEY,
  title VARCHAR(120) NOT NULL UNIQUE,
  base_salary DECIMAL(12, 2) NOT NULL
);
CREATE TABLE employees (
  id UUID PRIMARY KEY,
  department_id INTEGER NOT NULL REFERENCES departments(id),
  position_id INTEGER NOT NULL REFERENCES positions(id),
  employee_code VARCHAR(24) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  hired_date DATE NOT NULL
);
CREATE TABLE attendances (
  id BIGSERIAL PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  work_date DATE NOT NULL,
  check_in TIMESTAMP,
  check_out TIMESTAMP,
  status VARCHAR(24) NOT NULL DEFAULT 'present'
);
CREATE TABLE leave_requests (
  id UUID PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending'
);
CREATE TABLE payrolls (
  id UUID PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  pay_month VARCHAR(7) NOT NULL,
  bonus DECIMAL(12, 2) NOT NULL DEFAULT 0,
  deductions DECIMAL(12, 2) NOT NULL DEFAULT 0,
  net_salary DECIMAL(12, 2) NOT NULL
);
CREATE INDEX idx_employees_dept ON employees (department_id);
CREATE INDEX idx_employees_pos ON employees (position_id);
CREATE INDEX idx_attendances_emp ON attendances (employee_id);
CREATE INDEX idx_leaves_emp ON leave_requests (employee_id);
CREATE INDEX idx_payrolls_emp ON payrolls (employee_id);
`,
  },
  {
    id: 'tpl_crm',
    nameVi: 'Quản lý Khách hàng (CRM Sales)',
    nameEn: 'Sales CRM Pipeline',
    descVi: 'Nhân viên kinh doanh, công ty đối tác, liên hệ, cơ hội bán hàng & hoạt động chăm sóc.',
    descEn: 'Sales reps, companies, contacts, pipeline deals, and customer activities.',
    category: 'business',
    accentColor: '#ec4899',
    keywords: /(crm|khách hàng|sales|kinh doanh|pipeline|deal|lead|đối tác)/i,
    ddl: `
CREATE TABLE sales_reps (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  region VARCHAR(64)
);
CREATE TABLE companies (
  id UUID PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  industry VARCHAR(80),
  website TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE contacts (
  id UUID PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(24),
  job_title VARCHAR(80)
);
CREATE TABLE deals (
  id UUID PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES sales_reps(id),
  title VARCHAR(180) NOT NULL,
  stage VARCHAR(32) NOT NULL DEFAULT 'qualified',
  value_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
  expected_close DATE
);
CREATE TABLE activities (
  id BIGSERIAL PRIMARY KEY,
  deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES sales_reps(id),
  activity_type VARCHAR(24) NOT NULL,
  summary TEXT NOT NULL,
  due_at TIMESTAMP
);
CREATE INDEX idx_contacts_company ON contacts (company_id);
CREATE INDEX idx_deals_company ON deals (company_id);
CREATE INDEX idx_deals_owner ON deals (owner_id);
CREATE INDEX idx_activities_deal ON activities (deal_id);
CREATE INDEX idx_activities_owner ON activities (owner_id);
`,
  },
  {
    id: 'tpl_project_mgmt',
    nameVi: 'Quản lý Công việc & Kanban (Jira)',
    nameEn: 'Project & Kanban Tracker',
    descVi: 'Thành viên, dự án, sprint, công việc (task), nhãn ưu tiên & bình luận trao đổi.',
    descEn: 'Users, projects, sprints, tasks, labels, and task discussion comments.',
    category: 'business',
    accentColor: '#a855f7',
    keywords: /(kanban|jira|trello|task|công việc|quản lý dự án|sprint|issue tracker)/i,
    ddl: `
CREATE TABLE users (
  id UUID PRIMARY KEY,
  display_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  avatar_url TEXT
);
CREATE TABLE projects (
  id UUID PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES users(id),
  key_code VARCHAR(16) NOT NULL UNIQUE,
  name VARCHAR(140) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE sprints (
  id SERIAL PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'planned'
);
CREATE TABLE tasks (
  id UUID PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  sprint_id INTEGER REFERENCES sprints(id),
  assignee_id UUID REFERENCES users(id),
  title VARCHAR(200) NOT NULL,
  priority VARCHAR(16) NOT NULL DEFAULT 'medium',
  status VARCHAR(24) NOT NULL DEFAULT 'todo',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE task_comments (
  id BIGSERIAL PRIMARY KEY,
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_projects_owner ON projects (owner_id);
CREATE INDEX idx_sprints_project ON sprints (project_id);
CREATE INDEX idx_tasks_project ON tasks (project_id);
CREATE INDEX idx_tasks_sprint ON tasks (sprint_id);
CREATE INDEX idx_tasks_assignee ON tasks (assignee_id);
CREATE INDEX idx_task_comments_task ON task_comments (task_id);
CREATE INDEX idx_task_comments_author ON task_comments (author_id);
`,
  },
  {
    id: 'tpl_support_desk',
    nameVi: 'Chăm sóc Khách hàng (Helpdesk)',
    nameEn: 'Customer Support Helpdesk',
    descVi: 'Khách hàng, nhân viên hỗ trợ, phiếu yêu cầu (ticket), tin nhắn phản hồi & đánh giá.',
    descEn: 'Customers, support agents, tickets, conversation threads, and SLA ratings.',
    category: 'business',
    accentColor: '#06b6d4',
    keywords: /(helpdesk|support|ticket|chăm sóc khách hàng|hỗ trợ|khiếu nại|cskh)/i,
    ddl: `
CREATE TABLE customers (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  company_name VARCHAR(120)
);
CREATE TABLE support_agents (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  team VARCHAR(64) NOT NULL DEFAULT 'general'
);
CREATE TABLE tickets (
  id UUID PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  agent_id UUID REFERENCES support_agents(id),
  subject VARCHAR(200) NOT NULL,
  priority VARCHAR(16) NOT NULL DEFAULT 'normal',
  status VARCHAR(24) NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE ticket_messages (
  id BIGSERIAL PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  sender_type VARCHAR(16) NOT NULL,
  message TEXT NOT NULL,
  sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE ticket_ratings (
  id SERIAL PRIMARY KEY,
  ticket_id UUID NOT NULL UNIQUE REFERENCES tickets(id) ON DELETE CASCADE,
  score SMALLINT NOT NULL,
  feedback TEXT
);
CREATE INDEX idx_tickets_customer ON tickets (customer_id);
CREATE INDEX idx_tickets_agent ON tickets (agent_id);
CREATE INDEX idx_ticket_messages_ticket ON ticket_messages (ticket_id);
`,
  },

  // ── HOSPITALITY & TRAVEL ────────────────────────────────────────────────────
  {
    id: 'tpl_hotel',
    nameVi: 'Quản lý Khách sạn & Đặt phòng',
    nameEn: 'Hotel Booking & PMS',
    descVi: 'Hạng phòng, danh sách phòng, khách lưu trú, đơn đặt phòng, dịch vụ & thanh toán.',
    descEn: 'Room types, rooms, guests, reservations, add-on services, and payments.',
    category: 'hospitality',
    accentColor: '#10b981',
    keywords: /(khách sạn|đặt phòng|resort|homestay|hotel|booking|room|lưu trú)/i,
    ddl: `
CREATE TABLE room_types (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  nightly_rate DECIMAL(12, 2) NOT NULL,
  max_guests INTEGER NOT NULL DEFAULT 2
);
CREATE TABLE rooms (
  id SERIAL PRIMARY KEY,
  room_type_id INTEGER NOT NULL REFERENCES room_types(id),
  room_number VARCHAR(16) NOT NULL UNIQUE,
  floor INTEGER NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'available'
);
CREATE TABLE guests (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(24) NOT NULL,
  id_card_no VARCHAR(32)
);
CREATE TABLE bookings (
  id UUID PRIMARY KEY,
  guest_id UUID NOT NULL REFERENCES guests(id),
  room_id INTEGER NOT NULL REFERENCES rooms(id),
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'confirmed',
  total_price DECIMAL(12, 2) NOT NULL
);
CREATE TABLE payments (
  id UUID PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  method VARCHAR(24) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  paid_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_rooms_type ON rooms (room_type_id);
CREATE INDEX idx_bookings_guest ON bookings (guest_id);
CREATE INDEX idx_bookings_room ON bookings (room_id);
CREATE INDEX idx_payments_booking ON payments (booking_id);
`,
  },
  {
    id: 'tpl_food_delivery',
    nameVi: 'Đặt đồ ăn & Giao hàng (Food App)',
    nameEn: 'Food Delivery Platform',
    descVi: 'Khách hàng, nhà hàng, món ăn, tài xế giao hàng, đơn đặt & chi tiết món.',
    descEn: 'Customers, restaurants, menus, couriers, delivery orders, and order items.',
    category: 'hospitality',
    accentColor: '#f97316',
    keywords: /(đồ ăn|giao đồ ăn|nhà hàng|grabfood|shopeefood|food delivery|restaurant|tài xế)/i,
    ddl: `
CREATE TABLE customers (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(24) NOT NULL UNIQUE,
  address TEXT NOT NULL
);
CREATE TABLE restaurants (
  id UUID PRIMARY KEY,
  name VARCHAR(140) NOT NULL,
  cuisine VARCHAR(64) NOT NULL,
  address TEXT NOT NULL,
  rating DECIMAL(3, 2) NOT NULL DEFAULT 5
);
CREATE TABLE menu_items (
  id SERIAL PRIMARY KEY,
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name VARCHAR(140) NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE drivers (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(24) NOT NULL UNIQUE,
  vehicle_plate VARCHAR(24) NOT NULL,
  is_online BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE food_orders (
  id UUID PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES customers(id),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id),
  driver_id UUID REFERENCES drivers(id),
  status VARCHAR(24) NOT NULL DEFAULT 'placed',
  delivery_fee DECIMAL(10, 2) NOT NULL DEFAULT 0,
  total_amount DECIMAL(12, 2) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE food_order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES food_orders(id) ON DELETE CASCADE,
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price DECIMAL(10, 2) NOT NULL
);
CREATE INDEX idx_menu_restaurant ON menu_items (restaurant_id);
CREATE INDEX idx_food_orders_customer ON food_orders (customer_id);
CREATE INDEX idx_food_orders_restaurant ON food_orders (restaurant_id);
CREATE INDEX idx_food_orders_driver ON food_orders (driver_id);
CREATE INDEX idx_food_items_order ON food_order_items (order_id);
CREATE INDEX idx_food_items_menu ON food_order_items (menu_item_id);
`,
  },
  {
    id: 'tpl_flight_booking',
    nameVi: 'Đặt vé Máy bay (Airline Booking)',
    nameEn: 'Airline & Flight Booking',
    descVi: 'Sân bay, hãng bay, chuyến bay, hành khách, đơn đặt chỗ & vé điện tử.',
    descEn: 'Airports, airlines, flights, passengers, reservations, and e-tickets.',
    category: 'hospitality',
    accentColor: '#38bdf8',
    keywords: /(máy bay|vé máy bay|chuyến bay|sân bay|hàng không|airline|flight|airport|ticket)/i,
    ddl: `
CREATE TABLE airports (
  id SERIAL PRIMARY KEY,
  iata_code VARCHAR(8) NOT NULL UNIQUE,
  name VARCHAR(140) NOT NULL,
  city VARCHAR(100) NOT NULL
);
CREATE TABLE airlines (
  id SERIAL PRIMARY KEY,
  code VARCHAR(8) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL
);
CREATE TABLE flights (
  id UUID PRIMARY KEY,
  airline_id INTEGER NOT NULL REFERENCES airlines(id),
  origin_airport_id INTEGER NOT NULL REFERENCES airports(id),
  destination_airport_id INTEGER NOT NULL REFERENCES airports(id),
  flight_number VARCHAR(20) NOT NULL,
  departure_time TIMESTAMP NOT NULL,
  arrival_time TIMESTAMP NOT NULL,
  base_fare DECIMAL(12, 2) NOT NULL
);
CREATE TABLE passengers (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  passport_no VARCHAR(32) NOT NULL UNIQUE
);
CREATE TABLE bookings (
  id UUID PRIMARY KEY,
  passenger_id UUID NOT NULL REFERENCES passengers(id),
  flight_id UUID NOT NULL REFERENCES flights(id),
  pnr_code VARCHAR(12) NOT NULL UNIQUE,
  seat_no VARCHAR(8) NOT NULL,
  cabin_class VARCHAR(24) NOT NULL DEFAULT 'economy',
  status VARCHAR(24) NOT NULL DEFAULT 'confirmed',
  booked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_flights_airline ON flights (airline_id);
CREATE INDEX idx_flights_origin ON flights (origin_airport_id);
CREATE INDEX idx_flights_dest ON flights (destination_airport_id);
CREATE INDEX idx_bookings_passenger ON bookings (passenger_id);
CREATE INDEX idx_bookings_flight ON bookings (flight_id);
`,
  },

  // ── ENTERTAINMENT & SOCIAL ──────────────────────────────────────────────────
  {
    id: 'tpl_cinema',
    nameVi: 'Đặt vé Rạp chiếu phim (Cinema)',
    nameEn: 'Cinema Ticket Booking',
    descVi: 'Cụm rạp, phòng chiếu, phim, suất chiếu, khách hàng & đơn đặt vé ghế ngồi.',
    descEn: 'Cinemas, halls, movies, showtimes, customers, and seat ticket bookings.',
    category: 'entertainment',
    accentColor: '#e11d48',
    keywords: /(rạp chiếu phim|xem phim|vé phim|cgv|cinema|movie|showtime|suất chiếu)/i,
    ddl: `
CREATE TABLE cinemas (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  city VARCHAR(80) NOT NULL,
  address TEXT NOT NULL
);
CREATE TABLE halls (
  id SERIAL PRIMARY KEY,
  cinema_id INTEGER NOT NULL REFERENCES cinemas(id) ON DELETE CASCADE,
  name VARCHAR(60) NOT NULL,
  seat_capacity INTEGER NOT NULL DEFAULT 100
);
CREATE TABLE movies (
  id SERIAL PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  genre VARCHAR(64) NOT NULL,
  duration_minutes INTEGER NOT NULL,
  release_date DATE
);
CREATE TABLE showtimes (
  id UUID PRIMARY KEY,
  hall_id INTEGER NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
  movie_id INTEGER NOT NULL REFERENCES movies(id),
  starts_at TIMESTAMP NOT NULL,
  ticket_price DECIMAL(10, 2) NOT NULL
);
CREATE TABLE customers (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(24)
);
CREATE TABLE tickets (
  id UUID PRIMARY KEY,
  showtime_id UUID NOT NULL REFERENCES showtimes(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id),
  seat_label VARCHAR(10) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'paid',
  purchased_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_halls_cinema ON halls (cinema_id);
CREATE INDEX idx_showtimes_hall ON showtimes (hall_id);
CREATE INDEX idx_showtimes_movie ON showtimes (movie_id);
CREATE INDEX idx_tickets_showtime ON tickets (showtime_id);
CREATE INDEX idx_tickets_customer ON tickets (customer_id);
`,
  },
  {
    id: 'tpl_social',
    nameVi: 'Mạng xã hội (Social Network)',
    nameEn: 'Social Media Platform',
    descVi: 'Hồ sơ người dùng, bài đăng, bình luận, lượt thích, theo dõi & tin nhắn trực tiếp.',
    descEn: 'User profiles, posts, comments, likes, follower graph, and direct messages.',
    category: 'entertainment',
    accentColor: '#ec4899',
    keywords: /(mạng xã hội|social|facebook|instagram|twitter|bài đăng|follow|comment|chat)/i,
    ddl: `
CREATE TABLE users (
  id UUID PRIMARY KEY,
  username VARCHAR(48) NOT NULL UNIQUE,
  display_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  bio TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE posts (
  id UUID PRIMARY KEY,
  author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  media_url TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE comments (
  id BIGSERIAL PRIMARY KEY,
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE post_likes (
  id BIGSERIAL PRIMARY KEY,
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE follows (
  id BIGSERIAL PRIMARY KEY,
  follower_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_posts_author ON posts (author_id);
CREATE INDEX idx_comments_post ON comments (post_id);
CREATE INDEX idx_comments_author ON comments (author_id);
CREATE INDEX idx_likes_post ON post_likes (post_id);
CREATE INDEX idx_likes_user ON post_likes (user_id);
CREATE INDEX idx_follows_follower ON follows (follower_id);
CREATE INDEX idx_follows_following ON follows (following_id);
`,
  },
  {
    id: 'tpl_blog_cms',
    nameVi: 'Blog & Cổng tin tức (CMS)',
    nameEn: 'Blog & News CMS',
    descVi: 'Tác giả, chuyên mục, bài viết, thẻ từ khóa (tags) nhiều-nhiều & bình luận độc giả.',
    descEn: 'Authors, categories, articles, many-to-many tags, and reader comments.',
    category: 'entertainment',
    accentColor: '#8b5cf6',
    keywords: /(blog|tin tức|báo chí|cms|wordpress|bài viết|article|chuyên mục)/i,
    ddl: `
CREATE TABLE authors (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  bio TEXT
);
CREATE TABLE categories (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL
);
CREATE TABLE tags (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(60) NOT NULL
);
CREATE TABLE articles (
  id UUID PRIMARY KEY,
  author_id UUID NOT NULL REFERENCES authors(id),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  slug VARCHAR(160) NOT NULL UNIQUE,
  title VARCHAR(220) NOT NULL,
  content TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'draft',
  published_at TIMESTAMP
);
CREATE TABLE article_tags (
  id BIGSERIAL PRIMARY KEY,
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE
);
CREATE TABLE comments (
  id BIGSERIAL PRIMARY KEY,
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  reader_name VARCHAR(100) NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_articles_author ON articles (author_id);
CREATE INDEX idx_articles_category ON articles (category_id);
CREATE INDEX idx_article_tags_article ON article_tags (article_id);
CREATE INDEX idx_article_tags_tag ON article_tags (tag_id);
CREATE INDEX idx_comments_article ON comments (article_id);
`,
  },

  // ── FINANCE ─────────────────────────────────────────────────────────────────
  {
    id: 'tpl_banking',
    nameVi: 'Ngân hàng & Ví điện tử (FinTech)',
    nameEn: 'Digital Banking & Wallet',
    descVi: 'Khách hàng KYC, tài khoản số dư, thẻ ngân hàng, giao dịch chuyển khoản & khoản vay.',
    descEn: 'KYC customers, accounts, debit/credit cards, transfers ledger, and loans.',
    category: 'finance',
    accentColor: '#10b981',
    keywords: /(ngân hàng|ví điện tử|tài chính|chuyển khoản|bank|fintech|wallet|transaction|giao dịch)/i,
    ddl: `
CREATE TABLE customers (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(24) NOT NULL UNIQUE,
  kyc_status VARCHAR(24) NOT NULL DEFAULT 'verified',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE accounts (
  id UUID PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES customers(id),
  account_number VARCHAR(24) NOT NULL UNIQUE,
  account_type VARCHAR(24) NOT NULL DEFAULT 'checking',
  currency VARCHAR(8) NOT NULL DEFAULT 'VND',
  balance DECIMAL(16, 2) NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'active'
);
CREATE TABLE cards (
  id UUID PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  masked_number VARCHAR(24) NOT NULL UNIQUE,
  card_type VARCHAR(16) NOT NULL DEFAULT 'debit',
  expires_at DATE NOT NULL,
  is_frozen BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE transactions (
  id UUID PRIMARY KEY,
  from_account_id UUID REFERENCES accounts(id),
  to_account_id UUID REFERENCES accounts(id),
  amount DECIMAL(16, 2) NOT NULL,
  tx_type VARCHAR(24) NOT NULL,
  reference_code VARCHAR(40) NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE loans (
  id UUID PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES customers(id),
  principal_amount DECIMAL(16, 2) NOT NULL,
  interest_rate DECIMAL(5, 2) NOT NULL,
  term_months INTEGER NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active'
);
CREATE INDEX idx_accounts_customer ON accounts (customer_id);
CREATE INDEX idx_cards_account ON cards (account_id);
CREATE INDEX idx_tx_from_account ON transactions (from_account_id);
CREATE INDEX idx_tx_to_account ON transactions (to_account_id);
CREATE INDEX idx_loans_customer ON loans (customer_id);
`,
  },
  {
    id: 'tpl_expense_tracker',
    nameVi: 'Quản lý Thu chi & Ngân sách',
    nameEn: 'Personal Finance & Budget',
    descVi: 'Người dùng, ví tiền, danh mục thu chi, hạn mức ngân sách & lịch sử giao dịch.',
    descEn: 'Users, wallets, expense categories, monthly budgets, and cashflow transactions.',
    category: 'finance',
    accentColor: '#14b8a6',
    keywords: /(thu chi|ngân sách|chi tiêu|tiết kiệm|expense|budget|personal finance|sổ thu chi)/i,
    ddl: `
CREATE TABLE users (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  currency VARCHAR(8) NOT NULL DEFAULT 'VND'
);
CREATE TABLE wallets (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  wallet_type VARCHAR(24) NOT NULL DEFAULT 'cash',
  balance DECIMAL(14, 2) NOT NULL DEFAULT 0
);
CREATE TABLE categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  flow_type VARCHAR(16) NOT NULL DEFAULT 'expense',
  icon VARCHAR(32)
);
CREATE TABLE budgets (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  month_key VARCHAR(7) NOT NULL,
  limit_amount DECIMAL(14, 2) NOT NULL
);
CREATE TABLE transactions (
  id UUID PRIMARY KEY,
  wallet_id UUID NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  amount DECIMAL(14, 2) NOT NULL,
  note TEXT,
  transacted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_wallets_user ON wallets (user_id);
CREATE INDEX idx_budgets_user ON budgets (user_id);
CREATE INDEX idx_budgets_category ON budgets (category_id);
CREATE INDEX idx_transactions_wallet ON transactions (wallet_id);
CREATE INDEX idx_transactions_category ON transactions (category_id);
`,
  },

  // ── LOGISTICS & REAL ESTATE ─────────────────────────────────────────────────
  {
    id: 'tpl_logistics',
    nameVi: 'Vận chuyển & Chuyển phát (Logistics)',
    nameEn: 'Express Logistics & Shipping',
    descVi: 'Kho trung chuyển, khách gửi, phương tiện, vận đơn & hành trình theo dõi gói hàng.',
    descEn: 'Sorting hubs, shippers, fleet vehicles, shipments, and tracking checkpoints.',
    category: 'logistics',
    accentColor: '#f59e0b',
    keywords: /(vận chuyển|chuyển phát|giao vận|vận đơn|logistics|shipping|shipment|tracking|kho trung chuyển)/i,
    ddl: `
CREATE TABLE hubs (
  id SERIAL PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  city VARCHAR(80) NOT NULL
);
CREATE TABLE shippers (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(24) NOT NULL UNIQUE,
  email VARCHAR(255)
);
CREATE TABLE vehicles (
  id SERIAL PRIMARY KEY,
  hub_id INTEGER NOT NULL REFERENCES hubs(id),
  plate_number VARCHAR(24) NOT NULL UNIQUE,
  capacity_kg INTEGER NOT NULL
);
CREATE TABLE shipments (
  id UUID PRIMARY KEY,
  shipper_id UUID NOT NULL REFERENCES shippers(id),
  origin_hub_id INTEGER NOT NULL REFERENCES hubs(id),
  destination_hub_id INTEGER NOT NULL REFERENCES hubs(id),
  tracking_code VARCHAR(32) NOT NULL UNIQUE,
  receiver_name VARCHAR(120) NOT NULL,
  weight_kg DECIMAL(8, 2) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'created',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE tracking_events (
  id BIGSERIAL PRIMARY KEY,
  shipment_id UUID NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
  hub_id INTEGER NOT NULL REFERENCES hubs(id),
  vehicle_id INTEGER REFERENCES vehicles(id),
  status_note VARCHAR(160) NOT NULL,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_vehicles_hub ON vehicles (hub_id);
CREATE INDEX idx_shipments_shipper ON shipments (shipper_id);
CREATE INDEX idx_shipments_origin ON shipments (origin_hub_id);
CREATE INDEX idx_shipments_dest ON shipments (destination_hub_id);
CREATE INDEX idx_tracking_shipment ON tracking_events (shipment_id);
CREATE INDEX idx_tracking_hub ON tracking_events (hub_id);
CREATE INDEX idx_tracking_vehicle ON tracking_events (vehicle_id);
`,
  },
  {
    id: 'tpl_real_estate',
    nameVi: 'Quản lý Nhà trọ & Bất động sản',
    nameEn: 'Real Estate & Apartment Rental',
    descVi: 'Chủ nhà, tòa nhà, căn hộ/phòng trọ, người thuê, hợp đồng & hóa đơn tiền thuê.',
    descEn: 'Landlords, buildings, rental units, tenants, leases, and monthly rent invoices.',
    category: 'logistics',
    accentColor: '#06b6d4',
    keywords: /(nhà trọ|phòng trọ|bất động sản|chung cư|cho thuê nhà|hợp đồng thuê|real estate|apartment|rental|tenant)/i,
    ddl: `
CREATE TABLE landlords (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(24) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE
);
CREATE TABLE properties (
  id UUID PRIMARY KEY,
  landlord_id UUID NOT NULL REFERENCES landlords(id),
  name VARCHAR(140) NOT NULL,
  address TEXT NOT NULL,
  city VARCHAR(80) NOT NULL
);
CREATE TABLE rental_units (
  id SERIAL PRIMARY KEY,
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  unit_code VARCHAR(24) NOT NULL,
  area_sqm DECIMAL(6, 2) NOT NULL,
  monthly_rent DECIMAL(12, 2) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'vacant'
);
CREATE TABLE tenants (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  id_number VARCHAR(32) NOT NULL UNIQUE
);
CREATE TABLE lease_contracts (
  id UUID PRIMARY KEY,
  unit_id INTEGER NOT NULL REFERENCES rental_units(id),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  deposit_amount DECIMAL(12, 2) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active'
);
CREATE TABLE rent_invoices (
  id UUID PRIMARY KEY,
  contract_id UUID NOT NULL REFERENCES lease_contracts(id) ON DELETE CASCADE,
  billing_month VARCHAR(7) NOT NULL,
  total_amount DECIMAL(12, 2) NOT NULL,
  paid BOOLEAN NOT NULL DEFAULT false,
  due_date DATE NOT NULL
);
CREATE INDEX idx_properties_landlord ON properties (landlord_id);
CREATE INDEX idx_units_property ON rental_units (property_id);
CREATE INDEX idx_contracts_unit ON lease_contracts (unit_id);
CREATE INDEX idx_contracts_tenant ON lease_contracts (tenant_id);
CREATE INDEX idx_invoices_contract ON rent_invoices (contract_id);
`,
  },
  {
    id: 'tpl_car_rental',
    nameVi: 'Cho thuê Ô tô & Xe máy (Car Rental)',
    nameEn: 'Vehicle & Car Rental',
    descVi: 'Chi nhánh, dòng xe, danh sách xe, khách thuê, hợp đồng thuê & bảo dưỡng định kỳ.',
    descEn: 'Branches, vehicle classes, fleet cars, customers, rentals, and maintenance logs.',
    category: 'logistics',
    accentColor: '#6366f1',
    keywords: /(thuê xe|ô tô|xe máy|car rental|vehicle|fleet|garage|bảo dưỡng)/i,
    ddl: `
CREATE TABLE branches (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  city VARCHAR(80) NOT NULL,
  phone VARCHAR(24) NOT NULL
);
CREATE TABLE vehicle_classes (
  id SERIAL PRIMARY KEY,
  name VARCHAR(64) NOT NULL UNIQUE,
  daily_rate DECIMAL(10, 2) NOT NULL
);
CREATE TABLE vehicles (
  id UUID PRIMARY KEY,
  branch_id INTEGER NOT NULL REFERENCES branches(id),
  class_id INTEGER NOT NULL REFERENCES vehicle_classes(id),
  plate_number VARCHAR(24) NOT NULL UNIQUE,
  model_name VARCHAR(120) NOT NULL,
  model_year INTEGER NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'available'
);
CREATE TABLE customers (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  driver_license VARCHAR(32) NOT NULL UNIQUE,
  phone VARCHAR(24) NOT NULL
);
CREATE TABLE rentals (
  id UUID PRIMARY KEY,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id),
  customer_id UUID NOT NULL REFERENCES customers(id),
  pickup_at TIMESTAMP NOT NULL,
  return_at TIMESTAMP NOT NULL,
  total_price DECIMAL(12, 2) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'booked'
);
CREATE TABLE maintenance_logs (
  id BIGSERIAL PRIMARY KEY,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  cost DECIMAL(10, 2) NOT NULL,
  serviced_at DATE NOT NULL
);
CREATE INDEX idx_vehicles_branch ON vehicles (branch_id);
CREATE INDEX idx_vehicles_class ON vehicles (class_id);
CREATE INDEX idx_rentals_vehicle ON rentals (vehicle_id);
CREATE INDEX idx_rentals_customer ON rentals (customer_id);
CREATE INDEX idx_maintenance_vehicle ON maintenance_logs (vehicle_id);
`,
  },
  {
    id: 'tpl_iot_smarthome',
    nameVi: 'IoT & Nhà thông minh (Smart Home)',
    nameEn: 'IoT & Smart Home Telemetry',
    descVi: 'Ngôi nhà, phòng chức năng, thiết bị cảm biến, dữ liệu đo đạc & cảnh báo tự động.',
    descEn: 'Homes, rooms, connected IoT devices, sensor telemetry readings, and alerts.',
    category: 'business',
    accentColor: '#38bdf8',
    keywords: /(iot|smart home|nhà thông minh|cảm biến|sensor|thiết bị|telemetry|esp32|arduino)/i,
    ddl: `
CREATE TABLE homes (
  id UUID PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  address TEXT,
  timezone VARCHAR(40) NOT NULL DEFAULT 'Asia/Ho_Chi_Minh'
);
CREATE TABLE rooms (
  id SERIAL PRIMARY KEY,
  home_id UUID NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  floor INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE devices (
  id UUID PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  serial_no VARCHAR(48) NOT NULL UNIQUE,
  device_type VARCHAR(32) NOT NULL,
  name VARCHAR(100) NOT NULL,
  is_online BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE sensor_readings (
  id BIGSERIAL PRIMARY KEY,
  device_id UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  metric_name VARCHAR(40) NOT NULL,
  metric_value DECIMAL(10, 3) NOT NULL,
  unit VARCHAR(16) NOT NULL,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE device_alerts (
  id BIGSERIAL PRIMARY KEY,
  device_id UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  severity VARCHAR(16) NOT NULL DEFAULT 'warning',
  message TEXT NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_rooms_home ON rooms (home_id);
CREATE INDEX idx_devices_room ON devices (room_id);
CREATE INDEX idx_readings_device ON sensor_readings (device_id);
CREATE INDEX idx_alerts_device ON device_alerts (device_id);
`,
  },
];
