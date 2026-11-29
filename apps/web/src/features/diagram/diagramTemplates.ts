import type { DiagramPage } from '@tupleloom/shared';
import { createDiagramNodeFromKind } from './shapeCatalog';

export interface DiagramTemplateSpec {
  id: string;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  badge: string;
  buildPages: () => DiagramPage[];
}

export const DIAGRAM_TEMPLATES: DiagramTemplateSpec[] = [
  {
    id: 'diag_flowchart_auth',
    nameVi: 'Lưu đồ Quy trình Đăng nhập',
    nameEn: 'User Login Flowchart',
    descVi: 'Start, nhập thông tin, kiểm tra hợp lệ (Yes/No), xử lý lỗi và chuyển vào Dashboard.',
    descEn: 'Start, credential input, validation decision (Yes/No), error handling, and Dashboard redirect.',
    badge: 'Flowchart',
    buildPages: () => {
      const nStart = { ...createDiagramNodeFromKind('terminator', { x: 60, y: 140 }), label: 'Start' };
      const nInput = { ...createDiagramNodeFromKind('io', { x: 250, y: 134 }), label: 'Email & Password' };
      const nCheck = { ...createDiagramNodeFromKind('decision', { x: 470, y: 118 }), label: 'Valid?' };
      const nErr = { ...createDiagramNodeFromKind('process', { x: 458, y: 270 }), label: 'Show Error Toast' };
      const nDash = { ...createDiagramNodeFromKind('terminator', { x: 680, y: 140 }), label: 'Open Dashboard' };
      return [
        {
          id: 'page_1',
          name: 'Login Flow',
          nodes: [nStart, nInput, nCheck, nErr, nDash],
          edges: [
            { id: 'e1', source: nStart.id, target: nInput.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#10b981' },
            { id: 'e2', source: nInput.id, target: nCheck.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#3b82f6' },
            { id: 'e3', source: nCheck.id, target: nDash.id, label: 'Yes', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#10b981' },
            { id: 'e4', source: nCheck.id, target: nErr.id, label: 'No', edgeType: 'smoothstep', lineStyle: 'dashed', startArrow: 'none', endArrow: 'arrow', stroke: '#f43f5e' },
          ],
        },
      ];
    },
  },
  {
    id: 'diag_usecase_ecommerce',
    nameVi: 'Use Case Thương mại điện tử',
    nameEn: 'E-Commerce Use Case',
    descVi: 'Tác nhân Khách hàng & Admin tương tác với các ca sử dụng trong ranh giới hệ thống.',
    descEn: 'Customer & Admin actors interacting with core use cases inside a System Boundary.',
    badge: 'Use Case',
    buildPages: () => {
      const boundary = {
        ...createDiagramNodeFromKind('systemBoundary', { x: 200, y: 40 }),
        label: 'E-Commerce Platform',
        size: { width: 420, height: 340 },
      };
      const customer = { ...createDiagramNodeFromKind('actor', { x: 60, y: 130 }), label: 'Customer' };
      const admin = { ...createDiagramNodeFromKind('actor', { x: 670, y: 140 }), label: 'Admin' };
      const uc1 = { ...createDiagramNodeFromKind('useCase', { x: 250, y: 95 }), label: 'Browse Products' };
      const uc2 = { ...createDiagramNodeFromKind('useCase', { x: 250, y: 190 }), label: 'Place Order' };
      const uc3 = { ...createDiagramNodeFromKind('useCase', { x: 430, y: 280 }), label: 'Process Payment' };
      const uc4 = { ...createDiagramNodeFromKind('useCase', { x: 430, y: 110 }), label: 'Manage Inventory' };
      return [
        {
          id: 'page_1',
          name: 'Use Case',
          nodes: [boundary, customer, admin, uc1, uc2, uc3, uc4],
          edges: [
            { id: 'e1', source: customer.id, target: uc1.id, edgeType: 'straight', lineStyle: 'solid', startArrow: 'none', endArrow: 'none', stroke: '#94a3b8' },
            { id: 'e2', source: customer.id, target: uc2.id, edgeType: 'straight', lineStyle: 'solid', startArrow: 'none', endArrow: 'none', stroke: '#94a3b8' },
            { id: 'e3', source: uc2.id, target: uc3.id, label: '<<include>>', edgeType: 'smoothstep', lineStyle: 'dashed', startArrow: 'none', endArrow: 'openArrow', stroke: '#818cf8' },
            { id: 'e4', source: admin.id, target: uc4.id, edgeType: 'straight', lineStyle: 'solid', startArrow: 'none', endArrow: 'none', stroke: '#94a3b8' },
          ],
        },
      ];
    },
  },
  {
    id: 'diag_uml_class_shop',
    nameVi: 'UML Class Quản lý Đơn hàng',
    nameEn: 'Order Management UML Class',
    descVi: 'Các lớp User, Order, Product, PaymentService cùng thuộc tính, phương thức & quan hệ.',
    descEn: 'User, Order, Product classes and PaymentService interface with attributes and methods.',
    badge: 'UML Class',
    buildPages: () => {
      const cUser = {
        ...createDiagramNodeFromKind('umlClass', { x: 60, y: 80 }),
        label: 'User',
        attributes: ['- id: UUID', '- email: string', '+ fullName: string'],
        methods: ['+ register(): void', '+ placeOrder(): Order'],
      };
      const cOrder = {
        ...createDiagramNodeFromKind('umlClass', { x: 350, y: 80 }),
        label: 'Order',
        attributes: ['- id: UUID', '- status: OrderStatus', '- total: Decimal'],
        methods: ['+ calculateTotal(): Decimal', '+ cancel(): void'],
      };
      const cStatus = {
        ...createDiagramNodeFromKind('umlEnum', { x: 640, y: 95 }),
        label: 'OrderStatus',
      };
      return [
        {
          id: 'page_1',
          name: 'Class Diagram',
          nodes: [cUser, cOrder, cStatus],
          edges: [
            { id: 'e1', source: cUser.id, target: cOrder.id, label: '1..*', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'diamondHollow', endArrow: 'arrow', stroke: '#6366f1' },
            { id: 'e2', source: cOrder.id, target: cStatus.id, label: 'uses', edgeType: 'smoothstep', lineStyle: 'dashed', startArrow: 'none', endArrow: 'openArrow', stroke: '#f59e0b' },
          ],
        },
      ];
    },
  },
  {
    id: 'diag_system_arch',
    nameVi: 'Kiến trúc Web Fullstack Cloud',
    nameEn: 'Fullstack Cloud Architecture',
    descVi: 'Web/Mobile → API Gateway → Backend API → PostgreSQL, Redis Cache & Object Storage.',
    descEn: 'Web/Mobile clients through API Gateway to Backend Services, PostgreSQL, Redis, and S3.',
    badge: 'Architecture',
    buildPages: () => {
      const vpc = {
        ...createDiagramNodeFromKind('archCloud', { x: 280, y: 40 }),
        label: 'Production Cloud VPC',
        size: { width: 520, height: 320 },
      };
      const web = createDiagramNodeFromKind('archWeb', { x: 50, y: 100 });
      const mobile = createDiagramNodeFromKind('archMobile', { x: 50, y: 210 });
      const gw = createDiagramNodeFromKind('archGateway', { x: 310, y: 155 });
      const api = createDiagramNodeFromKind('archService', { x: 520, y: 155 });
      const db = createDiagramNodeFromKind('archDatabase', { x: 610, y: 65 });
      const redis = createDiagramNodeFromKind('archCache', { x: 610, y: 255 });
      return [
        {
          id: 'page_1',
          name: 'System Architecture',
          nodes: [vpc, web, mobile, gw, api, db, redis],
          edges: [
            { id: 'e1', source: web.id, target: gw.id, label: 'HTTPS', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#38bdf8', animated: true },
            { id: 'e2', source: mobile.id, target: gw.id, label: 'HTTPS', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#818cf8', animated: true },
            { id: 'e3', source: gw.id, target: api.id, label: 'Proxy', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#14b8a6' },
            { id: 'e4', source: api.id, target: db.id, label: 'SQL', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#0ea5e9' },
            { id: 'e5', source: api.id, target: redis.id, label: 'Cache', edgeType: 'smoothstep', lineStyle: 'dashed', startArrow: 'none', endArrow: 'arrow', stroke: '#f43f5e' },
          ],
        },
      ];
    },
  },
];
