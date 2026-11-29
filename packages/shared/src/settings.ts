import { z } from 'zod';
import { EngineTypeSchema } from './schema.js';

export const LanguageSchema = z.enum(['vi', 'en']);
export type Language = z.infer<typeof LanguageSchema>;

export const ThemeModeSchema = z.enum(['dark', 'light', 'system']);
export type ThemeMode = z.infer<typeof ThemeModeSchema>;

export const AccentColorSchema = z.enum([
  'indigo',
  'emerald',
  'cyan',
  'amber',
  'rose',
  'violet',
]);
export type AccentColor = z.infer<typeof AccentColorSchema>;

export const CanvasGridStyleSchema = z.enum(['dots', 'lines', 'none']);
export type CanvasGridStyle = z.infer<typeof CanvasGridStyleSchema>;

export const EdgeStyleSchema = z.enum(['smoothstep', 'bezier', 'straight']);
export type EdgeStyle = z.infer<typeof EdgeStyleSchema>;

export const LayoutDirectionSchema = z.enum(['LR', 'TB']);
export type LayoutDirection = z.infer<typeof LayoutDirectionSchema>;

export const MouseWheelBehaviorSchema = z.enum(['zoom', 'pan']);
export type MouseWheelBehavior = z.infer<typeof MouseWheelBehaviorSchema>;

export const GridSizeSchema = z.union([z.literal(8), z.literal(16), z.literal(24)]);
export type GridSize = z.infer<typeof GridSizeSchema>;

export const AiProviderSchema = z.enum(['none', 'gemini', 'openai']);
export type AiProvider = z.infer<typeof AiProviderSchema>;

export const AppSettingsSchema = z.object({
  general: z.object({
    language: LanguageSchema.default('en'),
    theme: ThemeModeSchema.default('light'),
    accentColor: AccentColorSchema.default('indigo'),
    showWelcomeTips: z.boolean().default(true),
  }),
  editor: z.object({
    fontFamily: z.enum(['JetBrains Mono', 'Fira Code', 'Cascadia Code', 'monospace']).default('JetBrains Mono'),
    fontSize: z.number().int().min(11).max(22).default(13),
    tabSize: z.union([z.literal(2), z.literal(4)]).default(2),
    wordWrap: z.boolean().default(false),
    lineNumbers: z.boolean().default(true),
    autoFormatOnSave: z.boolean().default(false),
  }),
  canvas: z.object({
    gridStyle: CanvasGridStyleSchema.default('dots'),
    gridSize: GridSizeSchema.default(16),
    snapToGrid: z.boolean().default(true),
    mouseWheelBehavior: MouseWheelBehaviorSchema.default('zoom'),
    edgeStyle: EdgeStyleSchema.default('smoothstep'),
    showColumnTypes: z.boolean().default(true),
    showMinimap: z.boolean().default(true),
    autoLayoutDirection: LayoutDirectionSchema.default('LR'),
  }),
  engine: z.object({
    defaultEngine: EngineTypeSchema.default('postgresql'),
    defaultSeedRows: z.number().int().min(1).max(50000).default(100),
    fakerLocale: LanguageSchema.default('en'),
    queryTimeoutMs: z.number().int().min(1000).max(60000).default(15000),
  }),
  ai: z.object({
    provider: AiProviderSchema.default('none'),
    apiKey: z.string().default(''),
    model: z.string().default('gemini-2.5-flash'),
    plantUmlServerUrl: z.string().default('https://www.plantuml.com/plantuml'),
  }),
});
export type AppSettings = z.infer<typeof AppSettingsSchema>;

export const DEFAULT_SETTINGS: AppSettings = AppSettingsSchema.parse({
  general: {},
  editor: {},
  canvas: {},
  engine: {},
  ai: {},
});
