import dagre from '@dagrejs/dagre';
import type {
  AiProvider,
  DiagramEdgeDef,
  DiagramNodeDef,
  DiagramPage,
  DiagramShapeKind,
} from '@tupleloom/shared';
import { DiagramShapeKindSchema } from '@tupleloom/shared';
import { createDiagramNodeFromKind } from './shapeCatalog';

export interface AiDiagramRequest {
  provider: AiProvider;
  apiKey: string;
  model: string;
  prompt: string;
  mode: 'shapes' | 'mermaid';
  currentPage: DiagramPage;
  language: 'vi' | 'en';
}

export interface AiDiagramResult {
  summary: string;
  mode: 'shapes' | 'mermaid';
  nodes?: DiagramNodeDef[];
  edges?: DiagramEdgeDef[];
  mermaidCode?: string;
}

const VALID_KINDS = new Set<string>(DiagramShapeKindSchema.options);

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json|mermaid)?\s*([\s\S]*?)```/i);
  return (fenced ? fenced[1]! : trimmed).trim();
}

function sanitizeMermaidOutput(raw: string): string {
  let code = stripCodeFences(raw)
    .replace(/[→⇒➔➜]/g, '-->')
    .replace(/[←⇐]/g, '<--');

  // Fix common hallucinated diagram headers that Mermaid.js does not support
  if (/^\s*(activityDiagram|usecaseDiagram|componentDiagram|deploymentDiagram)\b/i.test(code)) {
    code = code.replace(
      /^\s*(activityDiagram|usecaseDiagram|componentDiagram|deploymentDiagram)\b[^\n]*/i,
      'flowchart TD',
    );
  }
  return code.trim();
}

function buildSystemPrompt(mode: 'shapes' | 'mermaid', language: 'vi' | 'en'): string {
  if (mode === 'mermaid') {
    return `You are a Mermaid v11 diagram expert. Return ONLY valid Mermaid code (no markdown fences, no explanations).
STRICT RULES:
1. The FIRST line MUST be one of these exact valid Mermaid keywords: "flowchart TD", "flowchart LR", "sequenceDiagram", "classDiagram", "stateDiagram-v2", "erDiagram", "gantt", or "mindmap".
2. NEVER invent unsupported headers like "activityDiagram", "usecaseDiagram", or "componentDiagram". For Activity Diagrams, Use Case Diagrams, or vertical workflows, ALWAYS use "flowchart TD" (top-down) or "stateDiagram-v2".
3. ALWAYS use ASCII arrows ("-->", "-.->", "->>", "-->>"). NEVER use Unicode arrows like "→".
4. ALWAYS wrap node labels in double quotes when they contain spaces, punctuation, slashes, or Vietnamese characters, e.g. A(["Bắt đầu"]) --> B["Xem giỏ hàng / Thanh toán"] --> C{"Đã đăng nhập?"}.
5. Use simple short ASCII node IDs (A, B, C, Start, Pay, End).
Use clean labels in ${language === 'vi' ? 'Vietnamese' : 'English'}.`;
  }

  return `You are a software & system diagram architect. Return ONLY a valid JSON object (no markdown fences, no prose) with this exact shape:
{
  "summary": "1-sentence summary in ${language === 'vi' ? 'Vietnamese' : 'English'}",
  "nodes": [
    {
      "id": "n1",
      "kind": "terminator|process|decision|io|document|cylinder|activityStart|activityEnd|activityAction|umlClass|umlInterface|umlEnum|actor|useCase|systemBoundary|archWeb|archMobile|archGateway|archService|archDatabase|archCache|archQueue|archStorage|archCloud|roundedRect|stickyNote",
      "label": "Short title",
      "subtitle": "Optional short subtitle",
      "lane": "Optional swimlane role name (e.g. Customer, System, Warehouse) when drawing an activity/swimlane diagram",
      "attributes": ["optional UML class fields"],
      "methods": ["optional UML class methods"]
    }
  ],
  "edges": [
    { "source": "n1", "target": "n2", "label": "Optional label", "dashed": false }
  ]
}
Keep labels concise, logical, and in ${language === 'vi' ? 'Vietnamese' : 'English'}.`;
}

async function callLlm(
  provider: AiProvider,
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
): Promise<string> {
  if (provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.35 },
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini API HTTP ${res.status}: ${(await res.text()).slice(0, 160)}`);
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  }

  if (provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model || 'gpt-4o-mini',
        temperature: 0.35,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI API HTTP ${res.status}: ${(await res.text()).slice(0, 160)}`);
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return data.choices?.[0]?.message?.content ?? '';
  }

  throw new Error('No AI provider configured.');
}

export async function generateDiagramWithAi(req: AiDiagramRequest): Promise<AiDiagramResult> {
  const existingSummary =
    req.mode === 'shapes' && req.currentPage.nodes.length > 0
      ? `\n\nCurrent canvas has ${req.currentPage.nodes.length} nodes: ${req.currentPage.nodes
          .slice(0, 20)
          .map((n) => `${n.id}(${n.kind}: "${n.label}")`)
          .join(', ')}. Incorporate or update them if the user asks for edits.`
      : '';

  const rawText = await callLlm(
    req.provider,
    req.apiKey,
    req.model,
    buildSystemPrompt(req.mode, req.language),
    `${req.prompt}${existingSummary}`,
  );

  const cleaned = stripCodeFences(rawText);

  if (req.mode === 'mermaid') {
    const mermaidCode = sanitizeMermaidOutput(rawText);
    if (!mermaidCode) throw new Error('AI returned empty Mermaid code.');
    return {
      mode: 'mermaid',
      summary:
        req.language === 'vi'
          ? 'Đã tạo sơ đồ Mermaid và chèn lên bảng vẽ.'
          : 'Generated Mermaid diagram and placed it on canvas.',
      mermaidCode,
    };
  }

  const parsed = JSON.parse(cleaned) as {
    summary?: string;
    nodes?: {
      id?: string;
      kind?: string;
      label?: string;
      subtitle?: string;
      lane?: string;
      attributes?: string[];
      methods?: string[];
    }[];
    edges?: { source?: string; target?: string; label?: string; dashed?: boolean }[];
  };

  if (!Array.isArray(parsed.nodes) || parsed.nodes.length === 0) {
    throw new Error('AI did not return any diagram nodes.');
  }

  const idMap = new Map<string, string>();
  const laneByNodeId = new Map<string, string>();
  const laneOrder: string[] = [];

  const builtNodes: DiagramNodeDef[] = parsed.nodes
    .filter((raw) => raw.kind !== 'swimlane')
    .map((raw, idx) => {
      const kind: DiagramShapeKind =
        raw.kind && VALID_KINDS.has(raw.kind) ? (raw.kind as DiagramShapeKind) : 'process';
      const node = createDiagramNodeFromKind(kind, { x: 100 + idx * 40, y: 100 });
      node.label = raw.label?.trim() || `Node ${idx + 1}`;
      if (raw.subtitle) node.subtitle = raw.subtitle;
      if (Array.isArray(raw.attributes)) node.attributes = raw.attributes;
      if (Array.isArray(raw.methods)) node.methods = raw.methods;
      if (raw.id) idMap.set(raw.id, node.id);
      const laneName = raw.lane?.trim();
      if (laneName) {
        laneByNodeId.set(node.id, laneName);
        if (!laneOrder.includes(laneName)) laneOrder.push(laneName);
      }
      return node;
    });

  const builtEdges: DiagramEdgeDef[] = (parsed.edges ?? [])
    .map((e, idx): DiagramEdgeDef | null => {
      const src = e.source ? idMap.get(e.source) : undefined;
      const tgt = e.target ? idMap.get(e.target) : undefined;
      if (!src || !tgt) return null;
      return {
        id: `de_ai_${idx}_${Date.now().toString(36)}`,
        source: src,
        target: tgt,
        label: e.label || undefined,
        edgeType: 'smoothstep',
        lineStyle: e.dashed ? 'dashed' : 'solid',
        stroke: '#64748b',
        strokeWidth: 2,
        startArrow: 'none',
        endArrow: 'arrow',
      };
    })
    .filter((e): e is DiagramEdgeDef => e !== null);

  // If AI assigned swimlane roles, create flush vertical swimlane columns and lay out nodes top-to-bottom per lane
  if (laneOrder.length >= 2) {
    const lanePalette = [
      { stroke: '#8b5cf6', fill: 'rgba(139, 92, 246, 0.05)' },
      { stroke: '#3b82f6', fill: 'rgba(59, 130, 246, 0.05)' },
      { stroke: '#10b981', fill: 'rgba(16, 185, 129, 0.05)' },
      { stroke: '#f59e0b', fill: 'rgba(245, 158, 11, 0.05)' },
      { stroke: '#ec4899', fill: 'rgba(236, 72, 153, 0.05)' },
    ];
    const laneWidth = 250;
    const startX = 60;
    const startY = 40;
    const rowStepY = 96;

    const positionedContent: DiagramNodeDef[] = builtNodes.map((n, stepIdx) => {
      const laneName = laneByNodeId.get(n.id) ?? laneOrder[0]!;
      const laneIdx = Math.max(0, laneOrder.indexOf(laneName));
      const laneCenterX = startX + laneIdx * laneWidth + laneWidth / 2;
      return {
        ...n,
        position: {
          x: Math.round(laneCenterX - n.size.width / 2),
          y: startY + 64 + stepIdx * rowStepY,
        },
      };
    });

    const totalHeight = Math.max(460, 120 + builtNodes.length * rowStepY);
    const laneNodes: DiagramNodeDef[] = laneOrder.map((laneName, idx) => {
      const col = lanePalette[idx % lanePalette.length]!;
      const lane = createDiagramNodeFromKind('swimlane', {
        x: startX + idx * laneWidth,
        y: startY,
      });
      lane.label = laneName;
      lane.size = { width: laneWidth, height: totalHeight };
      lane.zIndex = -10;
      lane.style = {
        ...(lane.style ?? {}),
        stroke: col.stroke,
        fill: col.fill,
      };
      return lane;
    });

    return {
      mode: 'shapes',
      summary:
        parsed.summary ||
        (req.language === 'vi'
          ? `Đã tạo ${laneNodes.length} làn Swimlane cùng ${positionedContent.length} bước xử lý.`
          : `Generated ${laneNodes.length} Swimlanes with ${positionedContent.length} steps.`),
      nodes: [...laneNodes, ...positionedContent],
      edges: builtEdges,
    };
  }

  // Auto-layout generated shapes cleanly with dagre
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', nodesep: 56, ranksep: 84 });
  for (const n of builtNodes) {
    g.setNode(n.id, { width: n.size.width, height: n.size.height });
  }
  for (const e of builtEdges) {
    g.setEdge(e.source, e.target);
  }
  dagre.layout(g);

  const positionedNodes = builtNodes.map((n) => {
    const pos = g.node(n.id) as { x: number; y: number } | undefined;
    if (!pos) return n;
    return {
      ...n,
      position: {
        x: Math.round(pos.x - n.size.width / 2) + 80,
        y: Math.round(pos.y - n.size.height / 2) + 80,
      },
    };
  });

  return {
    mode: 'shapes',
    summary:
      parsed.summary ||
      (req.language === 'vi'
        ? `Đã tạo ${positionedNodes.length} khối và ${builtEdges.length} đường nối lên bảng vẽ.`
        : `Generated ${positionedNodes.length} shapes and ${builtEdges.length} connectors.`),
    nodes: positionedNodes,
    edges: builtEdges,
  };
}
