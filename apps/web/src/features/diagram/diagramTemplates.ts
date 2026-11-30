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
  {
    id: 'diag_sequence_oauth',
    nameVi: 'Sequence Đăng nhập OAuth2 (MVC)',
    nameEn: 'OAuth2 Login Sequence (MVC)',
    descVi: 'Luồng tuần tự từ Actor Lifeline qua Boundary (Web), Control (Auth API) và Entity (DB) kèm thanh Activation.',
    descEn: 'Sequence flow across Actor, Boundary (Web), Control (Auth API), and Entity (DB) lifelines with activation bars.',
    badge: 'UML Sequence',
    buildPages: () => {
      const actor = { ...createDiagramNodeFromKind('actorLifeline', { x: 40, y: 40 }), label: 'User' };
      const boundary = { ...createDiagramNodeFromKind('boundaryLifeline', { x: 240, y: 40 }), label: 'Web App' };
      const control = { ...createDiagramNodeFromKind('controlLifeline', { x: 440, y: 40 }), label: 'Auth API' };
      const entity = { ...createDiagramNodeFromKind('entityLifeline', { x: 640, y: 40 }), label: 'User DB' };
      const actApi = { ...createDiagramNodeFromKind('activation', { x: 486, y: 150 }), size: { width: 18, height: 120 } };
      const actDb = { ...createDiagramNodeFromKind('activation', { x: 686, y: 175 }), size: { width: 18, height: 64 } };
      return [
        {
          id: 'page_1',
          name: 'OAuth2 Sequence',
          nodes: [actor, boundary, control, entity, actApi, actDb],
          edges: [
            { id: 'e1', source: actor.id, target: boundary.id, label: '1. Click Sign In', edgeType: 'straight', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#3b82f6' },
            { id: 'e2', source: boundary.id, target: actApi.id, label: '2. POST /oauth/callback', edgeType: 'straight', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#6366f1' },
            { id: 'e3', source: actApi.id, target: actDb.id, label: '3. Find or Create User', edgeType: 'straight', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#0ea5e9' },
            { id: 'e4', source: actDb.id, target: actApi.id, label: '4. UserRecord', edgeType: 'straight', lineStyle: 'dashed', startArrow: 'none', endArrow: 'openArrow', stroke: '#10b981' },
            { id: 'e5', source: actApi.id, target: boundary.id, label: '5. 200 OK (JWT)', edgeType: 'straight', lineStyle: 'dashed', startArrow: 'none', endArrow: 'openArrow', stroke: '#10b981' },
          ],
        },
      ];
    },
  },
  {
    id: 'diag_activity_order',
    nameVi: 'Activity Xử lý Đơn hàng Song song',
    nameEn: 'Parallel Order Fulfillment Activity',
    descVi: 'Nút khởi đầu, phân nhánh song song (Fork/Join) để trừ kho & thanh toán cùng lúc, sau đó xuất vận đơn.',
    descEn: 'Initial node, parallel Fork/Join for payment capture & inventory lock, followed by shipping dispatch.',
    badge: 'Activity',
    buildPages: () => {
      const start = createDiagramNodeFromKind('activityStart', { x: 40, y: 152 });
      const recv = { ...createDiagramNodeFromKind('activityAction', { x: 130, y: 140 }), label: 'Receive Order' };
      const fork = { ...createDiagramNodeFromKind('activityFork', { x: 320, y: 162 }), size: { width: 110, height: 10 } };
      const pay = { ...createDiagramNodeFromKind('activityAction', { x: 295, y: 55 }), label: 'Charge Payment' };
      const stock = { ...createDiagramNodeFromKind('activityAction', { x: 295, y: 235 }), label: 'Reserve Inventory' };
      const ship = { ...createDiagramNodeFromKind('activityAction', { x: 510, y: 140 }), label: 'Dispatch Shipment' };
      const end = createDiagramNodeFromKind('activityEnd', { x: 700, y: 150 });
      return [
        {
          id: 'page_1',
          name: 'Order Activity',
          nodes: [start, recv, fork, pay, stock, ship, end],
          edges: [
            { id: 'e1', source: start.id, target: recv.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#64748b' },
            { id: 'e2', source: recv.id, target: fork.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#3b82f6' },
            { id: 'e3', source: fork.id, target: pay.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#10b981' },
            { id: 'e4', source: fork.id, target: stock.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#8b5cf6' },
            { id: 'e5', source: pay.id, target: ship.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#10b981' },
            { id: 'e6', source: stock.id, target: ship.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#8b5cf6' },
            { id: 'e7', source: ship.id, target: end.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#64748b' },
          ],
        },
      ];
    },
  },
  {
    id: 'diag_state_order',
    nameVi: 'Vòng đời Trạng thái Đơn hàng (State)',
    nameEn: 'Order Lifecycle State Machine',
    descVi: 'Biểu đồ trạng thái UML từ Draft → Pending → Paid → Shipped → Delivered và nhánh Cancelled.',
    descEn: 'UML State Machine tracking order transitions from Draft through Paid, Shipped, Delivered, or Cancelled.',
    badge: 'State Machine',
    buildPages: () => {
      const init = createDiagramNodeFromKind('activityStart', { x: 30, y: 132 });
      const sDraft = { ...createDiagramNodeFromKind('stateNode', { x: 115, y: 112 }), label: 'Draft', attributes: ['entry / initCart()'] };
      const sPaid = { ...createDiagramNodeFromKind('stateNode', { x: 325, y: 112 }), label: 'Paid', attributes: ['entry / issueReceipt()'] };
      const sShipped = { ...createDiagramNodeFromKind('stateNode', { x: 535, y: 112 }), label: 'Shipped', attributes: ['do / trackCarrier()'] };
      const sCancel = { ...createDiagramNodeFromKind('stateNode', { x: 325, y: 255 }), label: 'Cancelled', attributes: ['entry / refund()'] };
      const done = createDiagramNodeFromKind('activityEnd', { x: 745, y: 130 });
      return [
        {
          id: 'page_1',
          name: 'Order States',
          nodes: [init, sDraft, sPaid, sShipped, sCancel, done],
          edges: [
            { id: 'e1', source: init.id, target: sDraft.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#64748b' },
            { id: 'e2', source: sDraft.id, target: sPaid.id, label: 'pay()', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#10b981' },
            { id: 'e3', source: sPaid.id, target: sShipped.id, label: 'dispatch()', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#3b82f6' },
            { id: 'e4', source: sShipped.id, target: done.id, label: 'deliver()', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#10b981' },
            { id: 'e5', source: sDraft.id, target: sCancel.id, label: 'cancel()', edgeType: 'smoothstep', lineStyle: 'dashed', startArrow: 'none', endArrow: 'arrow', stroke: '#f43f5e' },
            { id: 'e6', source: sPaid.id, target: sCancel.id, label: 'refund()', edgeType: 'smoothstep', lineStyle: 'dashed', startArrow: 'none', endArrow: 'arrow', stroke: '#f43f5e' },
          ],
        },
      ];
    },
  },
  {
    id: 'diag_arch_event_driven',
    nameVi: 'Kiến trúc Microservices Hướng sự kiện',
    nameEn: 'Event-Driven Microservices',
    descVi: 'CDN Edge, API Gateway, cụm dịch vụ Order & Notification giao tiếp bất đồng bộ qua Kafka Queue.',
    descEn: 'CDN Edge, API Gateway, and decoupled Order & Notification services communicating via Kafka Queue.',
    badge: 'Architecture',
    buildPages: () => {
      const cdn = createDiagramNodeFromKind('archCdn', { x: 40, y: 140 });
      const gw = createDiagramNodeFromKind('archGateway', { x: 230, y: 140 });
      const orderSvc = { ...createDiagramNodeFromKind('archService', { x: 430, y: 60 }), label: 'Order Service' };
      const notifSvc = { ...createDiagramNodeFromKind('archService', { x: 430, y: 225 }), label: 'Notification Svc' };
      const kafka = { ...createDiagramNodeFromKind('archQueue', { x: 645, y: 140 }), label: 'Kafka Event Bus' };
      const db = createDiagramNodeFromKind('archDatabase', { x: 645, y: 30 });
      return [
        {
          id: 'page_1',
          name: 'Event-Driven Arch',
          nodes: [cdn, gw, orderSvc, notifSvc, kafka, db],
          edges: [
            { id: 'e1', source: cdn.id, target: gw.id, label: 'HTTPS', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#38bdf8', animated: true },
            { id: 'e2', source: gw.id, target: orderSvc.id, label: 'REST', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#6366f1' },
            { id: 'e3', source: orderSvc.id, target: db.id, label: 'Write', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#0ea5e9' },
            { id: 'e4', source: orderSvc.id, target: kafka.id, label: 'OrderPlaced', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#f59e0b', animated: true },
            { id: 'e5', source: kafka.id, target: notifSvc.id, label: 'Consume', edgeType: 'smoothstep', lineStyle: 'dashed', startArrow: 'none', endArrow: 'arrow', stroke: '#10b981', animated: true },
          ],
        },
      ];
    },
  },
  {
    id: 'diag_activity_swimlane_order',
    nameVi: 'Activity 3 Làn (Customer · System · Warehouse)',
    nameEn: '3-Lane Swimlane Order Activity',
    descVi: 'Biểu đồ hoạt động chia 3 làn vai trò dọc: Khách hàng, Hệ thống đơn hàng và Kho vận.',
    descEn: 'Vertical 3-lane Swimlane Activity Diagram across Customer, Order System, and Warehouse.',
    badge: 'Swimlane',
    buildPages: () => {
      const laneW = 240;
      const laneH = 680;
      const laneCustomer = {
        ...createDiagramNodeFromKind('swimlane', { x: 40, y: 30 }),
        label: 'Customer',
        size: { width: laneW, height: laneH },
        zIndex: -10,
        style: { fill: 'rgba(139, 92, 246, 0.05)', stroke: '#8b5cf6', strokeWidth: 1.5, strokeStyle: 'solid' as const, opacity: 1 },
      };
      const laneSystem = {
        ...createDiagramNodeFromKind('swimlane', { x: 40 + laneW, y: 30 }),
        label: 'Order System',
        size: { width: laneW, height: laneH },
        zIndex: -10,
        style: { fill: 'rgba(59, 130, 246, 0.05)', stroke: '#3b82f6', strokeWidth: 1.5, strokeStyle: 'solid' as const, opacity: 1 },
      };
      const laneWarehouse = {
        ...createDiagramNodeFromKind('swimlane', { x: 40 + laneW * 2, y: 30 }),
        label: 'Warehouse',
        size: { width: laneW, height: laneH },
        zIndex: -10,
        style: { fill: 'rgba(16, 185, 129, 0.05)', stroke: '#10b981', strokeWidth: 1.5, strokeStyle: 'solid' as const, opacity: 1 },
      };

      const nStart = createDiagramNodeFromKind('activityStart', { x: 146, y: 95 });
      const nPlace = {
        ...createDiagramNodeFromKind('activityAction', { x: 82, y: 155 }),
        label: 'Place Order',
        style: { fill: '#8b5cf6', stroke: '#7c3aed', textColor: '#ffffff', strokeWidth: 1.5, strokeStyle: 'solid' as const, opacity: 1 },
      };
      const nRecv = {
        ...createDiagramNodeFromKind('activityAction', { x: 322, y: 215 }),
        label: 'Receive Order',
        style: { fill: '#3b82f6', stroke: '#2563eb', textColor: '#ffffff', strokeWidth: 1.5, strokeStyle: 'solid' as const, opacity: 1 },
      };
      const nPay = {
        ...createDiagramNodeFromKind('activityAction', { x: 322, y: 295 }),
        label: 'Process Payment',
        style: { fill: '#3b82f6', stroke: '#2563eb', textColor: '#ffffff', strokeWidth: 1.5, strokeStyle: 'solid' as const, opacity: 1 },
      };
      const nCheck = {
        ...createDiagramNodeFromKind('decision', { x: 332, y: 375 }),
        label: 'Paid?',
        style: { fill: '#f59e0b', stroke: '#d97706', textColor: '#ffffff', strokeWidth: 1.5, strokeStyle: 'solid' as const, opacity: 1 },
      };
      const nFail = {
        ...createDiagramNodeFromKind('activityAction', { x: 82, y: 388 }),
        label: 'Notify Failure',
        style: { fill: '#8b5cf6', stroke: '#7c3aed', textColor: '#ffffff', strokeWidth: 1.5, strokeStyle: 'solid' as const, opacity: 1 },
      };
      const nConfirm = {
        ...createDiagramNodeFromKind('activityAction', { x: 322, y: 495 }),
        label: 'Confirm Order',
        style: { fill: '#3b82f6', stroke: '#2563eb', textColor: '#ffffff', strokeWidth: 1.5, strokeStyle: 'solid' as const, opacity: 1 },
      };
      const nPack = {
        ...createDiagramNodeFromKind('activityAction', { x: 562, y: 495 }),
        label: 'Pack Order',
        style: { fill: '#10b981', stroke: '#059669', textColor: '#ffffff', strokeWidth: 1.5, strokeStyle: 'solid' as const, opacity: 1 },
      };
      const nShip = {
        ...createDiagramNodeFromKind('activityAction', { x: 562, y: 575 }),
        label: 'Ship Order',
        style: { fill: '#10b981', stroke: '#059669', textColor: '#ffffff', strokeWidth: 1.5, strokeStyle: 'solid' as const, opacity: 1 },
      };
      const nReceive = {
        ...createDiagramNodeFromKind('activityAction', { x: 82, y: 575 }),
        label: 'Receive Delivery',
        style: { fill: '#8b5cf6', stroke: '#7c3aed', textColor: '#ffffff', strokeWidth: 1.5, strokeStyle: 'solid' as const, opacity: 1 },
      };
      const nEnd = createDiagramNodeFromKind('activityEnd', { x: 145, y: 650 });

      return [
        {
          id: 'page_1',
          name: 'Order Swimlanes',
          nodes: [
            laneCustomer,
            laneSystem,
            laneWarehouse,
            nStart,
            nPlace,
            nRecv,
            nPay,
            nCheck,
            nFail,
            nConfirm,
            nPack,
            nShip,
            nReceive,
            nEnd,
          ],
          edges: [
            { id: 'e1', source: nStart.id, target: nPlace.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#64748b' },
            { id: 'e2', source: nPlace.id, target: nRecv.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#64748b' },
            { id: 'e3', source: nRecv.id, target: nPay.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#64748b' },
            { id: 'e4', source: nPay.id, target: nCheck.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#64748b' },
            { id: 'e5', source: nCheck.id, target: nFail.id, label: 'No', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#f43f5e' },
            { id: 'e6', source: nCheck.id, target: nConfirm.id, label: 'Yes', edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#10b981' },
            { id: 'e7', source: nConfirm.id, target: nPack.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#64748b' },
            { id: 'e8', source: nPack.id, target: nShip.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#64748b' },
            { id: 'e9', source: nShip.id, target: nReceive.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#64748b' },
            { id: 'e10', source: nReceive.id, target: nEnd.id, edgeType: 'smoothstep', lineStyle: 'solid', startArrow: 'none', endArrow: 'arrow', stroke: '#64748b' },
          ],
        },
      ];
    },
  },
];
