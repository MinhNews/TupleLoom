import type { EngineType, SchemaModel } from '@tupleloom/shared';
import { computeAutoLayout } from '@/core/layout/autoLayout';
import { parseSqlToSchema } from '@/core/sql/ddlParser';
import { createStarterSchema } from './starterSchema';
import {
  EXTRA_TEMPLATE_SPECS,
  TEMPLATE_CATEGORIES,
  type TemplateCategory,
} from './templateLibrary';

export { TEMPLATE_CATEGORIES, type TemplateCategory };

export interface SchemaTemplateInfo {
  id: string;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  category: TemplateCategory;
  accentColor: string;
  build: (engine: EngineType) => SchemaModel;
}

function buildFromDdl(
  id: string,
  name: string,
  description: string,
  engine: EngineType,
  ddl: string,
): SchemaModel {
  const parsed = parseSqlToSchema(ddl);
  const positions = computeAutoLayout(parsed.tables, parsed.relations, 'LR');
  return {
    id,
    name,
    description,
    engine,
    tables: parsed.tables.map((t) => ({ ...t, position: positions[t.id] ?? t.position })),
    relations: parsed.relations,
    groups: [],
    notes: [],
    updatedAt: new Date().toISOString(),
  };
}

const UNIVERSITY_DDL = `
CREATE TABLE departments (
  id SERIAL PRIMARY KEY,
  code VARCHAR(16) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL
);
CREATE TABLE instructors (
  id UUID PRIMARY KEY,
  department_id INTEGER NOT NULL REFERENCES departments(id),
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE
);
CREATE TABLE students (
  id UUID PRIMARY KEY,
  department_id INTEGER NOT NULL REFERENCES departments(id),
  student_code VARCHAR(24) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  gpa DECIMAL(3, 2) DEFAULT 0
);
CREATE TABLE courses (
  id SERIAL PRIMARY KEY,
  department_id INTEGER NOT NULL REFERENCES departments(id),
  instructor_id UUID NOT NULL REFERENCES instructors(id),
  code VARCHAR(20) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  credits SMALLINT NOT NULL DEFAULT 3
);
CREATE TABLE enrollments (
  id BIGSERIAL PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  semester VARCHAR(20) NOT NULL,
  grade DECIMAL(4, 2),
  enrolled_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_instructors_department ON instructors (department_id);
CREATE INDEX idx_students_department ON students (department_id);
CREATE INDEX idx_courses_department ON courses (department_id);
CREATE INDEX idx_courses_instructor ON courses (instructor_id);
CREATE INDEX idx_enrollments_student ON enrollments (student_id);
CREATE INDEX idx_enrollments_course ON enrollments (course_id);
`;

const CLINIC_DDL = `
CREATE TABLE patients (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  email VARCHAR(255) UNIQUE,
  birth_date DATE,
  address TEXT
);
CREATE TABLE dentists (
  id UUID PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  specialty VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE
);
CREATE TABLE services (
  id SERIAL PRIMARY KEY,
  name VARCHAR(140) NOT NULL UNIQUE,
  price DECIMAL(12, 2) NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 30
);
CREATE TABLE appointments (
  id UUID PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  dentist_id UUID NOT NULL REFERENCES dentists(id),
  service_id INTEGER NOT NULL REFERENCES services(id),
  scheduled_at TIMESTAMP NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'scheduled',
  notes TEXT
);
CREATE TABLE invoices (
  id UUID PRIMARY KEY,
  appointment_id UUID NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  total_amount DECIMAL(12, 2) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'unpaid',
  issued_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_appointments_patient ON appointments (patient_id);
CREATE INDEX idx_appointments_dentist ON appointments (dentist_id);
CREATE INDEX idx_appointments_service ON appointments (service_id);
`;

const SAAS_DDL = `
CREATE TABLE organizations (
  id UUID PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(80) NOT NULL UNIQUE,
  plan VARCHAR(32) NOT NULL DEFAULT 'free',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE memberships (
  id UUID PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(24) NOT NULL DEFAULT 'member',
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE projects (
  id UUID PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name VARCHAR(140) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY,
  organization_id UUID NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  monthly_price DECIMAL(10, 2) NOT NULL DEFAULT 0,
  renews_at TIMESTAMP
);
CREATE INDEX idx_memberships_org ON memberships (organization_id);
CREATE INDEX idx_memberships_user ON memberships (user_id);
CREATE INDEX idx_projects_org ON projects (organization_id);
`;

const CORE_TEMPLATES: SchemaTemplateInfo[] = [
  {
    id: 'tpl_ecommerce',
    nameVi: 'Thương mại điện tử (E-Commerce)',
    nameEn: 'E-Commerce Core',
    descVi: 'Người dùng, danh mục, sản phẩm, đơn hàng & chi tiết đơn hàng chuẩn thực tế.',
    descEn: 'Users, categories, products, orders, and line-items with FK indexes.',
    category: 'commerce',
    accentColor: '#6366f1',
    build: (engine) => ({
      ...createStarterSchema(),
      id: `proj_${Date.now().toString(36)}`,
      engine,
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'tpl_university',
    nameVi: 'Quản lý Trường Đại học',
    nameEn: 'University Management',
    descVi: 'Khoa, giảng viên, sinh viên, học phần & đăng ký tín chỉ.',
    descEn: 'Departments, instructors, students, courses, and semester enrollments.',
    category: 'education',
    accentColor: '#10b981',
    build: (engine) =>
      buildFromDdl(
        `proj_${Date.now().toString(36)}`,
        'University Management',
        'Academic departments, students, courses, and enrollments',
        engine,
        UNIVERSITY_DDL,
      ),
  },
  {
    id: 'tpl_clinic',
    nameVi: 'Phòng khám Nha khoa',
    nameEn: 'Dental Clinic System',
    descVi: 'Bệnh nhân, bác sĩ, dịch vụ khám, lịch hẹn và hóa đơn thanh toán.',
    descEn: 'Patients, dentists, medical services, appointments, and billing invoices.',
    category: 'healthcare',
    accentColor: '#06b6d4',
    build: (engine) =>
      buildFromDdl(
        `proj_${Date.now().toString(36)}`,
        'Dental Clinic',
        'Patient scheduling, treatments, dentists, and invoicing',
        engine,
        CLINIC_DDL,
      ),
  },
  {
    id: 'tpl_saas',
    nameVi: 'SaaS Đa Tổ Chức (Multi-Tenant)',
    nameEn: 'Multi-Tenant SaaS',
    descVi: 'Tổ chức, người dùng, phân quyền thành viên, dự án và gói cước.',
    descEn: 'Organizations, users, RBAC memberships, workspaces, and billing subscriptions.',
    category: 'business',
    accentColor: '#8b5cf6',
    build: (engine) =>
      buildFromDdl(
        `proj_${Date.now().toString(36)}`,
        'Multi-Tenant SaaS',
        'Organizations, users, role memberships, projects, and subscriptions',
        engine,
        SAAS_DDL,
      ),
  },
];

const EXTRA_TEMPLATES: SchemaTemplateInfo[] = EXTRA_TEMPLATE_SPECS.map((spec) => ({
  id: spec.id,
  nameVi: spec.nameVi,
  nameEn: spec.nameEn,
  descVi: spec.descVi,
  descEn: spec.descEn,
  category: spec.category,
  accentColor: spec.accentColor,
  build: (engine) =>
    buildFromDdl(
      `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      spec.nameEn,
      spec.descEn,
      engine,
      spec.ddl,
    ),
}));

export const SCHEMA_TEMPLATES: SchemaTemplateInfo[] = [...CORE_TEMPLATES, ...EXTRA_TEMPLATES];

// Cached preview schemas so the Templates Gallery renders 20+ cards smoothly without re-running Dagre
const previewCache = new Map<string, SchemaModel>();

export function getTemplatePreviewSchema(templateId: string): SchemaModel {
  const cached = previewCache.get(templateId);
  if (cached) return cached;
  const tpl = SCHEMA_TEMPLATES.find((t) => t.id === templateId) ?? SCHEMA_TEMPLATES[0]!;
  const built = tpl.build('postgresql');
  previewCache.set(templateId, built);
  return built;
}

export function getTemplateCategoryLabel(category: TemplateCategory, lang: 'vi' | 'en'): string {
  const found = TEMPLATE_CATEGORIES.find((c) => c.id === category);
  if (!found) return category;
  return lang === 'vi' ? found.labelVi : found.labelEn;
}

/**
 * Creates a clean blank starter project or matches a real template from a short user description.
 */
export function createSchemaFromPrompt(prompt: string, engine: EngineType): SchemaModel {
  const lower = prompt.toLowerCase();

  // Check specialized extra templates first so specific prompts (e.g. "cà phê", "thư viện", "bệnh viện") match accurately
  for (const spec of EXTRA_TEMPLATE_SPECS) {
    if (spec.keywords.test(lower)) {
      const tpl = SCHEMA_TEMPLATES.find((t) => t.id === spec.id);
      if (tpl) {
        const schema = tpl.build(engine);
        return { ...schema, name: prompt.trim().slice(0, 48) || schema.name };
      }
    }
  }

  if (/(trường|đại học|sinh viên|học sinh|school|university|student|course)/i.test(lower)) {
    const schema = SCHEMA_TEMPLATES[1]!.build(engine);
    return { ...schema, name: prompt.trim().slice(0, 48) || schema.name };
  }
  if (/(phòng khám|nha khoa|y tế|clinic|dental|patient)/i.test(lower)) {
    const schema = SCHEMA_TEMPLATES[2]!.build(engine);
    return { ...schema, name: prompt.trim().slice(0, 48) || schema.name };
  }
  if (/(saas|workspace|team|tổ chức|công ty|subscription)/i.test(lower)) {
    const schema = SCHEMA_TEMPLATES[3]!.build(engine);
    return { ...schema, name: prompt.trim().slice(0, 48) || schema.name };
  }
  if (/(bán hàng|shop|thương mại|commerce|store|order|product)/i.test(lower)) {
    const schema = SCHEMA_TEMPLATES[0]!.build(engine);
    return { ...schema, name: prompt.trim().slice(0, 48) || schema.name };
  }

  // Clean custom starter project with a ready-to-edit users table
  const id = `proj_${Date.now().toString(36)}`;
  const now = new Date().toISOString();
  return {
    id,
    name: prompt.trim().slice(0, 48) || 'Untitled Database',
    description: prompt.trim() || undefined,
    engine,
    tables: [
      {
        id: `tbl_users_${Date.now().toString(36)}`,
        name: 'users',
        color: '#6366f1',
        position: { x: 120, y: 120 },
        columns: [
          {
            id: `col_u_id_${Date.now().toString(36)}`,
            name: 'id',
            type: 'UUID',
            isPrimaryKey: true,
            isNullable: false,
            isUnique: true,
            isAutoIncrement: false,
          },
          {
            id: `col_u_email_${Date.now().toString(36)}`,
            name: 'email',
            type: 'VARCHAR',
            length: 255,
            isPrimaryKey: false,
            isNullable: false,
            isUnique: true,
            isAutoIncrement: false,
          },
          {
            id: `col_u_created_${Date.now().toString(36)}`,
            name: 'created_at',
            type: 'TIMESTAMP',
            isPrimaryKey: false,
            isNullable: false,
            isUnique: false,
            isAutoIncrement: false,
            defaultValue: 'CURRENT_TIMESTAMP',
          },
        ],
        indexes: [],
      },
    ],
    relations: [],
    groups: [],
    notes: [],
    updatedAt: now,
  };
}
