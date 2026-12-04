import { mkdir, readFile, writeFile, rename, rm, stat, open, truncate, readdir } from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

export const MEDIA_FILE_LIMIT = 2 * 1024 ** 3;
export const MEDIA_CHUNK_SIZE = 8 * 1024 ** 2;
export const UPLOAD_RETENTION_MS = 7 * 86400000;
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
export function mediaFormat(data) {
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return { kind: 'photo', extension: '.jpg', mimeType: 'image/jpeg' };
  if (data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return { kind: 'photo', extension: '.png', mimeType: 'image/png' };
  if (data.subarray(0, 4).toString() === 'RIFF' && data.subarray(8, 12).toString() === 'WEBP') return { kind: 'photo', extension: '.webp', mimeType: 'image/webp' };
  if (['GIF87a', 'GIF89a'].includes(data.subarray(0, 6).toString())) return { kind: 'photo', extension: '.gif', mimeType: 'image/gif' };
  if (data.length >= 12 && data.subarray(4, 8).toString() === 'ftyp') return { kind: 'video', extension: '.mp4', mimeType: 'video/mp4' };
  fail(415, '仅支持 JPG、PNG、WebP、GIF 照片和 MP4 视频');
}

export async function createMediaUploadStore({ directory, commit, clock = Date.now }) {
  await mkdir(directory, { recursive: true });
  const busy = new Set();
  const withLock = async (id, action) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) fail(400, '上传编号不正确');
    if (busy.has(id)) fail(409, '此文件正在上传，请稍后重试');
    busy.add(id);
    try { return await action(join(directory, id)); } finally { busy.delete(id); }
  };
  const persist = async (dir, item) => {
    item.updatedAt = clock();
    await writeFile(join(dir, 'state.tmp'), JSON.stringify(item));
    await rename(join(dir, 'state.tmp'), join(dir, 'state.json'));
  };
  const load = async (dir) => {
    let item;
    try { item = JSON.parse(await readFile(join(dir, 'state.json'), 'utf8')); }
    catch (e) { if (e.code === 'ENOENT') fail(404, '上传记录不存在或已过期，请重新选择文件'); throw e; }
    if (clock() - item.updatedAt > UPLOAD_RETENTION_MS) { await rm(dir, { recursive: true, force: true }); fail(404, '上传记录已过期，请重新选择文件'); }
    // A crash can leave unacknowledged bytes at the end; only persisted offsets are resumable.
    if (!item.result) await truncate(join(dir, 'content.part'), item.offset);
    return item;
  };
  const view = (item) => ({ uploadId: item.id, offset: item.offset, size: item.size, chunkSize: MEDIA_CHUNK_SIZE, maxFileSize: MEDIA_FILE_LIMIT, result: item.result || null });
  return {
    async start(input, caregiver) {
      if (!Number.isSafeInteger(input.size) || input.size <= 0 || input.size > MEDIA_FILE_LIMIT) fail(413, '单个文件不能超过 2 GB，且不能为空');
      if (typeof input.filename !== 'string' || !input.filename.trim() || input.filename.length > 255) fail(400, '文件名不正确');
      if (typeof input.fingerprint !== 'string' || input.fingerprint.length > 2048 || !input.fingerprint) fail(400, '文件标识不正确');
      return withLock(input.uploadId, async (dir) => {
        let item;
        try { item = await load(dir); } catch (e) { if (e.status !== 404) throw e; }
        if (item) {
          if (item.size !== input.size || item.filename !== input.filename || item.fingerprint !== input.fingerprint) fail(409, '上传记录与所选文件不匹配');
        } else {
          await mkdir(dir, { recursive: true });
          await writeFile(join(dir, 'content.part'), '');
          item = { id: input.uploadId, size: input.size, filename: input.filename, fingerprint: input.fingerprint, caregiver, offset: 0 };
        }
        await persist(dir, item);
        return view(item);
      });
    },
    status(id) { return withLock(id, async (dir) => view(await load(dir))); },
    append(id, offset, req) {
      return withLock(id, async (dir) => {
        const item = await load(dir);
        if (item.result || !Number.isSafeInteger(offset) || offset !== item.offset) fail(409, '上传进度已变化，请同步后继续');
        const expected = Math.min(MEDIA_CHUNK_SIZE, item.size - item.offset);
        if (expected <= 0) fail(409, '文件已经传完，请保存');
        const declared = req.headers?.['content-length'];
        if (declared !== undefined && Number(declared) !== expected) fail(400, '分片大小不正确');
        let received = 0;
        const limit = new Transform({ transform(chunk, encoding, callback) {
          received += chunk.length;
          callback(received > expected ? Object.assign(new Error('分片超过允许大小'), { status: 413 }) : null, chunk);
        } });
        const file = join(dir, 'content.part');
        try {
          await pipeline(req, limit, createWriteStream(file, { flags: 'r+', start: item.offset }));
          if (received !== expected) fail(400, '分片不完整，请重试');
          item.offset += received;
          await persist(dir, item);
        } catch (e) { await truncate(file, offset); throw e; }
        return view(item);
      });
    },
    finish(id, fields) {
      return withLock(id, async (dir) => {
        const item = await load(dir);
        if (item.result) return item.result;
        if (item.offset !== item.size) fail(409, '文件尚未传完');
        const file = join(dir, 'content.part');
        const handle = await open(file, 'r');
        let header;
        try { const buffer = Buffer.alloc(12); const { bytesRead } = await handle.read(buffer, 0, 12, 0); header = buffer.subarray(0, bytesRead); }
        finally { await handle.close(); }
        const format = mediaFormat(header);
        const hash = createHash('sha256');
        for await (const chunk of createReadStream(file)) hash.update(chunk);
        const result = await commit({ ...item, ...format, file, checksum: hash.digest('hex'), fields });
        item.result = result;
        await persist(dir, item);
        await rm(file, { force: true });
        return result;
      });
    },
    async cleanup() {
      for (const entry of await readdir(directory, { withFileTypes: true })) {
        if (!entry.isDirectory() || busy.has(entry.name)) continue;
        const dir = join(directory, entry.name);
        // Lock cleanup against requests arriving while filesystem reads are pending.
        busy.add(entry.name);
        try {
          let updated;
          try { updated = JSON.parse(await readFile(join(dir, 'state.json'), 'utf8')).updatedAt; }
          catch { updated = (await stat(dir)).mtimeMs; }
          if (clock() - updated > UPLOAD_RETENTION_MS) await rm(dir, { recursive: true, force: true });
        } finally { busy.delete(entry.name); }
      }
    }
  };
}
