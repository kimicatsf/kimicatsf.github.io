"""Build the two short Sound effects for the simulation from the dry masters.

python tools/coast/audio/bank.py /path/to/master/directory
NumPy + scipy. Neither a media player nor a host codec is required in the game.
"""

import gzip
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, resample_poly, sosfiltfilt

RATE = 20000
SOURCE = Path(sys.argv[1])


def extract(name, duration, offset, low, fade):
    sample_rate, pcm = wavfile.read(SOURCE / (name + ".wav"))
    assert sample_rate == 48000 and pcm.dtype == np.int16
    mono = pcm.mean(axis=1) / 32768.0
    clear = sosfiltfilt(
        butter(3, low, btype="high", fs=sample_rate, output="sos"), mono
    )
    take = resample_poly(clear, 5, 12, window=("kaiser", 7.5))
    start, length, overlap = [round(t * RATE) for t in (offset, duration, fade)]
    first = start - overlap
    out = take[start : start + length].copy()
    if first >= 0:
        # Equal-power overlap with the lead-in for uncorrelated claps.
        theta = np.linspace(0, 0.5 * np.pi, overlap)
        out[-overlap:] *= np.cos(theta)
        out[-overlap:] += np.sin(theta) * take[first:start]
    else:
        out[:140] *= np.sin(np.linspace(0, 0.5 * np.pi, 140)) ** 2
        out[-overlap:] *= np.cos(np.linspace(0, 0.5 * np.pi, overlap)) ** 2
    return out / np.max(np.abs(out))


def pack(wave):
    # Square-root companding. A single byte per sample and no decoder
    # state across a loop point, a seek or a garage camera cut.
    code = np.rint(np.sign(wave) * np.sqrt(np.abs(wave)) * 127)
    restored = code * np.abs(code) / 127**2
    ratio = 20.0 * np.log10(wave.std() / (wave - restored).std())
    assert abs(code).max() <= 127
    print(len(code), "samples", round(wave.std(), 3), "RMS", round(ratio, 2), "dB SNR")
    return (code + 128).astype(np.uint8).tobytes()


crowd = extract("crowd", 6, 5.525, 153, 0.49)
gulls = extract("gulls", 5.2, 0, 281, 0.39)
data = gzip.compress(pack(crowd) + pack(gulls), compresslevel=9, mtime=0)
output = Path(__file__).resolve().parents[3] / "coast/media/ambience.bin"
output.write_bytes(data)
print(len(data), "bytes")
