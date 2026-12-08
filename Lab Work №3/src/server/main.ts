import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createApp } from './composition.js';

const app = createApp({ webhookSecret: process.env['WEBHOOK_SECRET'] ?? 'dev-secret' });
const port = Number(process.env['PORT'] ?? 3000);
const pageUrl = new URL('../../../public/index.html', import.meta.url);

// Тонкий адаптер Node http → ShopController (вся логика — в контроллере).
createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0] ?? '/';

  // Витрина магазина (учебный интерфейс для демонстрации сценария).
  if (req.method === 'GET' && path === '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(await readFile(pageUrl));
    return;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(req.headers)) headers[k] = Array.isArray(v) ? v[0] : v;
  let rawBody = Buffer.concat(chunks).toString('utf8');
  let route = path;
  let method = req.method ?? 'GET';

  // Песочница платёжного провайдера: заменяет настоящего провайдера, который
  // сам подписал бы webhook. Только для разработки.
  if (method === 'POST' && path === '/dev/pay') {
    route = '/shop/payment-webhook';
    headers['x-signature'] = app.verifier.sign(rawBody);
  }

  const result = await app.controller.handle({ method, path: route, headers, rawBody });
  res.writeHead(result.status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(result.body));
}).listen(port, () => console.log(`Магазин: http://localhost:${port}  (API срез ФТ-05)`));
