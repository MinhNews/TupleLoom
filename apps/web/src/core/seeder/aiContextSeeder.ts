import type { AiProvider, Language, SchemaModel } from '@tupleloom/shared';

export interface AiSeedRequest {
  provider: AiProvider;
  apiKey: string;
  model: string;
  schema: SchemaModel;
  projectContext: string;
  locale: Language;
  samplesPerTable?: number;
}

/**
 * Optional BYOK (Bring Your Own Key) strategy that asks Gemini or OpenAI
 * for domain-authentic sample records matching the user's real project description.
 * Results are then scaled up to N rows with 100% FK & UNIQUE guarantees by offlineSeeder.
 */
export async function fetchAiContextSamples(
  req: AiSeedRequest,
): Promise<Record<string, Record<string, unknown>[]>> {
  if (req.provider === 'none' || !req.apiKey.trim()) {
    throw new Error('Configure a Gemini or OpenAI API key in Settings -> AI Assistant first.');
  }

  const count = req.samplesPerTable ?? 8;
  const schemaSummary = req.schema.tables.map((t) => ({
    table: t.name,
    columns: t.columns
      .filter((c) => !c.isPrimaryKey && c.type !== 'UUID')
      .map((c) => `${c.name}:${c.type}`),
  }));

  const langInstruction =
    req.locale === 'vi'
      ? 'Use realistic Vietnamese names, products, and business terms where natural.'
      : 'Use realistic English names, products, and business terms.';

  const prompt = [
    `Generate realistic database seed samples for this project domain: "${req.projectContext}".`,
    langInstruction,
    `Return ONLY valid JSON object mapping each table name to an array of ${count} realistic objects containing ONLY the non-key columns listed below.`,
    `Schema: ${JSON.stringify(schemaSummary)}`,
  ].join('\n');

  let rawText = '';

  if (req.provider === 'gemini') {
    const modelName = req.model.trim() || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(req.apiKey.trim())}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini API error (${res.status}): ${await res.text()}`);
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
  } else {
    const modelName = req.model.trim() || 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${req.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: modelName,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'You are a database seed generator. Output strictly valid JSON.' },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI API error (${res.status}): ${await res.text()}`);
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    rawText = data.choices?.[0]?.message?.content ?? '{}';
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('AI response was not a valid JSON table map.');
  }

  return parsed as Record<string, Record<string, unknown>[]>;
}
