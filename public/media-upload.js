/* Resumable uploads also work on the NAS's plain HTTP origin (no secure-context APIs required). */
window.BabyMiaUploads = (() => {
  const MAX_FILE_SIZE = 2 * 1024 ** 3;
  const RETENTION = 7 * 86400000;
  const STORAGE_KEY = 'babymia:album-uploads';
  let records = {};
  try { records = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); if (!records || Array.isArray(records) || typeof records !== 'object') records = {}; } catch {}
  const persist = () => {
    records = Object.fromEntries(Object.entries(records).filter(([, value]) => value && Date.now() - value.updatedAt < RETENTION).sort((a,b) => b[1].updatedAt - a[1].updatedAt).slice(0, 100));
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); } catch { /* Current-page retries still work when browser storage is unavailable. */ }
  };
  const newId = () => {
    const bytes = crypto.getRandomValues(new Uint8Array(16)); bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
    const hex = [...bytes].map(n => n.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
  };
  const aborted = () => new DOMException('上传已暂停', 'AbortError');
  async function fingerprint(file) {
    const positions = [0, Math.max(0, Math.floor(file.size / 2) - 16), Math.max(0, file.size - 32)];
    const samples = [];
    for (const start of positions) samples.push([...new Uint8Array(await file.slice(start, start + 32).arrayBuffer())].map(n => n.toString(16).padStart(2, '0')).join(''));
    return JSON.stringify([file.name, file.size, file.lastModified, ...samples]);
  }
  function sendChunk(url, blob, offset, signal, progress) {
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(aborted());
      const xhr = new XMLHttpRequest();
      const cancel = () => xhr.abort();
      const done = (action, value) => { signal.removeEventListener('abort', cancel); action(value); };
      xhr.open('PUT', url);
      xhr.timeout = 180000;
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.setRequestHeader('Upload-Offset', String(offset));
      xhr.upload.onprogress = (event) => progress(offset + event.loaded);
      xhr.onload = () => {
        let body = {}; try { body = JSON.parse(xhr.responseText); } catch {}
        if (xhr.status >= 200 && xhr.status < 300) done(resolve, body);
        else done(reject, Object.assign(new Error(body.error || '分片上传失败'), { status: xhr.status }));
      };
      xhr.onerror = () => done(reject, new Error('网络中断，请继续上传'));
      xhr.ontimeout = () => done(reject, new Error('上传超时，请继续上传'));
      xhr.onabort = () => done(reject, aborted());
      signal.addEventListener('abort', cancel, { once: true });
      xhr.send(blob);
    });
  }
  async function upload(file, { request, batchId, description, signal, onProgress }) {
    if (!file.size || file.size > MAX_FILE_SIZE) throw new Error(file.name + '：单个文件不能超过 2 GB，且不能为空');
    const key = await fingerprint(file);
    let record = records[key];
    if (!record || Date.now() - record.updatedAt > RETENTION) record = { uploadId: newId(), batchId, updatedAt: Date.now() };
    records[key] = record; persist();
    const url = '/api/family-media/uploads/' + record.uploadId;
    const init = () => request('/api/family-media/uploads', { method: 'POST', signal, body: JSON.stringify({ uploadId: record.uploadId, filename: file.name, size: file.size, fingerprint: key }) });
    let state = await init();
    onProgress(state.offset);
    let failures = 0;
    while (!state.result && state.offset < file.size) {
      if (signal.aborted) throw aborted();
      try {
        const end = Math.min(file.size, state.offset + state.chunkSize);
        state = await sendChunk(url, file.slice(state.offset, end), state.offset, signal, onProgress);
        failures = 0;
        record.updatedAt = Date.now(); persist();
        onProgress(state.offset);
      } catch (e) {
        if (signal.aborted || e.name === 'AbortError') throw aborted();
        if ((e.status && e.status !== 409 && e.status < 500) || ++failures >= 3) throw e;
        await new Promise(resolve => setTimeout(resolve, 500 * failures));
        // An acknowledgement can be lost after the chunk was committed. Trust the server's offset.
        state = await request(url, { signal });
        onProgress(state.offset);
      }
    }
    if (signal.aborted) throw aborted();
    onProgress(file.size);
    const result = state.result || await request(url + '/complete', { method: 'POST', signal, body: JSON.stringify({ batchId: record.batchId, description }) });
    record.updatedAt = Date.now(); record.completed = true; persist();
    return result;
  }
  async function prepare(files, fallbackBatchId) {
    const keys = await Promise.all(files.map(fingerprint));
    const pending = keys.map(key => records[key]).find(record => record && !record.completed && Date.now() - record.updatedAt < RETENTION);
    const batchId = pending?.batchId || fallbackBatchId;
    keys.forEach(key => {
      if (!records[key] || Date.now() - records[key].updatedAt >= RETENTION) records[key] = { uploadId: newId(), batchId, updatedAt: Date.now() };
      else if (!records[key].completed) records[key].batchId = batchId;
    });
    persist();
    return batchId;
  }
  return { upload, prepare, MAX_FILE_SIZE };
})();
