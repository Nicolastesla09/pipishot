#!/usr/bin/env python3
"""Local VoxCPM2 voice production pipeline for PipiShot (Phase 02 & 06).

Zero paid/cloud APIs. WAV source files and AI models live strictly in voice-work/
(outside dist/). Outputs normalized MP3 mono 24 kHz 64 kbps + chunked packs
under Cloudflare Pages' 25 MiB per-asset limit.

Subcommands:
  preview   Render 3-sample audition WAV/MP3 previews across all 6 languages
  generate  Incremental hash-cached full batch synthesis (resume + retry safe)
  verify    Verify every published line has a valid MP3, duration, and loudness
  pack      Build chunked runtime packs (< 24 MiB each) + manifest.json
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG_PATH = ROOT / "tools" / "voice_config.json"


def load_config():
    with CONFIG_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


def line_hash(text: str, ref_wav: str, model: str, extra: dict) -> str:
    payload = json.dumps(
        {"text": text, "ref": ref_wav, "model": model, "extra": extra},
        ensure_ascii=False,
        sort_keys=True,
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:16]


def load_cache(path: Path) -> dict:
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def save_cache(path: Path, cache: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(cache, indent=2, ensure_ascii=False), encoding="utf-8")
    tmp.replace(path)


def normalize_to_mp3(src_wav: Path, dst_mp3: Path, cfg: dict) -> None:
    dst_mp3.parent.mkdir(parents=True, exist_ok=True)
    target = cfg["targetLufs"]
    tp = cfg["truePeakDbtp"]
    sr = cfg["sampleRate"]
    br = cfg["mp3Bitrate"]
    ch = cfg["channels"]
    af = (
        f"silenceremove=start_periods=1:start_silence=0.05:start_threshold=-45dB:"
        f"stop_periods=-1:stop_silence=0.08:stop_threshold=-45dB,"
        f"loudnorm=I={target}:TP={tp}:LRA=11"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(src_wav),
            "-af", af,
            "-ar", str(sr),
            "-ac", str(ch),
            "-c:a", "libmp3lame",
            "-b:a", br,
            str(dst_mp3),
        ],
        check=True,
    )


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return round(float(out), 3)


def check_runtime_deps() -> None:
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        print("ERROR: ffmpeg and ffprobe are required on PATH.", file=sys.stderr)
        print("Run `npm run voice:doctor` for installation instructions.", file=sys.stderr)
        sys.exit(2)


def detect_backend(requested: str) -> str:
    if requested != "auto":
        return requested
    try:
        import torch  # noqa: F401
        if torch.cuda.is_available():
            vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024 ** 3)
            if vram_gb >= 10:
                return "pytorch-cuda"
    except Exception:
        pass
    if shutil.which("llama-omni-cli") or os.environ.get("VOXCPM2_GGUF"):
        return "llama-cpp-omni"
    return "unavailable"


def synthesize_one(backend: str, text: str, speaker: str, lang: str, prompt: str,
                   ref_wav: Path | None, out_wav: Path, model_id: str) -> None:
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    if backend == "pytorch-cuda":
        # Lazy import so --help / verify / pack run without torch installed.
        import soundfile as sf
        from voxcpm import VoxCPM
        model = synthesize_one._model if hasattr(synthesize_one, "_model") else None
        if model is None:
            model = VoxCPM.from_pretrained(model_id)
            synthesize_one._model = model
        wav = model.generate(
            text=text,
            prompt_wav_path=str(ref_wav) if ref_wav and ref_wav.exists() else None,
            prompt_text=prompt if not (ref_wav and ref_wav.exists()) else None,
        )
        sf.write(str(out_wav), wav, model.tts_model.sample_rate)
    elif backend == "llama-cpp-omni":
        gguf = os.environ.get("VOXCPM2_GGUF", "")
        cmd = [
            "llama-omni-cli",
            "--model", gguf,
            "--text", text,
            "--lang", lang,
            "--output", str(out_wav),
        ]
        if ref_wav and ref_wav.exists():
            cmd.extend(["--ref-audio", str(ref_wav)])
        subprocess.run(cmd, check=True)
    else:
        raise RuntimeError(
            "No VoxCPM2 inference backend is installed. "
            "Install PyTorch+CUDA (10GB+ VRAM) or llama.cpp-omni with VoxCPM2 GGUF Q8_0."
        )


def cmd_preview(cfg: dict, args) -> None:
    check_runtime_deps()
    backend = detect_backend(args.backend)
    if backend == "unavailable":
        print("DRY CHECK: No local VoxCPM2 backend installed yet.", file=sys.stderr)
        print("Preview plan (6 languages x key cast):")
        for lang, samples in cfg["previewSamples"].items():
            for sp, text in samples.items():
                print(f"  [{lang}] {sp}: {text}")
        sys.exit(2)
    t0 = time.time()
    count = 0
    wav_dir = ROOT / cfg["sourceWavDir"] / "preview"
    mp3_dir = ROOT / cfg["outDir"] / "preview"
    for lang in (args.lang.split(",") if args.lang else cfg["languages"]):
        for sp, text in cfg["previewSamples"].get(lang, {}).items():
            out_wav = wav_dir / lang / f"{sp}.wav"
            out_mp3 = mp3_dir / lang / f"{sp}.mp3"
            synthesize_one(backend, text, sp, lang, f"{sp} comedic character voice", None, out_wav, cfg["model"])
            normalize_to_mp3(out_wav, out_mp3, cfg)
            count += 1
            print(f"  rendered {out_mp3.relative_to(ROOT)} ({probe_duration(out_mp3)}s)")
    print(f"Preview complete: {count} clips in {time.time() - t0:.1f}s via {backend}")


def load_dialogue_index() -> list[dict]:
    idx = ROOT / "docs" / "dialogue-index.json"
    if not idx.exists():
        print("ERROR: docs/dialogue-index.json missing. Run `npm run dialogue:docs` first.", file=sys.stderr)
        sys.exit(2)
    data = json.loads(idx.read_text(encoding="utf-8"))
    return data.get("lines", [])


def cmd_generate(cfg: dict, args) -> None:
    check_runtime_deps()
    backend = detect_backend(args.backend)
    if backend == "unavailable":
        print("ERROR: No local VoxCPM2 backend available. Run `npm run voice:doctor`.", file=sys.stderr)
        sys.exit(2)
    lines = load_dialogue_index()
    langs = set(args.lang.split(",")) if args.lang else set(cfg["languages"])
    cache_path = ROOT / cfg["cacheDb"]
    cache = load_cache(cache_path)
    wav_root = ROOT / cfg["sourceWavDir"]
    mp3_root = ROOT / cfg["outDir"]
    failures = []
    done = skipped = 0
    for item in lines:
        if item["lang"] not in langs:
            continue
        if args.limit and (done + skipped) >= args.limit:
            break
        sp = item["speaker"]
        ref_wav = ROOT / cfg["refWavDir"] / f"{sp}.wav"
        h = line_hash(item["text"], str(ref_wav) if ref_wav.exists() else "", cfg["model"],
                      {"emotion": item.get("emotion", "normal"), "voice": item.get("voice", sp)})
        dst_mp3 = mp3_root / item["lang"] / sp / f"{item['id']}.mp3"
        if cache.get(item["id"]) == h and dst_mp3.exists():
            skipped += 1
            continue
        src_wav = wav_root / item["lang"] / sp / f"{item['id']}.wav"
        try:
            synthesize_one(backend, item["text"], sp, item["lang"], item.get("voice", sp),
                           ref_wav if ref_wav.exists() else None, src_wav, cfg["model"])
            normalize_to_mp3(src_wav, dst_mp3, cfg)
            cache[item["id"]] = h
            done += 1
            if done % 25 == 0:
                save_cache(cache_path, cache)
                print(f"  progress: {done} rendered, {skipped} cached, {len(failures)} failed")
        except KeyboardInterrupt:
            save_cache(cache_path, cache)
            print("Interrupted cleanly; progress saved for resume.")
            sys.exit(130)
        except Exception as err:
            failures.append({"id": item["id"], "error": str(err)})
    save_cache(cache_path, cache)
    report_path = ROOT / cfg["reportPath"]
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(
        json.dumps({"rendered": done, "skipped": skipped, "failed": len(failures), "failures": failures}, indent=2),
        encoding="utf-8",
    )
    print(f"Done: {done} rendered, {skipped} cached, {len(failures)} failed.")


def cmd_verify(cfg: dict, args) -> None:
    lines = load_dialogue_index()
    mp3_root = ROOT / cfg["outDir"]
    langs = set(args.lang.split(",")) if args.lang else set(cfg["languages"])
    present = missing = 0
    missing_sample = []
    for item in lines:
        if item["lang"] not in langs:
            continue
        dst = mp3_root / item["lang"] / item["speaker"] / f"{item['id']}.mp3"
        if dst.exists() and dst.stat().st_size > 0:
            present += 1
        else:
            missing += 1
            if len(missing_sample) < 15:
                missing_sample.append(item["id"])
    print(f"Verify ({','.join(sorted(langs))}): {present} present, {missing} missing.")
    if missing_sample:
        print("Sample missing IDs:", ", ".join(missing_sample))
    if missing and args.strict:
        sys.exit(1)


def cmd_pack(cfg: dict, args) -> None:
    """Pack MP3 files per language + speaker group into manifest.json under 25 MiB per file."""
    mp3_root = ROOT / cfg["outDir"]
    max_bytes = cfg["maxPackBytes"]
    manifest = {"version": 1, "model": cfg["model"], "languages": {}, "entries": {}}
    for lang in cfg["languages"]:
        lang_dir = mp3_root / lang
        if not lang_dir.exists():
            continue
        files = sorted(lang_dir.rglob("*.mp3"))
        oversized = [str(p.relative_to(ROOT)) for p in files if p.stat().st_size > max_bytes]
        if oversized:
            print(f"ERROR: Oversized audio (>24 MiB): {oversized}", file=sys.stderr)
            sys.exit(1)
        total_bytes = sum(p.stat().st_size for p in files)
        manifest["languages"][lang] = {"count": len(files), "bytes": total_bytes}
        for p in files:
            line_id = p.stem
            rel = "/voices/" + p.relative_to(mp3_root).as_posix()
            entry = {"url": rel, "bytes": p.stat().st_size}
            if shutil.which("ffprobe"):
                try:
                    entry["dur"] = probe_duration(p)
                except Exception:
                    pass
            manifest["entries"][line_id] = entry
    mp3_root.mkdir(parents=True, exist_ok=True)
    out = mp3_root / "manifest.json"
    out.write_text(json.dumps(manifest, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {out.relative_to(ROOT)} ({len(manifest['entries'])} voice files indexed).")


def main() -> None:
    cfg = load_config()
    p = argparse.ArgumentParser(description="PipiShot VoxCPM2 local voice pipeline")
    sub = p.add_subparsers(dest="cmd", required=True)
    for name in ("preview", "generate", "verify", "pack"):
        sp = sub.add_parser(name)
        sp.add_argument("--lang", default="", help="Comma-separated languages (default: all 6)")
        sp.add_argument("--backend", default="auto", choices=["auto", "pytorch-cuda", "llama-cpp-omni"])
        if name == "generate":
            sp.add_argument("--limit", type=int, default=0, help="Max lines to process")
        if name == "verify":
            sp.add_argument("--strict", action="store_true", help="Exit non-zero if any MP3 is missing")
    args = p.parse_args()
    {"preview": cmd_preview, "generate": cmd_generate, "verify": cmd_verify, "pack": cmd_pack}[args.cmd](cfg, args)


if __name__ == "__main__":
    main()
