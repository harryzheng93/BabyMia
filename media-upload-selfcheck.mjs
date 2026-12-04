import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, appendFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { createMediaUploadStore, MEDIA_CHUNK_SIZE, MEDIA_FILE_LIMIT, UPLOAD_RETENTION_MS } from './media-upload-store.mjs';
const dir = await mkdtemp(join(tmpdir(), 'babymia-upload-test-'));
let clock = Date.now(); let commits = 0;
const commit = async item => { commits++; assert.equal(item.checksum, createHash('sha256').update(await readFile(item.file)).digest('hex')); return { success: true, item: { size: item.size, kind: item.kind, batchId: item.fields.batchId } }; };
const make = () => createMediaUploadStore({ directory: dir, commit, clock: () => clock });
const body = data => Readable.from([data]);
const input = size => ({ uploadId: randomUUID(), filename: '测试.mp4', size, fingerprint: randomUUID() });
try {
  let store = await make();
  const max = input(MEDIA_FILE_LIMIT); assert.equal((await store.start(max, '测试')).size, 2147483648);
  await assert.rejects(store.start(input(MEDIA_FILE_LIMIT + 1), '测试'), e => e.status === 413);
  await assert.rejects(store.start(input(0), '测试'), e => e.status === 413);
  await assert.rejects(store.status('../bad'), e => e.status === 400);
  const data = Buffer.alloc(MEDIA_CHUNK_SIZE + 12345, 7); Buffer.from('ftypisom').copy(data,4);
  const item = input(data.length); await store.start(item, '测试');
  await assert.rejects(store.finish(item.uploadId, {}), e => e.status === 409);
  await assert.rejects(store.append(item.uploadId, 1, body(data.subarray(0, MEDIA_CHUNK_SIZE))), e => e.status === 409);
  // A network error after a partial stream must not advance the durable offset.
  const broken = Readable.from((async function*(){ yield data.subarray(0,65536); throw new Error('network interrupted'); })());
  await assert.rejects(store.append(item.uploadId, 0, broken));
  assert.equal((await store.status(item.uploadId)).offset, 0);
  assert.equal((await stat(join(dir,item.uploadId,'content.part'))).size,0);
  await assert.rejects(store.append(item.uploadId, 0, body(data.subarray(0, 100))), e => e.status === 400);
  assert.equal((await store.status(item.uploadId)).offset,0);
  await store.append(item.uploadId, 0, body(data.subarray(0,MEDIA_CHUNK_SIZE)));
  // Simulate a crash after bytes reached disk but before the offset was committed.
  await appendFile(join(dir,item.uploadId,'content.part'), 'uncommitted-tail');
  store = await make();
  assert.equal((await store.start(item,'另一位照护者')).offset,MEDIA_CHUNK_SIZE);
  assert.equal((await stat(join(dir,item.uploadId,'content.part'))).size,MEDIA_CHUNK_SIZE);
  await assert.rejects(store.start({...item,fingerprint:'wrong-file'},'测试'),e=>e.status===409);
  await store.append(item.uploadId,MEDIA_CHUNK_SIZE,body(data.subarray(MEDIA_CHUNK_SIZE)));
  const result = await store.finish(item.uploadId,{batchId:'same-batch'});
  assert.equal(result.item.kind,'video'); assert.equal(result.item.size,data.length); assert.equal(commits,1);
  assert.deepEqual(await store.finish(item.uploadId,{}), result); assert.equal(commits,1);
  assert.deepEqual((await store.status(item.uploadId)).result,result);
  await assert.rejects(stat(join(dir,item.uploadId,'content.part')),e=>e.code==='ENOENT');
  const bad = input(12); await store.start(bad,'测试'); await store.append(bad.uploadId,0,body(Buffer.alloc(12))); await assert.rejects(store.finish(bad.uploadId,{}),e=>e.status===415);
  const oversized = input(12); await store.start(oversized,'测试'); await assert.rejects(store.append(oversized.uploadId,0,body(Buffer.alloc(13))),e=>e.status===413);
  clock += UPLOAD_RETENTION_MS + 1; await store.cleanup(); await assert.rejects(store.status(item.uploadId),e=>e.status===404); await assert.rejects(store.status(max.uploadId),e=>e.status===404);
  console.log('Media upload selfcheck passed: 2 GiB boundary, chunk streaming, interruption rollback, restart recovery, idempotent finish, validation and expiry');
} finally { await rm(dir,{recursive:true,force:true}); }
