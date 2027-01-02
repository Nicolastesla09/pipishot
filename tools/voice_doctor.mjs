// Phase 02: Local TTS environment doctor for VoxCPM2 & audio pipeline.
// Probes OS, CPU, RAM, GPU/VRAM, disk, Python, FFmpeg, uv, CUDA, and recommends a backend.
// Run: npm run voice:doctor
import { execFileSync } from 'node:child_process'
import { freemem, totalmem, cpus, platform, arch, release } from 'node:os'

function tryRun(cmd, args = ['--version']) {
  try {
    const out = execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 8000 })
    return { ok: true, output: (out || '').trim().split(/\r?\n/)[0] }
  } catch (err) {
    return { ok: false, error: err?.code || String(err?.message || '').split(/\r?\n/)[0] }
  }
}

function checkGpu() {
  const res = tryRun('nvidia-smi', ['--query-gpu=name,memory.total,memory.free,driver_version', '--format=csv,noheader'])
  if (!res.ok) return { found: false, note: 'No NVIDIA GPU / nvidia-smi not found' }
  const parts = res.output.split(',').map((s) => s.trim())
  const totalMiB = parseInt(parts[1] || '0', 10) || 0
  const freeMiB = parseInt(parts[2] || '0', 10) || 0
  return { found: true, name: parts[0], totalMiB, freeMiB, driver: parts[3] || '' }
}

const ramTotalGB = +(totalmem() / 1024 ** 3).toFixed(1)
const ramFreeGB = +(freemem() / 1024 ** 3).toFixed(1)
const cpuInfo = cpus()
const gpu = checkGpu()

const python = (() => {
  for (const bin of ['python3', 'python', 'py']) {
    const r = tryRun(bin, ['--version'])
    if (r.ok && /^Python\s+3\./i.test(r.output)) return { bin, version: r.output }
  }
  return null
})()
const ffmpeg = tryRun('ffmpeg', ['-version'])
const ffprobe = tryRun('ffprobe', ['-version'])
const uv = tryRun('uv', ['--version'])
const nvcc = tryRun('nvcc', ['--version'])
const cmake = tryRun('cmake', ['--version'])
const cargo = tryRun('cargo', ['--version'])
const git = tryRun('git', ['--version'])

let recommended = 'cpu-or-remote'
let reason = ''
if (platform() === 'darwin' && arch() === 'arm64') {
  recommended = 'llama.cpp-omni-metal'
  reason = 'Apple Silicon detected; use Metal backend with VoxCPM2 GGUF Q8_0.'
} else if (gpu.found && gpu.totalMiB >= 10000) {
  recommended = 'pytorch-cuda'
  reason = `${gpu.name} (${gpu.totalMiB} MiB VRAM) is sufficient for VoxCPM2 PyTorch CUDA.`
} else if (gpu.found && gpu.totalMiB >= 5500) {
  recommended = 'llama.cpp-omni-gguf-q8'
  reason = `${gpu.name} (${gpu.totalMiB} MiB VRAM, ${gpu.freeMiB} MiB free) is tight for full PyTorch BF16; prefer llama.cpp-omni with VoxCPM2 GGUF Q8_0 (or close GPU apps / use a 12GB+ GPU).`
} else {
  recommended = 'cpu-gguf-or-remote-gpu'
  reason = 'Insufficient VRAM for fast full CUDA inference; use GGUF Q8_0 on CPU or a local machine with >= 8-12 GB VRAM.'
}

const report = {
  os: `${platform()} ${arch()} (${release()})`,
  cpu: `${cpuInfo[0]?.model || 'Unknown'} (${cpuInfo.length} logical cores)`,
  ram: { totalGB: ramTotalGB, freeGB: ramFreeGB },
  gpu,
  tools: {
    python: python ? `${python.bin} (${python.version})` : 'MISSING',
    ffmpeg: ffmpeg.ok ? ffmpeg.output : 'MISSING',
    ffprobe: ffprobe.ok ? ffprobe.output : 'MISSING',
    uv: uv.ok ? uv.output : 'MISSING',
    nvcc: nvcc.ok ? nvcc.output : 'MISSING',
    cmake: cmake.ok ? cmake.output : 'MISSING',
    cargo: cargo.ok ? cargo.output : 'MISSING',
    git: git.ok ? git.output : 'MISSING',
  },
  recommendation: { backend: recommended, reason },
  readyToRender: Boolean(python && ffmpeg.ok && ffprobe.ok),
}

console.log('=== PipiShot Voice Doctor (VoxCPM2) ===')
console.log(`OS:      ${report.os}`)
console.log(`CPU:     ${report.cpu}`)
console.log(`RAM:     ${ramFreeGB} GB free / ${ramTotalGB} GB total`)
console.log(`GPU:     ${gpu.found ? `${gpu.name} (${gpu.freeMiB} / ${gpu.totalMiB} MiB free, driver ${gpu.driver})` : report.gpu.note}`)
console.log('Tools:')
for (const [k, v] of Object.entries(report.tools)) console.log(`  - ${k.padEnd(8)} ${v}`)
console.log(`\nRecommended backend: ${report.recommendation.backend}`)
console.log(`Reason:              ${report.recommendation.reason}`)
console.log(`Ready to render:     ${report.readyToRender ? 'YES' : 'NO — install missing tools below'}`)

if (!report.readyToRender) {
  console.log('\nNext steps to enable local rendering:')
  if (!python) console.log('  1. Install Python 3.11+ (e.g. winget install Python.Python.3.12)')
  if (!ffmpeg.ok) console.log('  2. Install FFmpeg (e.g. winget install Gyan.FFmpeg)')
  if (!uv.ok) console.log('  3. Optional: install uv (winget install astral-sh.uv) for fast isolated venvs')
  if (recommended === 'llama.cpp-omni-gguf-q8') {
    console.log('  4. Follow https://github.com/tc-mb/llama.cpp-omni/blob/master/tools/omni/voxcpm2/README.md to pull VoxCPM2 GGUF Q8_0')
  } else {
    console.log('  4. Install VoxCPM2 from https://huggingface.co/openbmb/VoxCPM2 in a Python venv')
  }
}
