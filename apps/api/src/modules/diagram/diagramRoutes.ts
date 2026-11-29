import zlib from 'node:zlib';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

const PLANTUML_ALPHABET =
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';

function append3Bytes(b1: number, b2: number, b3: number): string {
  const c1 = b1 >> 2;
  const c2 = ((b1 & 0x3) << 4) | (b2 >> 4);
  const c3 = ((b2 & 0xf) << 2) | (b3 >> 6);
  const c4 = b3 & 0x3f;
  return (
    (PLANTUML_ALPHABET[c1 & 0x3f] ?? '') +
    (PLANTUML_ALPHABET[c2 & 0x3f] ?? '') +
    (PLANTUML_ALPHABET[c3 & 0x3f] ?? '') +
    (PLANTUML_ALPHABET[c4 & 0x3f] ?? '')
  );
}

export function encodePlantUml(source: string): string {
  const deflated = zlib.deflateRawSync(Buffer.from(source, 'utf8'), { level: 9 });
  let out = '';
  for (let i = 0; i < deflated.length; i += 3) {
    const b1 = deflated[i] ?? 0;
    const b2 = deflated[i + 1] ?? 0;
    const b3 = deflated[i + 2] ?? 0;
    out += append3Bytes(b1, b2, b3);
  }
  return out;
}

const PlantUmlRequestSchema = z.object({
  code: z.string().min(1).max(30_000),
  serverUrl: z.string().url().optional(),
});

export function registerDiagramRoutes(app: FastifyInstance): void {
  app.post('/api/diagram/plantuml', async (request, reply) => {
    const parsed = PlantUmlRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid PlantUML request payload.' });
    }

    const base = (parsed.data.serverUrl?.trim() || 'https://www.plantuml.com/plantuml').replace(
      /\/+$/,
      '',
    );
    let urlObj: URL;
    try {
      urlObj = new URL(base);
    } catch {
      return reply.status(400).send({ error: 'Invalid PlantUML server URL.' });
    }

    if (urlObj.protocol !== 'https:' && urlObj.protocol !== 'http:') {
      return reply.status(400).send({ error: 'PlantUML server URL must use http or https.' });
    }

    const encoded = encodePlantUml(parsed.data.code);
    const targetUrl = `${base}/svg/${encoded}`;

    try {
      const upstream = await fetch(targetUrl, {
        headers: { Accept: 'image/svg+xml, text/plain;q=0.9' },
      });
      if (!upstream.ok) {
        return reply
          .status(502)
          .send({ error: `PlantUML server responded with HTTP ${upstream.status}.` });
      }
      const svg = await upstream.text();
      if (!svg.includes('<svg')) {
        return reply.status(422).send({ error: 'PlantUML did not return valid SVG output.' });
      }
      return reply.send({ svg });
    } catch (err: unknown) {
      return reply.status(502).send({
        error: err instanceof Error ? err.message : 'Failed to reach PlantUML server.',
      });
    }
  });
}
