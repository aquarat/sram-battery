import './style.css';
import { parseBatteryCode } from './parser.js';

const $ = id => document.getElementById(id);
const video = $('video');
const storageKey = 'sram-batteries-v1';
let stream;
let generation = 0;
let timer;
let current;
let worker;
let requestID = 0;
const pending = new Map();
let batteries = [];
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(saved)) batteries = saved.filter(item =>
    item && typeof item.raw === 'string' && typeof item.name === 'string' &&
    typeof item.notes === 'string' && typeof item.format === 'string');
} catch { /* Storage may be unavailable or contain an older invalid value. */ }

function status(message, error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}

function resetWorker(message) {
  worker?.terminate();
  worker = null;
  for (const { reject, timeout } of pending.values()) {
    clearTimeout(timeout);
    reject(new Error(message));
  }
  pending.clear();
}

function decode(image) {
  if (!worker) {
    worker = new Worker(new URL('./decode-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const task = pending.get(data.id);
      if (!task) return;
      clearTimeout(task.timeout);
      pending.delete(data.id);
      if (data.error) task.reject(new Error(data.error));
      else task.resolve(data.results);
    };
    worker.onerror = () => resetWorker('Could not load the barcode reader. Reload the page and try again.');
  }
  return new Promise((resolve, reject) => {
    const id = ++requestID;
    const timeout = setTimeout(() => resetWorker('The barcode reader timed out. Please try again.'), 30000);
    pending.set(id, { resolve, reject, timeout });
    worker.postMessage({ id, image }, [image.data.buffer]);
  });
}

function imagePixels(source, width, height, maxSide = 2200, crop = null) {
  const [x, y, w, h] = crop || [0, 0, width, height];
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, x, y, w, h, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function stopCamera(message) {
  generation++;
  clearTimeout(timer);
  stream?.getTracks().forEach(track => track.stop());
  stream = null;
  video.srcObject = null;
  $('start').hidden = false;
  $('start').disabled = false;
  $('stop').hidden = true;
  $('camera-options').hidden = true;
  $('reticle').hidden = true;
  $('camera-placeholder').hidden = false;
  if (message) status(message);
}

async function startCamera(deviceId) {
  stopCamera();
  const token = generation;
  if (!navigator.mediaDevices?.getUserMedia) {
    status('Camera access needs HTTPS and a supported browser. You can still choose a photo or paste a code.', true);
    return;
  }
  $('start').disabled = true;
  $('start').hidden = true;
  $('stop').hidden = false;
  status('Allow camera access when your browser asks…');
  try {
    const acquired = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }),
        width: { ideal: 1920 },
        height: { ideal: 1440 },
      },
    });
    if (token !== generation) {
      acquired.getTracks().forEach(track => track.stop());
      return;
    }
    stream = acquired;
    video.srcObject = stream;
    await video.play();
    if (token !== generation) return;
    $('camera-placeholder').hidden = true;
    $('reticle').hidden = false;
    $('camera-options').hidden = false;
    const track = stream.getVideoTracks()[0];
    const capabilities = track.getCapabilities?.() || {};
    $('zoom-control').hidden = !capabilities.zoom;
    if (capabilities.zoom) {
      $('zoom').min = capabilities.zoom.min;
      $('zoom').max = Math.min(capabilities.zoom.max, 8);
      $('zoom').step = capabilities.zoom.step || 0.1;
      $('zoom').value = track.getSettings().zoom || capabilities.zoom.min;
    }
    $('torch').hidden = !capabilities.torch;
    $('torch').setAttribute('aria-pressed', 'false');
    $('torch').textContent = 'Light on';
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (token !== generation) return;
      $('camera').replaceChildren(...devices.filter(d => d.kind === 'videoinput').map((d, i) => {
        const option = document.createElement('option');
        option.value = d.deviceId;
        option.textContent = d.label || `Camera ${i + 1}`;
        option.selected = d.deviceId === track.getSettings().deviceId;
        return option;
      }));
    } catch { /* Some browsers allow capture but not enumeration. */ }
    status('Point at one battery code. Hold steady while it focuses.');
    scanFrame(token);
  } catch (error) {
    if (token !== generation) return;
    stopCamera();
    const messages = {
      NotAllowedError: 'Camera permission was denied. Allow it in your browser’s site settings, or choose a photo.',
      NotFoundError: 'No camera was found. Choose a photo or paste a code instead.',
      NotReadableError: 'The camera is busy. Close other camera apps and try again.',
      OverconstrainedError: 'That camera is unavailable. Try Scan a battery again.',
    };
    status(messages[error.name] || `Could not open camera: ${error.message}`, true);
  }
}

async function scanFrame(token) {
  if (token !== generation || !stream) return;
  try {
    if (video.readyState >= 2 && video.videoWidth) {
      const results = await decode(imagePixels(video, video.videoWidth, video.videoHeight));
      if (token !== generation) return;
      if (results.length) {
        stopCamera();
        presentResults(results);
        return;
      }
    }
    if (token === generation) timer = setTimeout(() => scanFrame(token), 200);
  } catch (error) {
    if (token !== generation) return;
    stopCamera();
    status(error.message, true);
  }
}

function presentResults(results) {
  const unique = [...new Map(results.map(item => [item.text, item])).values()];
  $('choices')?.remove();
  if (unique.length === 1) {
    showResult(unique[0].text, unique[0].format);
    status('Code read. Scan another battery whenever you’re ready.');
    return;
  }
  const choices = document.createElement('div');
  choices.id = 'choices';
  choices.className = 'card';
  const title = document.createElement('h2');
  title.textContent = 'More than one code found';
  choices.append(title);
  for (const result of unique) {
    const button = document.createElement('button');
    button.textContent = `${result.format}: ${result.text.slice(0, 100)}`;
    button.onclick = () => {
      choices.remove();
      showResult(result.text, result.format);
    };
    choices.append(button);
  }
  $('result').before(choices);
  status('Choose the battery code from the results below.');
}

async function scanPhoto(file) {
  stopCamera();
  const token = generation;
  $('start').disabled = true;
  status('Reading photo on your device…');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (token !== generation) return;
    const w = image.naturalWidth, h = image.naturalHeight;
    let results = await decode(imagePixels(image, w, h, 3200));
    // Overlapping full-resolution tiles preserve small label detail in large photos.
    if (!results.length) {
      for (const [x, y] of [[0, 0], [w * .4, 0], [0, h * .4], [w * .4, h * .4]]) {
        if (token !== generation) return;
        results = await decode(imagePixels(image, w, h, 2400, [x, y, w * .6, h * .6]));
        if (results.length) break;
      }
    }
    if (token !== generation) return;
    if (results.length) presentResults(results);
    else status('No readable code found. Try a sharper, closer photo with the whole square visible and less glare.', true);
  } catch (error) {
    if (token === generation) status(`Could not read this photo. Try a JPEG or PNG close-up. ${error.message}`, true);
  } finally {
    URL.revokeObjectURL(url);
    if (token === generation) $('start').disabled = false;
    $('photo').value = '';
  }
}

function showResult(raw, format = 'Pasted text') {
  current = { raw, format };
  const parsed = parseBatteryCode(raw);
  $('result').hidden = false;
  $('format').textContent = format;
  $('date').textContent = parsed.dateLabel;
  $('date-note').textContent = parsed.note;
  $('raw').textContent = raw;
  $('fields').replaceChildren(...parsed.fields.flatMap(([key, value]) => {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = key;
    dd.textContent = value;
    return [dt, dd];
  }));
  $('fields').hidden = !parsed.fields.length;
  const saved = batteries.find(item => item.raw === raw);
  $('nickname').value = saved?.name || '';
  $('condition').value = saved?.notes || '';
  $('save').textContent = saved ? 'Update saved battery' : 'Save on this device';
  $('result').scrollIntoView({ behavior: 'auto', block: 'start' });
}

function persist(next) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
    batteries = next;
    renderSaved();
    return true;
  } catch {
    status('Browser storage is unavailable or full. Your changes were not saved. Copy the code to keep it.', true);
    return false;
  }
}

function renderSaved() {
  $('empty').hidden = batteries.length > 0;
  $('export').hidden = batteries.length === 0;
  $('saved').replaceChildren();
  for (const item of batteries) {
    const row = document.createElement('article');
    row.className = 'saved-item';
    const info = document.createElement('div');
    info.className = 'saved-info';
    const name = document.createElement('strong');
    name.textContent = item.name || 'Unnamed battery';
    const date = document.createElement('small');
    date.textContent = parseBatteryCode(item.raw).dateLabel;
    const notes = document.createElement('small');
    notes.textContent = item.notes;
    info.append(name, date, notes);
    const actions = document.createElement('div');
    actions.className = 'saved-actions';
    const open = document.createElement('button');
    open.className = 'text-button';
    open.textContent = 'View / edit';
    open.onclick = () => showResult(item.raw, item.format);
    const remove = document.createElement('button');
    remove.className = 'text-button remove';
    remove.textContent = 'Remove';
    remove.onclick = () => {
      if (confirm(`Remove ${item.name || 'this battery'} from this browser?`)) persist(batteries.filter(b => b.raw !== item.raw));
    };
    actions.append(open, remove);
    row.append(info, actions);
    $('saved').append(row);
  }
}

$('start').onclick = () => startCamera();
$('stop').onclick = () => stopCamera('Camera stopped.');
$('camera').onchange = () => startCamera($('camera').value);
$('photo').onchange = () => { if ($('photo').files[0]) scanPhoto($('photo').files[0]); };
$('zoom').onchange = async () => {
  try {
    await stream?.getVideoTracks()[0].applyConstraints({ advanced: [{ zoom: Number($('zoom').value) }] });
  } catch { status('This camera could not change zoom. Try moving a little farther away.'); }
};
$('torch').onclick = async () => {
  const on = $('torch').getAttribute('aria-pressed') !== 'true';
  try {
    await stream?.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] });
    $('torch').setAttribute('aria-pressed', String(on));
    $('torch').textContent = on ? 'Light off' : 'Light on';
  } catch { status('The camera light is unavailable. Try brighter room lighting.'); }
};
$('manual-form').onsubmit = event => {
  event.preventDefault();
  if (!$('manual-code').value.trim()) return;
  stopCamera();
  showResult($('manual-code').value);
  status('Code ready to inspect.');
};
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(current.raw);
    status('Code copied.');
  } catch { status('Could not copy automatically. Press and hold the code to select and copy it.', true); }
};
$('save').onclick = () => {
  if (!current) return;
  const old = batteries.find(item => item.raw === current.raw);
  const next = {
    ...current,
    name: $('nickname').value.trim(),
    notes: $('condition').value.trim(),
    savedAt: old?.savedAt || new Date().toISOString(),
  };
  if (persist([...batteries.filter(item => item.raw !== current.raw), next])) {
    $('save').textContent = 'Update saved battery';
    status('Battery saved on this device.');
  }
};
$('export').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, batteries }, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `sram-batteries-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopCamera('Camera paused. Tap Scan a battery to resume.');
});
window.addEventListener('pagehide', () => stopCamera());
renderSaved();
