```python
import json
import math
import os
import struct
import wave


def format_ass_time(seconds: float) -> str:
    seconds = max(0.0, seconds)
    centiseconds = int(round(seconds * 100.0))
    cs = centiseconds % 100
    total_seconds = centiseconds // 100
    s = total_seconds % 60
    total_minutes = total_seconds // 60
    m = total_minutes % 60
    h = total_minutes // 60
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def escape_ass_text(text: str) -> str:
    return text.replace("{", r"\{").replace("}", r"\}").replace("\n", r"\N").strip()


def write_captions_ass(words: list[dict], out_path: str = "captions.ass") -> None:
    header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,54,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,3,0,2,60,60,240,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header.strip()]
    chunk_size = 3
    for i in range(0, len(words), chunk_size):
        group = words[i : i + chunk_size]
        if not group:
            continue
        start_s = float(group[0]["s"])
        end_s = float(group[-1]["e"]) + 0.15
        if end_s <= start_s:
            end_s = start_s + 0.15
        cue_text = " ".join(escape_ass_text(str(item.get("w", ""))) for item in group).strip()
        if not cue_text:
            continue
        lines.append(
            f"Dialogue: 0,{format_ass_time(start_s)},{format_ass_time(end_s)},Default,,0,0,0,,{cue_text}"
        )

    with open(out_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def write_music_wav(out_path: str = "music.wav", duration_s: float = 25.36, sample_rate: int = 48000) -> None:
    num_samples = int(round(duration_s * sample_rate))
    chord_freqs = [110.0, 130.81, 164.81, 196.0]
    cycle_period = 2.11

    ding_start = 16.9
    ding_freq = 1568.0
    ding_dur = 1.4

    slam_start = 21.13
    slam_f_start = 160.0
    slam_f_end = 40.0
    slam_sweep_dur = 0.32
    slam_tail_dur = 0.65

    bed_phase = 0.0
    ding_phase = 0.0
    slam_phase = 0.0

    pcm_frames = bytearray()
    for n in range(num_samples):
        t = n / sample_rate

        # Cycling sine bed every 2.11s with smooth micro-envelope per step
        step_idx = int(t // cycle_period) % len(chord_freqs)
        step_pos = (t % cycle_period) / cycle_period
        freq = chord_freqs[step_idx]
        fade_in = min(1.0, step_pos / 0.06)
        fade_out = min(1.0, (1.0 - step_pos) / 0.06)
        step_env = fade_in * fade_out

        bed_phase += 2.0 * math.pi * freq / sample_rate
        if bed_phase > 2.0 * math.pi * 1024.0:
            bed_phase %= 2.0 * math.pi
        bed_sample = 0.085 * step_env * math.sin(bed_phase)

        # Medal ding at 16.9s (1568 Hz)
        ding_sample = 0.0
        if ding_start <= t <= ding_start + ding_dur:
            dt = t - ding_start
            ding_phase += 2.0 * math.pi * ding_freq / sample_rate
            env = math.exp(-4.2 * dt) * min(1.0, dt / 0.004)
            ding_sample = 0.24 * env * (0.85 * math.sin(ding_phase) + 0.15 * math.sin(2.0 * ding_phase))

        # Low bars-slam thud at 21.13s sweeping 160 Hz -> 40 Hz
        slam_sample = 0.0
        if slam_start <= t <= slam_start + slam_tail_dur:
            dt = t - slam_start
            if dt <= slam_sweep_dur:
                u = dt / slam_sweep_dur
                # Exponential frequency sweep for natural pitch drop
                inst_freq = slam_f_start * ((slam_f_end / slam_f_start) ** u)
            else:
                inst_freq = slam_f_end
            slam_phase += 2.0 * math.pi * inst_freq / sample_rate
            env = math.exp(-7.5 * dt) * min(1.0, dt / 0.003)
            body = math.sin(slam_phase) + 0.35 * math.sin(0.5 * slam_phase)
            slam_sample = 0.55 * env * body

        total = bed_sample + ding_sample + slam_sample
        # Gentle fade-in/out at track boundaries
        edge_fade = min(1.0, t / 0.05, (duration_s - t) / 0.05)
        total *= max(0.0, edge_fade)

        clamped = max(-1.0, min(1.0, total))
        pcm_val = int(round(clamped * 32767.0))
        pcm_frames.extend(struct.pack("<h", pcm_val))

    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(bytes(pcm_frames))


def main() -> None:
    words_path = os.path.join("voice", "words.json")
    with open(words_path, "r", encoding="utf-8") as f:
        words = json.load(f)
    if not isinstance(words, list):
        raise ValueError("voice/words.json must contain a list of {w, s, e} objects.")

    write_captions_ass(words, "captions.ass")
    write_music_wav("music.wav", duration_s=25.36, sample_rate=48000)


if __name__ == "__main__":
    main()
```