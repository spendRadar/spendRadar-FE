import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../app/lib/chatStream.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { streamChat } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
const original = globalThis.fetch;
const encoder = new TextEncoder();
function mockSse(text) {
  const bytes = encoder.encode(text);
  globalThis.fetch = async () => new Response(new ReadableStream({
    start(controller) { for (const byte of bytes) controller.enqueue(Uint8Array.of(byte)); controller.close(); },
  }), { headers: { 'Content-Type': 'text/event-stream' } });
}
try {
  const events = [];
  mockSse(': keepalive\r\n\r\nevent:delta\r\ndata:{"text":"식비는 "}\r\n\r\nevent:delta\ndata:{"text":"약 86만 원\\n이에요."}\n\nevent:done\ndata:{"status":"COMPLETED"}\n\n');
  await streamChat('질문', new AbortController().signal, e => events.push(e));
  assert.equal(events.filter(e => e.event === 'delta').map(e => e.data.text).join(''), '식비는 약 86만 원\n이에요.');
  assert.equal(events.at(-1).event, 'done');
  mockSse('event:delta\ndata:{"text":"일부"}\n\n');
  await assert.rejects(streamChat('질문', new AbortController().signal, () => {}), /끝까지/);
  mockSse('event:error\ndata:{"message":"연결 실패"}\n\n');
  await assert.rejects(streamChat('질문', new AbortController().signal, () => {}), /연결 실패/);
  globalThis.fetch = async () => new Response('{"message":"입력 확인"}', { status: 400 });
  await assert.rejects(streamChat('', new AbortController().signal, () => {}), /입력 확인/);
  console.log('PASS: byte-split Korean/CRLF, deltas, completion, truncated stream, server error, HTTP error');
} finally { globalThis.fetch = original; }
