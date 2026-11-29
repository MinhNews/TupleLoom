import { SchemaModelSchema } from '@tupleloom/shared';
import { describe, expect, it } from 'vitest';
import { createStarterSchema } from '../src/core/templates/starterSchema';
import {
  convertErdToClassDiagram,
  parseCodeToEditableShapes,
} from '../src/features/diagram/codeToShapes';
import { DIAGRAM_TEMPLATES } from '../src/features/diagram/diagramTemplates';

describe('Diagram Studio Core (Mermaid/PlantUML Parser, ERD->Class & Templates)', () => {
  it('parses Mermaid flowchart syntax into editable diagram nodes and edges', () => {
    const graph = parseCodeToEditableShapes(
      'mermaid',
      `flowchart LR
        A([Start]) --> B[Validate]
        B --> C{OK?}
        C -->|Yes| D[(Database)]
        C -.->|No| E[Error]`,
    );

    expect(graph.nodes).toHaveLength(5);
    expect(graph.edges).toHaveLength(4);
    expect(graph.nodes.some((n) => n.kind === 'decision' && n.label === 'OK?')).toBe(true);
    expect(graph.nodes.some((n) => n.kind === 'cylinder' && n.label === 'Database')).toBe(true);
    expect(graph.edges.some((e) => e.label === 'Yes' && e.lineStyle === 'solid')).toBe(true);
    expect(graph.edges.some((e) => e.label === 'No' && e.lineStyle === 'dashed')).toBe(true);
  });

  it('parses PlantUML Use Case syntax into Actor and UseCase nodes', () => {
    const graph = parseCodeToEditableShapes(
      'plantuml',
      `@startuml
      actor Customer as c
      usecase "Place Order" as uc1
      c --> uc1
      @enduml`,
    );

    expect(graph.nodes.some((n) => n.kind === 'actor')).toBe(true);
    expect(graph.nodes.some((n) => n.kind === 'useCase' && n.label === 'Place Order')).toBe(true);
    expect(graph.edges).toHaveLength(1);
  });

  it('converts starter ERD schema into a UML Class Diagram cleanly', () => {
    const starter = createStarterSchema();
    const classGraph = convertErdToClassDiagram(starter);

    expect(classGraph.nodes).toHaveLength(starter.tables.length);
    expect(classGraph.edges).toHaveLength(starter.relations.length);
    expect(classGraph.nodes.every((n) => n.kind === 'umlClass')).toBe(true);
    expect(classGraph.nodes[0]?.attributes?.length).toBeGreaterThan(0);
  });

  it('builds all curated diagram templates cleanly and passes Cloud API SchemaModelSchema validation', () => {
    expect(DIAGRAM_TEMPLATES.length).toBeGreaterThanOrEqual(8);
    for (const tpl of DIAGRAM_TEMPLATES) {
      const pages = tpl.buildPages();
      expect(pages.length).toBeGreaterThanOrEqual(1);
      expect(pages[0]!.nodes.length).toBeGreaterThan(0);

      const candidate = {
        id: `diag_test_${tpl.id}`,
        name: tpl.nameEn,
        projectType: 'diagram' as const,
        engine: 'postgresql' as const,
        tables: [],
        relations: [],
        groups: [],
        notes: [],
        diagram: {
          activePageId: pages[0]!.id,
          pages,
        },
        updatedAt: new Date().toISOString(),
      };
      const parsed = SchemaModelSchema.safeParse(candidate);
      expect(parsed.success, `Template ${tpl.id} failed schema validation`).toBe(true);
    }
  });
});
