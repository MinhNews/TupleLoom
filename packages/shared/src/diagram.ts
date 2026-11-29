import { z } from 'zod';

export const ProjectTypeSchema = z.enum(['database', 'diagram']);
export type ProjectType = z.infer<typeof ProjectTypeSchema>;

export const DiagramShapeKindSchema = z.enum([
  // Basic
  'rect',
  'roundedRect',
  'ellipse',
  'diamond',
  'triangle',
  'text',
  'stickyNote',
  'frame',
  // Flowchart
  'terminator',
  'process',
  'decision',
  'io',
  'document',
  'multiDocument',
  'cylinder',
  'subroutine',
  'manualInput',
  'delay',
  'connector',
  // Activity
  'activityStart',
  'activityEnd',
  'activityFlowFinal',
  'activityAction',
  'activityFork',
  'sendSignal',
  'acceptEvent',
  'swimlane',
  // UML Class
  'umlClass',
  'umlAbstractClass',
  'umlInterface',
  'umlEnum',
  'umlObject',
  'umlNote',
  'umlPackage',
  // Use Case
  'actor',
  'systemActor',
  'useCase',
  'systemBoundary',
  // Sequence
  'lifeline',
  'actorLifeline',
  'boundaryLifeline',
  'controlLifeline',
  'entityLifeline',
  'activation',
  'seqFragment',
  'destructionX',
  // State & DFD
  'stateNode',
  'compositeState',
  'dfdEntity',
  'dfdDataStore',
  // System Architecture
  'archWeb',
  'archMobile',
  'archGateway',
  'archService',
  'archDatabase',
  'archCache',
  'archQueue',
  'archStorage',
  'archFirewall',
  'archCdn',
  'archCloud',
  // Code-rendered (Mermaid / PlantUML)
  'codeBlock',
]);
export type DiagramShapeKind = z.infer<typeof DiagramShapeKindSchema>;

export const DiagramStrokeStyleSchema = z.enum(['solid', 'dashed', 'dotted']);
export type DiagramStrokeStyle = z.infer<typeof DiagramStrokeStyleSchema>;

export const DiagramArrowHeadSchema = z.enum([
  'none',
  'arrow',
  'openArrow',
  'inheritance',
  'diamondFilled',
  'diamondHollow',
]);
export type DiagramArrowHead = z.infer<typeof DiagramArrowHeadSchema>;

export const DiagramNodeStyleSchema = z.object({
  fill: z.string().optional(),
  stroke: z.string().optional(),
  strokeWidth: z.number().min(0).max(8).optional(),
  strokeStyle: DiagramStrokeStyleSchema.optional(),
  textColor: z.string().optional(),
  fontFamily: z.enum(['Inter', 'JetBrains Mono', 'Fira Code']).optional(),
  fontSize: z.number().min(9).max(40).optional(),
  fontWeight: z.enum(['normal', 'bold']).optional(),
  fontStyle: z.enum(['normal', 'italic']).optional(),
  textDecoration: z.enum(['none', 'underline']).optional(),
  textAlign: z.enum(['left', 'center', 'right']).optional(),
  borderRadius: z.number().min(0).max(999).optional(),
  opacity: z.number().min(0.1).max(1).optional(),
});
export type DiagramNodeStyle = z.infer<typeof DiagramNodeStyleSchema>;

export const DiagramNodeDefSchema = z.object({
  id: z.string().min(1),
  kind: DiagramShapeKindSchema,
  label: z.string().default(''),
  subtitle: z.string().optional(),
  attributes: z.array(z.string()).optional(),
  methods: z.array(z.string()).optional(),
  codeLanguage: z.enum(['mermaid', 'plantuml']).optional(),
  codeSource: z.string().optional(),
  renderedSvg: z.string().optional(),
  position: z.object({
    x: z.number(),
    y: z.number(),
  }),
  size: z.object({
    width: z.number().positive(),
    height: z.number().positive(),
  }),
  zIndex: z.number().optional(),
  locked: z.boolean().optional(),
  style: DiagramNodeStyleSchema.optional(),
});
export type DiagramNodeDef = z.infer<typeof DiagramNodeDefSchema>;

export const DiagramEdgeDefSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  sourceHandle: z.string().optional(),
  target: z.string().min(1),
  targetHandle: z.string().optional(),
  label: z.string().optional(),
  edgeType: z.enum(['smoothstep', 'bezier', 'straight']).default('smoothstep'),
  lineStyle: DiagramStrokeStyleSchema.default('solid'),
  stroke: z.string().optional(),
  strokeWidth: z.number().min(1).max(6).optional(),
  startArrow: DiagramArrowHeadSchema.default('none'),
  endArrow: DiagramArrowHeadSchema.default('arrow'),
  animated: z.boolean().optional(),
});
export type DiagramEdgeDef = z.infer<typeof DiagramEdgeDefSchema>;

export const DiagramPageSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  nodes: z.array(DiagramNodeDefSchema).default([]),
  edges: z.array(DiagramEdgeDefSchema).default([]),
});
export type DiagramPage = z.infer<typeof DiagramPageSchema>;

export const DiagramDocumentSchema = z.object({
  activePageId: z.string().min(1),
  pages: z.array(DiagramPageSchema).min(1),
});
export type DiagramDocument = z.infer<typeof DiagramDocumentSchema>;
