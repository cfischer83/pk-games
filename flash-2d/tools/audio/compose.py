#!/usr/bin/env python3
"""The score of Flash The Raccoon, written out as notes and played by a sampled orchestra (orchestra.swift).

  python3 tools/audio/compose.py <orchestra binary> [track ...]     writes audio/music/*.mp3 and audio/audio.json (music part)

One theme runs through everything: A (heroic, D minor) and B (warm, F major).
Instruments come from GarageBand/Logic's sample library and the macOS sound bank, so this needs a Mac with GarageBand.
"""
import array, json, math, os, random, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
LO = '/Library/Application Support/Logic/Sampler Instruments/09 Orchestral/'
# name: (source, gain dB, pan, reverb send, how early to start a note so that its slow attack lands on the beat)
INST = {
    'horns': (LO + '02 Brass/French Horns Legato.exs', 3, -.28, 1.0, .07), 'horns_st': (LO + '02 Brass/French Horns Staccato.exs', 2, -.28, .9, .01),
    'tbn': (LO + '02 Brass/Trombones Legato.exs', 2, .32, .9, .05), 'tbn_st': (LO + '02 Brass/Trombones Staccato.exs', 5, .32, .8, .01),
    'tpt': (LO + '02 Brass/Trumpets Legato.exs', 0, .18, .9, .02), 'tpt_st': (LO + '02 Brass/Trumpets Staccato.exs', 4, .18, .8, .0),
    'tuba': (LO + '02 Brass/Tuba Solo Legato.exs', 6, .2, .7, .02), 'brass_st': (LO + '02 Brass/Full Brass Staccato.exs', 1, .05, .9, .01),
    'strings': (LO + '09 Strings/String Ensemble.exs', 13, -.05, 1.0, .11), 'flute': (LO + '01 Woodwinds/Flute Solo Legato.exs', 1, -.12, 1.2, .03),
    'clar': (LO + '01 Woodwinds/Clarinet Solo Legato.exs', 2, .14, 1.1, .04), 'flute_st': (LO + '01 Woodwinds/Flute Solo Staccato.exs', -2, -.12, 1.0, .02),
    'vlns': (48, 3, -.35, 1.0, .06), 'violin': (40, 3, -.42, .9, .01), 'viola': (41, 3, .12, .8, .01), 'cello': (42, 5, .30, .8, .01), 'bass': (43, 5, .42, .6, .01),
    'trem': (44, 5, -.1, 1.0, .05), 'pizz': (45, 1, -.1, .9, 0), 'harp': (46, 2, -.5, 1.2, 0), 'timp': (47, 0, .08, .9, 0), 'choir': (52, 1, 0, 1.3, .05), 'oohs': (53, 0, 0, 1.4, .02),
    'oboe': (68, 0, .1, 1.2, .01), 'taiko': (116, 8, -.05, .7, 0), 'bells': (14, 4, .3, 1.3, 0), 'celesta': (8, -4, -.3, 1.3, 0), 'kit': (('drums', 48), 6, 0, .8, 0),
}
PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


def pitch(s):
    m = re.fullmatch(r'([A-G])([#b]?)(-?\d)', s); return PC[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]] + 12 * (int(m[3]) + 1)


CH = {'': (0, 4, 7), 'm': (0, 3, 7), 'sus': (0, 5, 7), 'dim': (0, 3, 6), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'maj7': (0, 4, 7, 11), 'add9': (0, 4, 7, 14), '5': (0, 7)}


def chord(name):
    """'Bb', 'Dm', 'C/E' -> (root pitch class, intervals, bass pitch class)"""
    n, _, b = name.partition('/'); m = re.fullmatch(r'([A-G][#b]?)(.*)', n); r = pitch(m[1] + '0') % 12
    return r, CH[m[2]], (pitch(b + '0') % 12 if b else r)


def voice(name, low, n=3):
    """n chord tones from `low` upward, close together."""
    r, iv, _ = chord(name); tones = sorted({(r + i) % 12 for i in iv}); out, p = [], low
    while len(out) < n:
        if p % 12 in tones: out.append(p)
        p += 1
    return out


def bassnote(name, low): _, _, b = chord(name); return low + (b - low) % 12


class Piece:
    def __init__(self, bpm, seed=1, reverb=42): self.bpm, self.parts, self.rnd, self.reverb, self.at = bpm, {}, random.Random(seed), reverb, 0.0
    def note(self, inst, beat, dur, p, vel=90, tight=False):
        r = self.rnd; self.parts.setdefault(inst, []).append((self.at + beat + (0 if tight else r.uniform(-.012, .016)), dur, p, vel + r.randint(-5, 5)))
    def mel(self, inst, beat, text, vel=92, tr=0, legato=1.03, double=()):
        """'D4:1.5 E4:.5 -:1' ; ! after a note = accent"""
        for tok in text.split():
            n, d = tok.split(':'); d = float(d); acc = n.endswith('!'); n = n.rstrip('!')
            if n != '-':
                for i in (inst if isinstance(inst, (list, tuple)) else [inst]):
                    for o in (0, *double): self.note(i, beat, d * legato, pitch(n) + tr + o, vel + (14 if acc else 0))
            beat += d
        return beat
    def pad(self, inst, beat, prog, low, vel=66, n=3, tr=0, bars=4):
        for c in prog.split():
            c, _, d = c.partition(':'); d = float(d or bars)
            for p in voice(c, low, n): self.note(inst, beat, d * 1.02, p + tr, vel)
            beat += d
    def bass(self, inst, beat, prog, low, vel=84, tr=0, pat=((0, 4),)):
        for c in prog.split():
            c, _, d = c.partition(':'); d = float(d or 4); b = bassnote(c, low)
            for k in range(int(d // 4) or 1):
                for at, ln in pat:
                    if at < d: self.note(inst, beat + k * 4 + at, ln, b + tr, vel)
            beat += d
    def ost(self, inst, beat, prog, low, pat, vel=74, step=.5, tr=0, dur=.42, accents=(0, 4)):
        """Driving figure: pat holds chord-tone numbers (0 1 2, 3 = root an octave up ...), None = rest."""
        for c in prog.split():
            c, _, d = c.partition(':'); d = float(d or 4); t = voice(c, low, 6); r = bassnote(c, low); t = [r] + [q for q in voice(c, r + 1, 6)]
            n = int(d / step)
            for i in range(n):
                k = pat[i % len(pat)]
                if k is not None: self.note(inst, beat + i * step, dur, t[k] + tr, vel + (13 if i % len(pat) in accents else 0))
            beat += d
    def drum(self, inst, beat, bars, text, p, vel=92, step=.5, dur=.4):
        """x = hit, X = accent, . = rest; one string per bar, repeated"""
        pats = text.split('|')
        for b in range(bars):
            for i, ch in enumerate(pats[b % len(pats)].replace(' ', '')):
                if ch != '.': self.note(inst, beat + b * 4 + i * step, dur, p, vel + (18 if ch == 'X' else 0), tight=True)
    def roll(self, inst, beat, beats, p, v0=30, v1=110, step=.125):
        n = int(beats / step)
        for i in range(n): self.note(inst, beat + i * step, step * .95, p, int(v0 + (v1 - v0) * (i / n) ** 1.4), tight=True)
    def crash(self, beat, vel=100): self.note('kit', beat, 3.5, 49, vel, tight=True)


# ---- themes -------------------------------------------------------------------------
A = 'D4:1.5 E4:.5 F4:1 A4:1  Bb4!:1.5 A4:.5 F4:2  C5!:1.5 Bb4:.5 A4:1 F4:1  G4:3 E4:.5 F4:.5  D4:1.5 E4:.5 F4:1 A4:1  D5!:2 C5:1 Bb4:1  Bb4:1.5 A4:.5 G4:1 Bb4:1  A4!:3 -:1'
A_CH = 'Dm Bb F C Dm Bb Gm A'
A_COUNTER = 'A3:4 D4:2 C4:2 C4:4 E4:4 F4:4 F4:2 G4:2 D4:4 E4:2 C#4:2'
A2 = 'D4:1.5 E4:.5 F4:1 A4:1  C5!:1.5 Bb4:.5 A4:2  Bb4:1.5 C5:.5 D5:1 F5:1  E5!:3 C5:1  D5:1.5 C5:.5 A4:1 F4:1  G4:1.5 A4:.5 Bb4:1 D5:1  C5:1 Bb4:1 A4:1 G4:1  A4!:2 C#5:2'
A2_CH = 'Dm F/C Bb C Dm Gm Bb A'
B = 'A4:2 C5:2 G4:3 C4:1 F4:2 A4:2 D5:3 C5:1 C5:2 A4:2 G4:2 E4:2 F4:1 G4:1 A4:1 Bb4:1 A4:4'
B_CH = 'F C/E Dm Bb F C/E Bb A'
B2 = 'A4:2 C5:2 E5:3 D5:1 D5:2 A4:2 F5:3 E5:1 D5:1 C5:1 A4:2 Bb4:2 D5:2 C5:1 Bb4:1 A4:1 G4:1 A4:2 C#5:2'
B2_CH = 'F C Dm Bb F Gm C A'
RIFF = 'D3!:.5 D3:.5 -:.5 D3:.5 F3!:.5 -:.5 Eb3:.5 D3:.5'
def riff_for(c, r=RIFF, third=('F3', 'F#3')): return r if c.partition(':')[0].endswith('m') else r.replace(*third)      # major chord, major third


UP8, ROCK, WIDE, GALLOP = (0, 1, 2, 3, 2, 1, 2, 1), (0, 0, 3, 0, 2, 0, 3, 2), (0, 2, 3, 4, 5, 4, 3, 2), (0, None, 0, 0, 0, None, 0, 2)


def level1():
    p = Piece(138, 3); b = 0
    def groove(at, bars, lvl):
        p.drum('taiko', at, bars, 'X..x..x.|X..x..xx', 45, 78 + lvl * 7); p.bass('timp', at, ' '.join(['Dm'] * 0) or 'Dm:0', 38)
        if lvl > 1: p.drum('kit', at, bars, '..x...x.|..x..xx.', 38, 44 + lvl * 7); p.drum('taiko', at, bars, '....x...|....x.xx', 52, 84)
        if lvl > 2: p.drum('kit', at, bars, 'xxxxxxxx', 42, 44)
    # intro
    p.ost('cello', 0, 'Dm Dm Dm Dm', 38, ROCK, 70); p.ost('viola', 8, 'Dm Dm', 50, UP8, 62); p.drum('taiko', 0, 4, 'X.......|X.....x.|X..x..x.|X.x.xxxx', 45, 84); p.pad('trem', 0, 'Dm:8 Bb:4 A:4', 57, 44); p.roll('kit', 14, 2, 38, 20, 92); p.mel('horns', 8, 'D4:4 E4:2 C#4:2', 70)
    b = 16
    # A: horns carry the theme
    p.crash(b); p.mel('horns', b, A, 96); p.mel('strings', b, A_COUNTER, 58, tr=12); p.ost('cello', b, A_CH, 38, ROCK, 76); p.ost('viola', b, A_CH, 50, UP8, 64); p.bass('bass', b, A_CH, 28, 82, pat=((0, 1.5), (2, .9), (3, .9))); groove(b, 8, 1); b += 32
    # A2: trumpets on top, everything moving
    p.crash(b, 90); p.mel(['tpt', 'horns'], b, A2, 92); p.pad('tbn', b, A2_CH, 48, 70); p.ost('violin', b, A2_CH, 62, WIDE, 62, dur=.4); p.ost('cello', b, A2_CH, 38, ROCK, 80); p.bass('tuba', b, A2_CH, 29, 80); p.bass('bass', b, A2_CH, 28, 84, pat=((0, 1.5), (2, .9), (3, .9))); groove(b, 8, 2); p.roll('kit', b + 30, 2, 38, 30, 100); b += 32
    # C: low brass, trouble
    p.crash(b); ch = 'Dm Dm Eb Dm Dm Dm Gm A'
    for i in range(8): p.mel(['tbn_st', 'brass_st'], b + i * 4, riff_for(ch.split()[i]), 88, tr=[0, 0, 1, 0, 0, 0, 5, 7][i] - (12 if i > 5 else 0))
    p.ost('cello', b, ch, 38, GALLOP, 84); p.ost('viola', b, ch, 50, GALLOP, 70); p.pad('trem', b, 'Dm:8 Eb:4 Dm:4 Dm:8 Gm:4 A:4', 62, 58); p.mel('horns', b + 16, 'A4!:3 F4:1 D5!:3 Bb4:1 Bb4:2 D5:2 C#5!:4', 88); groove(b, 8, 2); b += 32
    # B: open sky
    p.mel(['strings', 'vlns'], b, B, 78, double=(12,)); p.pad('strings', b, B_CH, 53, 52, 3); p.ost('harp', b, B_CH, 50, (0, 1, 2, 3, 4, 3, 2, 1), 60, dur=.9); p.bass('bass', b, B_CH, 29, 66); p.bass('cello', b, B_CH, 41, 62); p.drum('taiko', b, 8, 'X.....x.', 43, 62); p.mel('flute', b + 16, 'C6:2 A5:2 G5:2 E5:2 F5:1 G5:1 A5:1 Bb5:1 A5:4', 72); b += 32
    p.mel(['strings', 'vlns'], b, B2, 84, double=(12,)); p.mel('horns', b, 'F4:4 G4:4 A4:4 Bb4:4 A4:4 Bb4:4 G4:4 A4:4', 74); p.pad('choir', b, B2_CH, 57, 56); p.ost('viola', b, B2_CH, 50, UP8, 60); p.bass('bass', b, B2_CH, 29, 76); p.bass('tuba', b, B2_CH, 29, 66); p.drum('taiko', b, 8, 'X..x..x.|X..x..xx', 45, 74); p.roll('timp', b + 28, 4, 45, 40, 108); p.roll('kit', b + 30, 2, 38, 24, 100); b += 32
    # A in G minor: choir and brass
    p.crash(b, 112); p.mel(['horns', 'tbn'], b, A, 98, tr=5, double=()); p.mel('choir', b, A, 74, tr=5); g8 = 'Gm Eb Bb F Gm Eb Cm D'; p.ost('violin', b, g8, 62, WIDE, 64); p.ost('cello', b, g8, 36, ROCK, 82); p.bass('tuba', b, g8, 29, 80); p.bass('bass', b, g8, 28, 86, pat=((0, 1.5), (2, .9), (3, .9))); groove(b, 8, 3); b += 32
    # breath: pizzicato and woodwinds
    ch = 'Bb F Gm Dm Bb F Eb A'; p.ost('pizz', b, ch, 46, (0, None, 2, 1, 0, None, 3, 2), 78); p.ost('pizz', b, ch, 60, (None, 1, None, 2, None, 1, 3, None), 64); p.mel('clar', b, 'D4:1.5 Eb4:.5 F4:2 A4:1.5 G4:.5 F4:2 G4:1.5 A4:.5 Bb4:2 A4:4', 78, tr=12); p.mel('flute', b + 16, 'D6:1.5 C6:.5 Bb5:2 C6:1.5 Bb5:.5 A5:2 G5:1.5 A5:.5 Bb5:1 G5:1 A5:4', 78); p.pad('strings', b + 16, 'Bb F Eb A', 53, 48); p.drum('taiko', b, 8, 'x.......|x.....x.', 43, 58); p.drum('kit', b, 8, '..x...x.', 42, 34); b += 32
    # C again, climbing
    ch = 'Dm Dm F F Gm Gm A A'
    for i in range(8): p.mel(['tbn_st', 'brass_st'], b + i * 4, riff_for(ch.split()[i]), 80 + i * 2, tr=[0, 0, 3, 3, 5, 5, 7, 7][i] - (12 if i > 3 else 0))
    p.ost('cello', b, ch, 38, GALLOP, 82); p.ost('violin', b, ch, 62, UP8, 60); p.pad('trem', b, 'Dm:8 F:8 Gm:8 A:8', 62, 62); p.mel('horns', b, 'D4:4 E4:4 F4:4 G4:4 Bb4:4 A4:4 A4:4 C#5!:4', 84); groove(b, 8, 2); p.roll('timp', b + 24, 8, 45, 36, 116); p.roll('kit', b + 28, 4, 38, 20, 112); b += 32
    # full orchestra
    for k, (m, c) in enumerate(((A, A_CH), (A2, A2_CH))):
        p.crash(b, 116); p.mel(['tpt', 'horns'], b, m, 102); p.mel('choir', b, m, 72); p.mel(['strings', 'vlns'], b, A_COUNTER if not k else 'A4:4 C5:4 D5:4 G4:4 A4:4 Bb4:4 D5:4 C#5:4', 74, tr=12 if not k else 0); p.pad('tbn', b, c, 48, 82); p.ost('violin', b, c, 62, WIDE, 66); p.ost('cello', b, c, 38, ROCK, 86); p.bass('tuba', b, c, 29, 88); p.bass('bass', b, c, 28, 88, pat=((0, 1.5), (2, .9), (3, .9))); p.bass('timp', b, c, 38, 96, pat=((0, .9), (3, .9))); groove(b, 8, 3); b += 32
    # wind down into the repeat
    p.crash(b, 96); p.mel('horns', b, 'D4:4 C4:4 Bb3:4 A3:4', 74); p.ost('cello', b, 'Dm C Bb A', 38, ROCK, 72); p.pad('strings', b, 'Dm C Bb A', 57, 54); p.drum('taiko', b, 4, 'X.......|X.....x.|X..x..x.|X.x.xxxx', 45, 82); p.roll('kit', b + 14, 2, 38, 20, 92); b += 16
    return p, 16, b


M = 'G4:1.5 A4:.5 B4:1 D5:1  E5!:2 D5:1 B4:1  C5:1.5 B4:.5 A4:1 G4:1  A4:3 D4:1  G4:1.5 A4:.5 B4:1 D5:1  G5!:2 E5:1 C5:1  D5:1.5 C5:.5 A4:1 F#4:1  G4!:4'
M_CH = 'G Em C D G C D G'
M2 = 'B4:1 D5:1 G5!:2  F5:1.5 E5:.5 C5:2  E5:1 F5:1 G5:1 E5:1  D5!:3 B4:1  C5:1.5 D5:.5 E5:1 G5:1  F#5!:2 A5:1 F#5:1  G5:1.5 F#5:.5 E5:1 B4:1  A4:2 D5:2'
M2_CH = 'G F C G C D Em D'
A_EM = 'Em C G D Em C Am B'        # what goes under theme A when it is played a tone higher


def level2():
    """The Burning Peak: open air and big horizons in G, the main theme in E minor when the mountain turns against him."""
    p = Piece(132, 21, 46); b = 0
    def groove(at, bars, lvl):
        p.drum('taiko', at, bars, 'X..x..x.|X.x...xx', 45, 74 + lvl * 7)
        if lvl > 1: p.drum('taiko', at, bars, '....x...|....x.x.', 52, 82); p.drum('kit', at, bars, '..x...x.', 38, 40 + lvl * 7)
        if lvl > 2: p.drum('kit', at, bars, 'x.x.x.xx', 42, 42)
    low = ((0, 1.5), (1.5, .9), (3, .9))
    # intro: light through leaves
    p.ost('harp', 0, 'G G C D', 55, UP8, 62, dur=.9); p.ost('pizz', 8, 'C D', 43, (0, None, 2, 1, 0, None, 3, 2), 72); p.pad('strings', 0, 'G:8 C D', 55, 46); p.mel('flute', 4, 'D5:1 G5:1 B5:2 E5:1 G5:1 C6:2 A5:4', 74); p.roll('kit', 14, 2, 38, 16, 86); b = 16
    # M: horns over running strings
    p.crash(b, 92); p.mel('horns', b, M, 94); p.ost('viola', b, M_CH, 50, UP8, 64); p.ost('cello', b, M_CH, 38, ROCK, 74); p.bass('bass', b, M_CH, 28, 80, pat=low); p.pad('strings', b, M_CH, 59, 46); p.mel('flute', b + 12, 'A5:.5 B5:.5 C6:.5 D6:.5 E6:1 D6:1', 66); groove(b, 8, 1); b += 32
    # M2: trumpets and violins, wider
    p.crash(b, 96); p.mel(['tpt', 'vlns'], b, M2, 90); p.mel('horns', b, 'G4:4 A4:4 G4:4 B4:4 G4:4 A4:4 B4:4 A4:4', 78); p.ost('violin', b, M2_CH, 62, WIDE, 60); p.ost('cello', b, M2_CH, 38, ROCK, 78); p.bass('tuba', b, M2_CH, 29, 74); p.bass('bass', b, M2_CH, 28, 84, pat=low); groove(b, 8, 2); b += 32
    # under the leaves: pizzicato, clarinet, oboe
    ch = 'Em C G D Em C Am B'; p.ost('pizz', b, ch, 43, (0, None, 2, 1, 0, None, 3, 2), 78); p.ost('pizz', b, ch, 60, (None, 1, None, 2, None, 1, 3, None), 62); p.mel('clar', b, 'E5:1.5 F#5:.5 G5:2 E5:1.5 D5:.5 C5:2 B4:1.5 D5:.5 G5:2 F#5:4', 78); p.mel('oboe', b + 16, 'G5:1.5 F#5:.5 E5:2 G5:1.5 A5:.5 G5:2 E5:1.5 D5:.5 C5:2 B4:2 D#5:2', 72); p.bass('bass', b, ch, 28, 62); p.pad('strings', b + 16, 'Em C Am B', 52, 44); p.drum('taiko', b, 8, 'X.....x.|....x...', 43, 58); b += 32
    # the main theme in E minor, brass and running low strings
    p.crash(b, 108); p.mel(['horns', 'tbn'], b, A, 94, tr=2); p.pad('trem', b, A_EM, 64, 54); p.ost('cello', b, A_EM, 38, GALLOP, 82); p.ost('viola', b, A_EM, 50, GALLOP, 66); p.bass('tuba', b, A_EM, 28, 78); p.bass('bass', b, A_EM, 28, 84, pat=low); groove(b, 8, 2); b += 32
    # high air: strings alone with harp, then choir
    ch = 'C D Bm Em C D G G'; p.mel(['strings', 'vlns'], b, 'E5:3 G5:1 F#5:3 A5:1 D5:2 F#5:2 G5:4 E5:2 G5:2 A5:3 F#5:1 G5:2 D5:2 B4:4', 78); p.pad('strings', b, ch, 52, 48); p.ost('harp', b, ch, 50, (0, 1, 2, 3, 4, 3, 2, 1), 60, dur=.9); p.bass('bass', b, ch, 28, 64); p.bass('cello', b, ch, 40, 60); p.drum('taiko', b, 8, 'X.......|....x...', 43, 54); b += 32
    ch = 'C D Bm Em Am C D D'; p.mel(['strings', 'vlns'], b, 'E5:3 G5:1 F#5:3 A5:1 D5:2 F#5:2 G5:4 A5:2 E5:2 G5:3 E5:1 F#5:2 A5:2 D5:4', 84, double=(12,)); p.pad('choir', b, ch, 57, 58); p.mel('horns', b, 'G4:4 A4:4 F#4:4 G4:4 E4:4 G4:4 A4:4 F#4:4', 76); p.ost('viola', b, ch, 50, UP8, 60); p.bass('bass', b, ch, 28, 76); p.bass('tuba', b, ch, 28, 64); p.drum('taiko', b, 8, 'X..x..x.', 45, 72); p.roll('timp', b + 28, 4, 38, 30, 110); p.roll('kit', b + 29, 3, 38, 16, 106); b += 32
    # everyone
    for k, (m, c) in enumerate(((M, M_CH), (M2, M2_CH))):
        p.crash(b, 114); p.mel(['tpt', 'horns'], b, m, 100); p.mel('choir', b, m, 68); p.pad('tbn', b, c, 48, 78); p.ost('violin', b, c, 62, WIDE, 64); p.ost('cello', b, c, 38, ROCK, 84); p.bass('tuba', b, c, 28, 82); p.bass('bass', b, c, 28, 88, pat=low); groove(b, 8, 3); b += 32
    # back down to the opening
    p.crash(b, 88); p.mel('horns', b, 'G4:4 E4:4 G4:4 F#4:4', 72); p.ost('harp', b, 'G Em C D', 50, UP8, 58, dur=.9); p.ost('cello', b, 'G Em C D', 38, ROCK, 68); p.pad('strings', b, 'G Em C D', 55, 50); p.drum('taiko', b, 4, 'X.......|X.....x.|X..x..x.|X.x.xxxx', 45, 76); p.roll('kit', b + 14, 2, 38, 18, 90); b += 16
    return p, 16, b


def chase():
    """The cloud is behind him: starts at once and does not let go."""
    p = Piece(164, 23, 38); b = 0; low = ((0, .9), (1.5, .9), (2.5, .9), (3.5, .45))
    def groove(at, bars, lvl):
        p.drum('taiko', at, bars, 'XxxXxxXx|XxxXxXxx', 43, 76 + lvl * 6); p.drum('kit', at, bars, '..X...X.', 38, 56 + lvl * 6)
        if lvl > 1: p.drum('kit', at, bars, 'X...x...', 35, 88); p.drum('taiko', at, bars, '....X...|....X.xx', 52, 88)
    def riffs(at, ch, trs, vel):
        for i, c in enumerate(ch.split()): p.mel(['tbn_st', 'brass_st'], at + i * 4, riff_for(c), vel, tr=trs[i])
    p.crash(0, 118); p.note('taiko', 0, 3, 36, 122); p.mel(['tbn', 'tuba'], 0, 'E3!:3 F3:1 E3:4', 104, tr=-12); p.ost('cello', 0, 'Em Em', 38, GALLOP, 90); p.ost('viola', 0, 'Em Em', 50, GALLOP, 74); p.roll('kit', 6, 2, 38, 26, 108); groove(0, 2, 1); b = 8
    # low brass riff
    ch = 'Em Em F Em Em Em Am B'; p.crash(b, 110); riffs(b, ch, [2, 2, 3, 2, 2, 2, -5, -3], 92); p.ost('cello', b, ch, 38, GALLOP, 88); p.ost('viola', b, ch, 50, GALLOP, 74); p.pad('trem', b, 'Em:8 F:4 Em:4 Em:8 Am:4 B:4', 64, 58); p.bass('bass', b, ch, 28, 90, pat=low); p.mel('horns', b + 16, 'B4!:3 G4:1 E5!:3 C5:1 C5:2 E5:2 D#5!:4', 92); groove(b, 8, 1); b += 32
    # the main theme over it
    p.crash(b, 114); p.mel(['horns', 'tpt'], b, A, 98, tr=2); p.pad('tbn', b, A_EM, 48, 76); p.ost('violin', b, A_EM, 62, UP8, 68); p.ost('cello', b, A_EM, 38, GALLOP, 88); p.bass('tuba', b, A_EM, 28, 84); p.bass('bass', b, A_EM, 28, 90, pat=low); groove(b, 8, 2); b += 32
    # climbing by step, choir
    ch = 'C C D D Em Em F# B'.replace('F#', 'F'); p.mel('choir', b, 'G4:4 G4:2 C5:2 A4:4 A4:2 D5:2 B4:4 B4:2 E5:2 C5:4 D#5:4', 84); p.mel('horns', b, 'E4:3 G4:1 C5!:4 F#4:3 A4:1 D5!:4 G4:3 B4:1 E5!:4 A4:2 C5:2 B4!:4', 90); p.ost('violin', b, ch, 62, WIDE, 68); p.ost('viola', b, ch, 50, GALLOP, 70); p.ost('cello', b, ch, 36, GALLOP, 88); p.bass('bass', b, ch, 28, 90, pat=low); p.bass('tuba', b, ch, 28, 80); groove(b, 8, 2); p.roll('timp', b + 28, 4, 47, 40, 118); b += 32
    # theme again, a fourth up, everything
    g8 = 'Am F C G Am F Dm E'; p.crash(b, 118); p.mel(['tpt', 'horns'], b, A, 102, tr=7); p.mel('choir', b, A, 74, tr=7); p.pad('tbn', b, g8, 48, 80); p.ost('violin', b, g8, 62, WIDE, 68); p.ost('viola', b, g8, 50, GALLOP, 72); p.ost('cello', b, g8, 36, GALLOP, 90); p.bass('tuba', b, g8, 28, 86); p.bass('bass', b, g8, 28, 92, pat=low); groove(b, 8, 2); b += 32
    # a held breath, then round again
    p.crash(b, 100); ch = 'Em C Am B'; p.mel('horns', b, 'B4!:4 G4:4 A4:4 B4!:4', 86); p.ost('cello', b, ch, 38, GALLOP, 80); p.ost('viola', b, ch, 50, UP8, 66); p.pad('trem', b, ch, 64, 60); p.bass('bass', b, ch, 28, 84, pat=low); p.drum('taiko', b, 4, 'X..x..x.|X..x..x.|X.xxX.xx|XxxxXxxx', 43, 84); p.roll('kit', b + 13, 3, 38, 24, 112); b += 16
    return p, 8, b


def menu():
    p = Piece(84, 5, 55); ch = 'Dm:8 Bb:8 F:8 C:8'
    p.pad('strings', 0, ch, 50, 46); p.pad('oohs', 0, ch, 62, 44); p.bass('bass', 0, 'Dm Dm Bb Bb F F C C', 26, 58); p.ost('harp', 0, 'Dm Dm Bb Bb F F C C', 50, (0, 1, 2, 3, 4, 3, 2, 1), 56, dur=1.4); p.drum('taiko', 0, 8, 'X.......|........|......x.|X.......', 41, 48); p.mel('oboe', 16, 'A4:3 F4:1 C5:4 Bb4:2 A4:2 G4:4', 62)
    b = 32; p.mel('horns', b, A, 74); p.pad('strings', b, A_CH, 50, 54); p.ost('harp', b, A_CH, 50, (0, 1, 2, 3, 4, 3, 2, 1), 56, dur=1.4); p.bass('bass', b, A_CH, 28, 66); p.bass('cello', b, A_CH, 40, 60); p.drum('taiko', b, 8, 'X.....x.|X.......', 43, 60)
    b = 64; p.mel(['strings', 'vlns'], b, B2, 72, double=(12,)); p.pad('choir', b, B2_CH, 55, 54); p.mel('horns', b, 'F4:4 G4:4 A4:4 Bb4:4 A4:4 Bb4:4 G4:4 A4:4', 64); p.bass('bass', b, B2_CH, 28, 72); p.bass('tuba', b, B2_CH, 29, 56); p.ost('cello', b, B2_CH, 41, (0, 2, 3, 2), 58, step=1, dur=.95); p.drum('taiko', b, 8, 'X..x..x.', 43, 70); p.roll('timp', b + 28, 4, 45, 30, 90)
    b = 96; p.crash(b, 80); p.mel(['horns', 'tbn'], b, A, 88); p.pad('choir', b, A_CH, 57, 62); p.pad('strings', b, A_CH, 62, 62); p.bass('bass', b, A_CH, 28, 78); p.bass('tuba', b, A_CH, 29, 70); p.ost('cello', b, A_CH, 38, ROCK, 62); p.drum('taiko', b, 8, 'X..x..x.|X..x..xx', 45, 78); p.bass('timp', b, A_CH, 38, 80, pat=((0, .9),))
    b = 128; p.mel('flute', b, 'A5:3 F5:1 D6:3 C6:1 Bb5:2 A5:2 A5:4', 64); p.pad('strings', b, 'Dm Bb Gm A', 53, 46); p.ost('harp', b, 'Dm Bb Gm A', 50, (0, 1, 2, 3, 4, 3, 2, 1), 54, dur=1.4)
    return p, 0, 144


def story_peace():
    p = Piece(76, 7, 60); p.pad('strings', 0, 'F:8 Bb:4 C:4', 53, 46); p.pad('oohs', 0, 'F:8 Bb:4 C:4', 65, 40); p.ost('harp', 0, 'F F Bb C', 48, (0, 1, 2, 3, 4, 5, 4, 2), 60, dur=1.6); p.mel('celesta', 2, 'C6:1 A5:1 F6:2 -:2 E6:1 C6:1 D6:2 -:2 C6:2', 56); p.bass('bass', 0, 'F:8 Bb C', 29, 54)
    b = 16; p.mel('flute', b, B, 78, tr=12); p.pad('strings', b, B_CH.replace('A', 'C'), 53, 54); p.mel('horns', b + 16, 'F4:4 E4:4 D4:4 E4:4', 60); p.ost('harp', b, B_CH.replace('A', 'C'), 48, (0, 1, 2, 3, 4, 5, 4, 2), 58, dur=1.6); p.bass('cello', b, B_CH.replace('A', 'C'), 41, 58); p.bass('bass', b, B_CH.replace('A', 'C'), 29, 56)
    b = 48; m = B2.replace('C#5', 'C5'); p.mel(['strings', 'vlns'], b, m, 76, double=(12,)); c = 'F C Dm Bb F Gm C F'; p.pad('choir', b, c, 57, 50); p.mel('horns', b, 'F4:4 G4:4 A4:4 Bb4:4 A4:4 Bb4:4 G4:4 F4:4', 70); p.ost('harp', b, c, 48, (0, 1, 2, 3, 4, 5, 4, 2), 58, dur=1.6); p.bass('bass', b, c, 29, 66); p.bass('tuba', b, c, 29, 52); p.bass('timp', b, c, 41, 60, pat=((0, .9),))
    return p, 16, 80


def story_dark():
    p = Piece(72, 9, 58)  # 1.2 beats a second. Second moon at 0, Robo Planet at 7 s, pyramid at 13.5 s, attack at 20.8 s, white flash at 27.5 s
    p.pad('trem', 0, 'Dm:8 Eb:8 Dm:4 Ebdim:5', 50, 38, 2); p.bass('bass', 0, 'Dm:8 Dm:8 Dm:9', 26, 74, pat=((0, 7.8),)); p.note('taiko', 0, 3, 36, 70); p.mel('horns', 3, 'D3:3 Eb3:2', 54)
    p.note('taiko', 8, 3, 36, 104); p.mel(['tuba', 'tbn'], 8, 'D3:3 Eb3:3 D3:2', 70, tr=-12); p.pad('choir', 8, 'Dm:4 Ebdim:4 Dm:4 Ebdim:5', 50, 50); p.mel('cello', 11, 'D3:1 F3:1 Eb3:2 D3:1', 60, tr=-12)
    p.mel(['tbn', 'horns'], 16, 'D3:3 Eb3:1 F3:3 Eb3:1 D3:1', 82); p.bass('tuba', 16, 'Dm:4 Eb:4', 26, 76); p.drum('taiko', 16, 2, 'X...X...|X..xX.xx', 38, 86); p.roll('timp', 18, 7, 38, 20, 118); p.roll('kit', 22, 3, 38, 14, 104)
    b = 25; p.crash(b, 118)
    for i in range(8): p.ost('cello', b + i, 'Dm:1' if i % 4 < 3 else 'Eb:1', 38, (0, 0, 3, 0), 92, step=.25, dur=.22); p.ost('viola', b + i, 'Dm:1' if i % 4 < 3 else 'Eb:1', 50, (0, 0, 2, 0), 76, step=.25, dur=.22)
    p.mel(['tbn', 'horns'], b, 'D3!:1.5 F3:.5 Eb3:1 D3:1 G3!:1 Ab3!:2 A3:1', 106); p.mel('tpt_st', b, '-:2 A4!:.25 A4:.25 A4:.5 Bb4!:1 Bb4!:.25 Bb4:.25 Bb4:.5 D5!:1 Eb5!:.5 D5:.5 C#5!:1', 98)
    p.pad('choir', b, 'Dm Abdim', 57, 80); p.bass('tuba', b, 'Dm Ab', 26, 94, pat=((0, 1.8), (2, 1.8))); p.drum('taiko', b, 2, 'XxxXxxXx|XxXxxXxx', 43, 94); p.drum('kit', b, 2, 'X...X...', 35, 96); p.crash(b + 4, 110); p.roll('timp', b + 5, 3, 45, 50, 124)
    b += 8; p.crash(b, 124); p.note('taiko', b, 3, 36, 124); p.note('kit', b, 3, 35, 124); p.mel(['tbn', 'horns', 'tuba'], b, 'D3!:3', 112)
    # 28 s on: what is left. Cello and oboe on the main theme, slowly
    s = b + 3; b = s; c = 'Dm Bb F C Dm Bb Gm A'; slow = ' '.join(f'{x.split(":")[0].rstrip("!")}:{x.split(":")[1]}' for x in A.split()); p.mel('cello', b, slow, 78, tr=-12); p.mel('cello', b, slow, 66, tr=-12); p.pad('strings', b, c, 50, 44); p.bass('bass', b, c, 26, 56); p.drum('taiko', b, 8, 'x.......|........', 36, 56); p.mel('oboe', b + 16, 'A4:4 F4:2 G4:2 D5:4 C#5:4', 58)
    b += 32; p.mel('oboe', b, 'D5:3 C5:1 Bb4:4 A4:3 G4:1 E4:4 F4:3 E4:1 D4:4 Bb4:2 A4:2 A4:4', 62); p.pad('strings', b, 'Dm Bb F C Dm Bb Gm A', 53, 46); p.pad('oohs', b, 'Dm:8 F:8 Dm:8 Gm:4 A:4', 62, 40); p.bass('bass', b, 'Dm Bb F C Dm Bb Gm A', 26, 58); p.mel('bells', b, 'D4:16 D4:16', 44)
    return p, s, b + 32


def story_hope():
    p = Piece(140, 11, 48)  # a bar is 1.71 s. One line on black (2 bars), four heroes (2 bars each), the four together (8), close (2), Amanda (4), fist (2), title
    p.pad('trem', 0, 'Dm:4 A:4', 50, 40, 2); p.roll('timp', 2, 6, 38, 18, 118); p.roll('kit', 5, 3, 38, 16, 108); p.mel('horns', 0, 'D3:3 A3:1 C#4:4', 62); p.at = 8.0
    for k in range(4): p.crash(k * 8, 114); p.note('taiko', k * 8, 2, 36, 120)
    p.ost('cello', 0, 'Dm Dm Bb Bb F F C A', 38, ROCK, 84); p.ost('viola', 0, 'Dm Dm Bb Bb F F C A', 50, UP8, 68); p.drum('taiko', 0, 8, 'X..x..x.|X..x.xxx', 45, 90); p.drum('kit', 0, 8, '..x...x.', 38, 60); p.bass('bass', 0, 'Dm Dm Bb Bb F F C A', 28, 84); p.bass('tuba', 0, 'Dm Dm Bb Bb F F C A', 28, 78)
    p.mel(['horns', 'tpt'], 0, 'D4:3 A4:1 D5!:4 D5:1.5 C5:.5 Bb4:2 F4:4 C5!:3 A4:1 F5!:4 E5:3 C5:1 C#5!:4', 98); p.pad('tbn', 0, 'Dm:8 Bb:8 F:8 C A', 48, 74)
    b = 32; c = 'Dm Dm Bb Bb Gm Gm A A'; p.ost('cello', b, c, 38, ROCK, 58); p.ost('pizz', b, c, 50, UP8, 56); p.pad('strings', b, 'Dm:8 Bb:8 Gm:8 A:8', 53, 48); p.mel('horns', b, 'D4:3 E4:1 F4:4 D4:3 C4:1 Bb3:4 G4:3 F4:1 D4:4 E4:4 C#4:4', 68); p.drum('taiko', b, 8, 'X.......|x.....x.', 43, 62); p.bass('bass', b, c, 28, 60)
    b = 64; p.mel(['horns', 'strings'], b, 'D4:2 F4:2 A4:4', 82); p.pad('strings', b, 'Bb C', 53, 60); p.roll('timp', b + 4, 4, 41, 24, 80); p.bass('bass', b, 'Bb C', 28, 70)
    b = 72; c = 'F C/E Dm Bb'; p.mel('flute', b, 'A5:2 C6:2 G5:3 C5:1 F5:2 A5:2 D6:4', 70); p.ost('harp', b, c, 48, (0, 1, 2, 3, 4, 5, 4, 2), 58, dur=1.2); p.pad('strings', b, c, 57, 46); p.pad('oohs', b, c, 65, 42); p.bass('cello', b, c, 41, 50)
    b = 88; p.ost('cello', b, 'Gm A', 38, (0, 0, 0, 0, 0, 0, 0, 0), 76, step=.25, dur=.22); p.ost('violin', b, 'Gm A', 62, UP8, 70, step=.25, dur=.22); p.mel(['horns', 'tbn'], b, 'G3:2 A3:2 Bb3:2 C#4!:2', 92); p.roll('timp', b, 8, 45, 30, 124); p.roll('kit', b + 4, 4, 38, 20, 116)
    b = 96; p.crash(b, 124); p.note('taiko', b, 3, 36, 124); p.note('kit', b, 3, 35, 120); p.mel(['tpt', 'horns'], b, 'D5!:3 A4:.5 D5:.5 F5!:4 E5:2 C5:2 D5!:10', 104); p.mel('choir', b, 'D5:4 F5:4 E5:4 D5:10', 78); p.pad('tbn', b, 'Dm Bb C Dm:10', 50, 88); p.pad('strings', b, 'Dm Bb C Dm:10', 62, 82, 4); p.bass('tuba', b, 'Dm Bb C', 28, 90); p.note('tuba', b + 12, 10, 38, 90); p.note('bass', b + 12, 10, 26, 90); p.drum('taiko', b, 3, 'X..x..x.', 45, 92); p.crash(b + 12, 120); p.roll('timp', b + 12, 8, 38, 60, 100)
    p.at = 0.0; return p, None, 130


def boss():
    p = Piece(156, 13); ch = 'Cm Cm Db Cm Cm Cm Ab G'; R = 'C3!:.5 C3:.25 C3:.25 -:.5 Eb3!:.5 -:.5 C3:.5 Db3!:.5 C3:.5'
    def beat(at, n, v): p.drum('taiko', at, n, 'X.xX..x.|X.xX.xxx', 45, 84 + v); p.drum('kit', at, n, '..X...X.', 38, 60 + v); p.drum('kit', at, n, 'X..X..x.', 35, 80 + v)
    b = 0; p.crash(b, 110); p.roll('timp', 0, 4, 36, 40, 120); p.drum('taiko', 4, 1, 'X.X.XXXX', 43, 96); p.mel(['tbn', 'tuba'], 0, 'C3!:4 Db3!:4', 100); b = 8
    def riff(b, c, trs, v=92, hi=True):
        for i, t in enumerate(trs): p.mel(['tbn_st', 'brass_st'], b + i * 4, riff_for(c.split()[i], R, ('Eb3', 'E3')), v, tr=t)
        p.ost('cello', b, c, 36, (0, 0, 3, 0, 1, 0, 3, 2), 86, step=.5); p.ost('viola', b, c, 48, (0, 0, 2, 0, 3, 0, 2, 1), 70); p.bass('bass', b, c, 24, 88, pat=((0, 1.4), (1.5, .9), (3, .9)))
    p.crash(b); riff(b, ch, (0, 0, 1, 0, 0, 0, -4, -5)); beat(b, 8, 0); p.pad('trem', b, 'Cm:8 Db:4 Cm:4 Cm:8 Ab:4 G:4', 60, 58); p.mel('choir', b + 16, 'G4!:2 -:2 Ab4!:2 -:2 C5!:2 Bb4:1 Ab4:1 B4!:4', 80); b += 32
    T = 'C5!:1.5 D5:.5 Eb5:1 G5:1 F5!:3 Eb5:.5 D5:.5 Eb5!:1.5 D5:.5 C5:1 Ab4:1 G4:3 -:1 C5!:1.5 D5:.5 Eb5:1 C5:1 Ab5!:2 G5:1 F5:1 Eb5:1 D5:1 C5:1 Eb5:1 D5!:4'; TC = 'Cm Fm Ab G Cm Ab Fm G'
    p.crash(b); p.mel('tpt', b, T, 98); p.mel('horns', b, T, 92, tr=-12); p.pad('tbn', b, TC, 48, 80); p.ost('violin', b, TC, 60, WIDE, 64); riffc = TC; p.ost('cello', b, TC, 36, ROCK, 86); p.bass('tuba', b, TC, 28, 84); p.bass('bass', b, TC, 28, 86, pat=((0, 1.4), (1.5, .9), (3, .9))); beat(b, 8, 4); b += 32
    c = 'Fm Fm Gb Fm Db Db G G'; p.crash(b); riff(b, c, (5, 5, 6, 5, 1, 1, -5, -5), 94); beat(b, 8, 6); p.mel(['choir', 'horns'], b, 'C5!:3 Ab4:1 F5!:4 Gb5!:3 Eb5:1 F5!:4 Db5:3 F5:1 Ab5!:4 G5!:2 F5:2 D5!:4', 88); b += 32
    c = 'Cm:8 Abmaj7:8 Fm:8 G:8'; p.pad('trem', b, c, 55, 54); p.pad('oohs', b, c, 62, 50); p.ost('pizz', b, 'Cm Cm Ab Ab Fm Fm G G', 48, (0, None, 2, None, 1, None, 3, 2), 72); p.mel('clar', b, 'G4:3 Ab4:1 G4:4 Eb5:3 D5:1 C5:4 Ab4:3 Bb4:1 C5:4 B4:4 D5:4', 74); p.drum('taiko', b, 8, 'X.......|x..x....', 40, 74); p.bass('bass', b, 'Cm Cm Ab Ab Fm Fm G G', 24, 66); p.roll('timp', b + 24, 8, 43, 24, 118); p.roll('kit', b + 28, 4, 38, 20, 110); b += 32
    c = 'Dm Dm Eb Dm Dm Dm Bb A'; p.crash(b, 116); riff(b, c, (2, 2, 3, 2, 2, 2, -2, -3), 98); beat(b, 8, 8); p.mel(['tpt', 'horns'], b, 'D4:1.5 E4:.5 F4:1 A4:1 Bb4!:1.5 A4:.5 F4:2 Bb4!:1.5 A4:.5 G4:1 Bb4:1 A4:4 D4:1.5 E4:.5 F4:1 A4:1 D5!:2 C5:1 Bb4:1 D5:2 F5:2 E5!:2 C#5:2', 100); p.pad('choir', b, c, 57, 72); b += 32
    p.crash(b); p.mel('tpt', b, T, 98, tr=2); p.mel(['horns', 'choir'], b, T, 88, tr=-10); d = 'Dm Gm Bb A Dm Bb Gm G'; p.pad('tbn', b, d, 48, 82); p.ost('violin', b, d, 62, WIDE, 66); p.ost('cello', b, d, 38, ROCK, 88); p.bass('tuba', b, d, 28, 86); p.bass('bass', b, d, 28, 88, pat=((0, 1.4), (1.5, .9), (3, .9))); beat(b, 8, 8); b += 32
    return p, 8, b


def victory():
    p = Piece(126, 15, 55); p.roll('kit', 0, 1, 38, 40, 110); p.crash(1, 116); p.mel(['tpt', 'horns'], 1, 'D4!:.75 D4:.25 D4:.5 E4:.5 F#4!:1 A4:1 B4!:1.5 A4:.5 D5!:2 E5:1 D5:.5 E5:.5 F#5!:7', 102); p.pad('tbn', 1, 'D:4 G:2 Bb:2 C:2 D:7', 50, 88); p.pad('strings', 1, 'D:4 G:2 Bb:2 C:2 D:7', 62, 80, 4); p.pad('choir', 5, 'G:2 Bb:2 C:2 D:7', 57, 70); p.bass('tuba', 1, 'D:4 G:2 Bb:2 C:2 D:7', 28, 88); p.drum('taiko', 1, 2, 'X..x..x.|X...X...', 45, 92); p.roll('timp', 9, 2, 45, 50, 118); p.crash(11, 120); p.roll('timp', 11, 5, 38, 80, 60); p.ost('harp', 11, 'D:4', 50, (0, 1, 2, 3, 4, 5, 4, 5), 70, step=.25, dur=1.5)
    return p, None, 22


def gameover():
    p = Piece(66, 17, 60); p.pad('strings', 0, 'Dm Bb Gm:2 A:2 Dm:6', 50, 54); p.mel('cello', 0, 'D4:1.5 E4:.5 F4:1 A4:1 Bb4:1.5 A4:.5 F4:2 G4:1 F4:1 E4:2 D4:5', 80, tr=-12); p.mel('horns', 8, 'D4:2 C#4:2 D4:5', 56); p.bass('bass', 0, 'Dm Bb Gm:2 A:2 Dm:6', 26, 60); p.note('taiko', 0, 3, 36, 84); p.note('taiko', 12, 3, 36, 74)
    return p, None, 20


C1 = 'A4:3 B4:1 C5:2 E5:2  D5:3 C5:1 B4:4  C5:3 D5:1 E5:2 G5:2  F5:2 E5:2 E5:4'      # the cavern's own tune, A minor
C1_CH = 'Am F Dm E Am C Dm E'
C2 = 'E5:3 D5:1 C5:2 A4:2  Bb4:3 A4:1 G4:4  A4:2 C5:2 F5:3 E5:1  D5:2 B4:2 G#4:4'
C2_CH = 'Am Am Bb Gm F F E E'


def level3():
    """Temporal Cavern: dark, slow and curious. Water, plucked strings and single woodwinds; the choir and low brass are the deep."""
    p = Piece(100, 31, 62); b = 0; walk = ((0, 1.4), (1.5, .8), (2.5, 1.2))
    def pulse(at, bars, lvl):
        p.drum('taiko', at, bars, 'X.....x.|X..x....', 41, 58 + lvl * 7)
        if lvl > 1: p.drum('taiko', at, bars, '....x...|....x.x.', 50, 62 + lvl * 4)
    drip = (0, None, 4, None, 2, None, None, 5); step = (0, None, 2, 1, None, 0, 3, None)
    # drops falling in the dark
    p.pad('strings', 0, 'Am:8 F:4 E:4', 45, 42); p.ost('celesta', 0, 'Am Am F E', 69, drip, 52, dur=.9); p.bass('bass', 0, 'Am:8 F E', 26, 54, pat=((0, 3.8),)); p.mel('bells', 0, 'A4:8 F4:4 E4:4', 40); p.mel('flute', 6, 'E5:2 F5:1 D5:1 E5:6', 50); b = 16
    # the tune: clarinet over plucked strings
    p.mel('clar', b, C1, 78); p.ost('pizz', b, C1_CH, 45, step, 74); p.ost('celesta', b, C1_CH, 69, drip, 44, dur=.9); p.pad('strings', b, C1_CH, 57, 40); p.bass('bass', b, C1_CH, 26, 62, pat=walk); pulse(b, 8, 0); b += 32
    # oboe answers, violas start to move
    p.mel('oboe', b, C2, 74); p.mel('clar', b + 2, 'A4:4 -:2 C5:2 G4:4 -:4 F4:4 A4:4 E4:6', 58); p.ost('viola', b, C2_CH, 52, UP8, 50); p.ost('pizz', b, C2_CH, 45, step, 72); p.pad('oohs', b, C2_CH, 60, 40); p.bass('bass', b, C2_CH, 26, 66, pat=walk); pulse(b, 8, 1); b += 32
    # deeper: low brass and choir over a drone
    ch = 'Am Bb Am Bb Am F Dm E'; p.pad('trem', b, ch, 57, 46); p.mel(['tbn', 'cello'], b, 'A2:3 C3:1 Bb2:4 A2:3 E3:1 D3:2 Bb2:2 C3:3 B2:1 A2:2 C3:2 D3:3 F3:1 E3:4', 72); p.pad('choir', b, ch, 57, 50); p.bass('bass', b, ch, 26, 70, pat=((0, 3.8),)); p.ost('celesta', b, ch, 69, drip, 48, dur=.9); p.ost('cello', b + 16, 'Am F Dm E', 45, (0, None, None, 0, None, None, 0, None), 62); pulse(b, 8, 1); b += 32
    # Flash's theme, far from home: solo cello, then horns
    c = 'Am F C G Am F Dm E'; p.mel('cello', b, A, 80, tr=-5); p.ost('harp', b, c, 52, (0, 1, 2, 3, 4, 3, 2, 1), 54, dur=1.2); p.pad('strings', b, c, 57, 44); p.bass('bass', b, c, 26, 62); p.mel('flute', b + 12, 'D5:1 G5:3', 52); p.mel('flute', b + 28, 'G#5:1 B5:3', 52); p.drum('taiko', b, 8, 'X.......|......x.', 41, 58); b += 32
    # blue crystals: harp, celesta and high strings
    ch = 'F C G Am F C Dm E'; p.ost('harp', b, ch, 53, (0, 2, 3, 4, 5, 4, 3, 2), 62, dur=1.2); p.ost('celesta', b, ch, 72, (5, 4, 2, 4, 5, 4, 3, 2), 46, dur=.8); p.mel(['strings', 'vlns'], b, 'C5:3 A4:1 E5:4 D5:3 B4:1 C5:4 A4:2 C5:2 G5:4 F5:2 E5:1 D5:1 E5:4', 72); p.pad('oohs', b, ch, 65, 46); p.bass('cello', b, ch, 41, 56); p.bass('bass', b, ch, 28, 58); p.drum('taiko', b, 8, 'X.....x.|........', 43, 56); b += 32
    # all of it together: horns take the cavern's tune
    p.crash(b, 76); p.mel('horns', b, C1, 88); p.mel(['strings', 'vlns'], b, 'E5:4 F5:4 F5:4 E5:4 A5:4 G5:4 A5:4 G#5:4', 66); p.pad('tbn', b, C1_CH, 48, 58); p.ost('viola', b, C1_CH, 52, UP8, 62); p.ost('cello', b, C1_CH, 40, (0, 0, 3, 0, 2, 0, 3, 2), 68); p.pad('choir', b, C1_CH, 57, 54); p.bass('bass', b, C1_CH, 26, 78, pat=walk); p.bass('tuba', b, C1_CH, 26, 62); pulse(b, 8, 3); b += 32
    p.mel(['horns', 'oboe'], b, C2, 82); p.ost('viola', b, C2_CH, 52, UP8, 58); p.ost('pizz', b, C2_CH, 45, step, 76); p.pad('trem', b, C2_CH, 60, 50); p.bass('bass', b, C2_CH, 26, 74, pat=walk); pulse(b, 8, 2); p.roll('timp', b + 28, 4, 40, 20, 78); b += 32
    # and back to the drops
    p.pad('strings', b, 'Am:8 F:4 E:4', 45, 42); p.ost('celesta', b, 'Am Am F E', 69, drip, 52, dur=.9); p.bass('bass', b, 'Am:8 F E', 26, 58, pat=((0, 3.8),)); p.mel('bells', b, 'A4:8 F4:4 E4:4', 40); p.mel('clar', b + 4, 'E4:3 F4:1 D4:4 E4:4', 60); b += 16
    return p, 16, b


def level4():
    """The way out: the cavern's tune again, but fifty years younger and going up. Harp and woodwinds instead of drips, the warm theme growing as he climbs."""
    p = Piece(108, 37, 58); b = 0; walk = ((0, 1.4), (1.5, .8), (2.5, 1.2)); step = (0, None, 2, 1, None, 0, 3, None); harp = (0, 1, 2, 3, 4, 3, 2, 1)
    def pulse(at, bars, lvl):
        p.drum('taiko', at, bars, 'X.....x.|X..x..x.', 43, 56 + lvl * 7)
        if lvl > 1: p.drum('taiko', at, bars, '....x...|....x.xx', 52, 60 + lvl * 4)
    # first light: harp over a held chord
    p.pad('strings', 0, 'F:8 C:4 E:4', 53, 42); p.ost('harp', 0, 'F F C E', 53, harp, 58, dur=1.3); p.bass('bass', 0, 'F:8 C E', 26, 54, pat=((0, 3.8),)); p.mel('flute', 4, 'C5:1 D5:1 E5:2 G5:3 E5:1 G#5:4', 52); b = 16
    # the cavern's tune on the flute, walking
    p.mel('flute', b, C1, 74, tr=12); p.ost('pizz', b, C1_CH, 45, step, 74); p.ost('harp', b, C1_CH, 57, harp, 48, dur=1.1); p.pad('strings', b, C1_CH, 57, 42); p.bass('bass', b, C1_CH, 26, 64, pat=walk); pulse(b, 8, 0); b += 32
    # the warm theme answers it: clarinet, then oboe above
    c = B_CH.replace('A', 'C'); p.mel('clar', b, B, 78); p.mel('oboe', b + 16, 'A5:4 G5:4 F5:4 E5:4', 56); p.ost('viola', b, c, 52, UP8, 52); p.ost('pizz', b, c, 45, step, 72); p.pad('oohs', b, c, 60, 40); p.bass('bass', b, c, 26, 68, pat=walk); pulse(b, 8, 1); b += 32
    # horns take the climb, a step higher every two bars
    ch = 'Dm Dm Em Em F F G E'; p.mel('horns', b, 'D4:1.5 E4:.5 F4:2 A4:4 E4:1.5 F4:.5 G4:2 B4:4 F4:1.5 G4:.5 A4:2 C5:4 G4:1.5 A4:.5 B4:2 E5:2 D5:1 B4:1', 82); p.ost('viola', b, ch, 52, UP8, 58); p.ost('cello', b, ch, 40, ROCK, 64); p.ost('celesta', b, ch, 72, (5, 4, 2, 4, 5, 4, 3, 2), 42, dur=.8); p.pad('strings', b, ch, 60, 50); p.bass('bass', b, ch, 26, 74, pat=walk); pulse(b, 8, 2); b += 32
    # Flash's theme with the sun on it
    c = 'Am F C G Am F Dm E'; p.crash(b, 72); p.mel(['strings', 'vlns'], b, A, 78, tr=7); p.mel('horns', b, 'A4:4 F4:4 G4:4 G4:4 A4:4 C5:4 A4:4 G#4:4', 66); p.ost('harp', b, c, 52, harp, 58, dur=1.2); p.ost('cello', b, c, 40, ROCK, 64); p.pad('choir', b, c, 57, 48); p.bass('bass', b, c, 26, 74, pat=walk); p.bass('tuba', b, c, 26, 54); pulse(b, 8, 2); b += 32
    # quiet water: harp, celesta, one voice
    c = 'F C Bb F Dm Am Bb C'; p.mel('oboe', b, 'C5:3 A4:1 G4:4 D5:3 C5:1 A4:4 F5:3 E5:1 C5:4 D5:2 F5:2 E5:4', 70); p.ost('harp', b, c, 48, (0, 1, 2, 3, 4, 5, 4, 2), 58, dur=1.4); p.ost('celesta', b, c, 72, (None, 4, None, 2, None, 5, None, 3), 44, dur=.8); p.pad('oohs', b, c, 60, 44); p.bass('cello', b, c, 41, 54); p.bass('bass', b, c, 28, 58, pat=((0, 3.8),)); p.drum('taiko', b, 8, 'X.......|......x.', 43, 52); b += 32
    # both tunes at once
    p.crash(b, 80); p.mel('horns', b, C1, 86); p.mel(['strings', 'vlns'], b, 'E5:4 F5:4 F5:4 G#5:4 A5:4 G5:4 A5:4 B5:4', 68); p.ost('viola', b, C1_CH, 52, UP8, 62); p.ost('cello', b, C1_CH, 40, ROCK, 68); p.pad('tbn', b, C1_CH, 48, 56); p.bass('bass', b, C1_CH, 26, 78, pat=walk); p.bass('tuba', b, C1_CH, 26, 60); pulse(b, 8, 3); p.roll('timp', b + 28, 4, 40, 18, 74); b += 32
    p.pad('strings', b, 'F:8 C:4 E:4', 53, 44); p.ost('harp', b, 'F F C E', 53, harp, 58, dur=1.3); p.bass('bass', b, 'F:8 C E', 26, 58, pat=((0, 3.8),)); p.mel('clar', b + 2, 'A4:3 C5:1 A4:2 G4:4 G#4:4', 58); b += 16
    return p, 16, b


def level5():
    """City of Light: the golden age, awake and on the move. The warm theme in full sun, quick strings, bright horns; Flash's own theme in major company."""
    p = Piece(138, 45, 46); b = 0; walk = ((0, 1.4), (1.5, .8), (2.5, 1.2)); run = ((0, .9), (1.5, .9), (2.5, .9), (3.5, .45)); FLOW, PICK = (0, 2, 3, 2, 4, 2, 3, 2), (0, None, 2, 3, None, 2, 4, None)
    def groove(at, bars, lvl):
        p.drum('taiko', at, bars, 'X..x..x.|X..x..xx', 45, 60 + lvl * 7); p.drum('kit', at, bars, '..x...x.', 42, 44 + lvl * 5)
        if lvl > 1: p.drum('kit', at, bars, '....X...', 38, 60 + lvl * 4); p.drum('taiko', at, bars, '....x...|....x.xx', 52, 70)
    # lights come on: harp and quick strings
    c = 'F Bb F C'; p.pad('strings', 0, c, 53, 44); p.ost('harp', 0, c, 53, (0, 1, 2, 3, 4, 5, 4, 2), 62, dur=1.1); p.ost('pizz', 0, c, 53, PICK, 66); p.bass('bass', 0, c, 28, 58, pat=walk); p.mel('flute', 8, 'C6:1.5 A5:.5 F5:1 G5:1 A5:3 -:1', 60); groove(0, 4, 0); b = 16
    # the warm theme on horns, violins running under it
    c = B_CH.replace('A', 'C'); p.crash(b, 70); p.mel('horns', b, B, 88); p.ost('violin', b, c, 64, FLOW, 60); p.ost('viola', b, c, 52, UP8, 56); p.ost('cello', b, c, 41, ROCK, 66); p.bass('bass', b, c, 28, 78, pat=run); groove(b, 8, 1); b += 32
    c = B2_CH.rsplit(' ', 1)[0] + ' C'; p.mel(['strings', 'vlns'], b, B2.replace('C#5', 'C5'), 84, double=(12,)); p.mel('horns', b, 'F4:4 G4:4 A4:4 Bb4:4 A4:4 Bb4:4 G4:4 G4:4', 72); p.ost('viola', b, c, 52, UP8, 60); p.ost('cello', b, c, 41, ROCK, 70); p.pad('tbn', b, c, 48, 56); p.bass('bass', b, c, 28, 82, pat=run); p.bass('tuba', b, c, 28, 58); groove(b, 8, 2); b += 32
    # traffic: woodwinds chase each other over plucked strings
    c = 'Dm Bb F C Dm Gm Bb C'; p.mel('flute', b, 'A5:.5 D6:.5 A5:.5 F5:.5 E5:1 F5:1 D5:.5 F5:.5 Bb5:.5 F5:.5 D5:2 C5:.5 F5:.5 A5:.5 C6:.5 A5:1 F5:1 G5:3 -:1', 70); p.mel('oboe', b + 16, 'A5:.5 D6:.5 A5:.5 F5:.5 E5:1 F5:1 G5:.5 Bb5:.5 D6:.5 Bb5:.5 G5:2 F5:.5 D5:.5 F5:.5 Bb5:.5 A5:1 G5:1 G5:3 -:1', 70); p.ost('pizz', b, c, 50, PICK, 78); p.ost('viola', b, c, 50, UP8, 50); p.pad('oohs', b, c, 62, 40); p.bass('bass', b, c, 26, 72, pat=walk); groove(b, 8, 1); b += 32
    # his own theme over it, trumpets
    c = 'Dm Bb F C Dm Bb Gm C'; p.crash(b, 92); p.mel(['tpt', 'horns'], b, A.replace('A4!:3 -:1', 'G4!:3 -:1'), 92); p.ost('violin', b, c, 62, WIDE, 64); p.ost('viola', b, c, 50, GALLOP, 66); p.ost('cello', b, c, 38, GALLOP, 80); p.pad('tbn', b, c, 48, 66); p.pad('choir', b, c, 62, 50); p.bass('bass', b, c, 26, 86, pat=run); p.bass('tuba', b, c, 26, 68); groove(b, 8, 3); b += 32
    # up over the roofs: rising by step, then the warm theme with everything
    c = 'Bb C Dm F Bb C F C'; p.mel(['strings', 'vlns'], b, 'D5:3 F5:1 E5:3 G5:1 F5:3 A5:1 C6:4 Bb5:2 D6:2 C6:2 E5:2 F5:4 G5:4', 80); p.mel('horns', b, 'Bb4:4 C5:4 D5:4 F5!:4 D5:4 E5:4 F5:4 E5!:4', 84); p.ost('harp', b, c, 50, (0, 1, 2, 3, 4, 5, 4, 2), 62, dur=1); p.ost('cello', b, c, 41, ROCK, 74); p.pad('choir', b, c, 57, 54); p.bass('bass', b, c, 28, 82, pat=run); groove(b, 8, 2); p.roll('timp', b + 28, 4, 48, 24, 96); b += 32
    c = B_CH.replace('A', 'C'); p.crash(b, 104); p.mel(['horns', 'tpt'], b, B, 94); p.mel(['strings', 'vlns'], b, 'C6:4 G5:4 A5:4 F5:4 A5:4 G5:4 F5:4 E5:4', 78); p.ost('violin', b, c, 64, FLOW, 64); p.ost('viola', b, c, 52, GALLOP, 66); p.ost('cello', b, c, 41, GALLOP, 82); p.pad('tbn', b, c, 48, 70); p.pad('choir', b, c, 57, 58); p.bass('tuba', b, c, 28, 72); p.bass('bass', b, c, 28, 88, pat=run); groove(b, 8, 3); b += 32
    c = 'F Bb F C'; p.pad('strings', b, c, 53, 46); p.ost('harp', b, c, 53, (0, 1, 2, 3, 4, 5, 4, 2), 62, dur=1.1); p.ost('pizz', b, c, 53, PICK, 68); p.bass('bass', b, c, 28, 62, pat=walk); p.mel('clar', b + 2, 'A4:2 C5:2 D5:2 C5:2 A4:4 G4:3', 62); groove(b, 4, 0); b += 16
    return p, 16, b


def steam():
    """The steam is coming up under him: the cavern's tune at a run, and every eight bars it climbs a step."""
    p = Piece(158, 39, 42); b = 0; low = ((0, .9), (1.5, .9), (2.5, .9), (3.5, .45))
    def groove(at, bars, lvl):
        p.drum('taiko', at, bars, 'XxxXxxXx|XxxXxXxx', 43, 74 + lvl * 6); p.drum('kit', at, bars, '..x...x.', 38, 50 + lvl * 6)
        if lvl > 1: p.drum('taiko', at, bars, '....X...|....X.xx', 52, 86)
    p.crash(0, 112); p.note('taiko', 0, 3, 36, 118); p.pad('trem', 0, 'Am:4 Bb:4', 57, 72); p.ost('cello', 0, 'Am Bb', 45, GALLOP, 86); p.mel(['tbn', 'tuba'], 0, 'A3!:4 Bb3!:4', 96, tr=-12); p.roll('timp', 4, 4, 45, 30, 112); groove(0, 2, 1); b = 8
    # the tune at a run
    p.crash(b, 104); p.mel(['horns', 'clar'], b, C1, 92); p.ost('viola', b, C1_CH, 57, UP8, 72); p.ost('cello', b, C1_CH, 45, GALLOP, 86); p.pad('trem', b, C1_CH, 69, 50); p.bass('bass', b, C1_CH, 26, 88, pat=low); groove(b, 8, 1); b += 32
    # up a step, trumpets answering
    c = 'Bm G Em F# Bm D Em F#'; p.crash(b, 106); p.mel(['horns', 'tpt'], b, C1, 94, tr=2); p.ost('violin', b, c, 62, WIDE, 64); p.ost('viola', b, c, 54, GALLOP, 70); p.ost('cello', b, c, 42, GALLOP, 88); p.pad('tbn', b, c, 50, 72); p.bass('bass', b, c, 26, 90, pat=low); p.bass('tuba', b, c, 26, 78); groove(b, 8, 2); b += 32
    # higher: Flash's theme, choir behind it
    c = 'Dm Bb F C Dm Bb Gm A'; p.crash(b, 112); p.mel(['tpt', 'horns'], b, A, 100, tr=0); p.mel('choir', b, A, 76, tr=0); p.pad('tbn', b, c, 48, 76); p.ost('violin', b, c, 62, UP8, 68); p.ost('viola', b, c, 50, GALLOP, 72); p.ost('cello', b, c, 38, GALLOP, 90); p.bass('tuba', b, c, 26, 84); p.bass('bass', b, c, 26, 92, pat=low); groove(b, 8, 2); b += 32
    # one bar to a step, no rest
    c = 'Dm Eb F Gm A Bb C E'; p.mel('horns', b, 'D4!:4 Eb4!:4 F4!:4 G4!:4 A4!:4 Bb4!:4 C5!:4 E5!:4', 92); p.mel(['strings', 'vlns'], b, 'A4:4 Bb4:4 C5:4 D5:4 E5:4 F5:4 G5:4 G#5:4', 78, double=(12,)); p.ost('viola', b, c, 50, GALLOP, 72); p.ost('cello', b, c, 38, GALLOP, 90); p.bass('bass', b, c, 26, 90, pat=low); p.drum('taiko', b, 8, 'X..X..X.|X..X..Xx', 43, 92); p.roll('kit', b + 28, 4, 38, 24, 112); p.roll('timp', b + 28, 4, 40, 36, 116); b += 32
    return p, 8, b


K1 = 'E4!:3 F4:1 E4:2 B4:2  C5!:3 B4:1 A4:4  B4!:3 C5:1 B4:2 E5:2  D#5!:4 B4:4'
K1_CH = 'Em Em Am Am Em C B B'


def keeper():
    """The one who guards the cavern: old, heavy and sad rather than evil. Choir and low brass over drums, in E."""
    p = Piece(136, 33, 50); b = 0; low = ((0, 1.4), (1.5, .9), (3, .9)); STOMP = 'X..X..X.|X..X.xX.'
    def beat(at, n, v): p.drum('taiko', at, n, STOMP, 41, 84 + v); p.drum('taiko', at, n, '....X...|....X.xx', 50, 70 + v)
    p.crash(0, 104); p.note('taiko', 0, 3, 36, 120); p.pad('choir', 0, 'Em:4 F:4', 52, 80); p.mel(['tbn', 'tuba'], 0, 'E3!:4 F3!:4', 96, tr=-12); p.roll('timp', 4, 4, 40, 30, 114); b = 8
    # choir carries the tune, stamping strings below
    p.crash(b, 104); p.mel('choir', b, K1, 92); p.mel('tbn', b, K1, 82, tr=-12); p.ost('cello', b, K1_CH, 40, GALLOP, 84); p.ost('viola', b, K1_CH, 52, GALLOP, 66); p.bass('bass', b, K1_CH, 28, 88, pat=low); p.pad('trem', b, K1_CH, 64, 52); beat(b, 8, 0); b += 32
    # horns reply, violins climb
    c = 'C G Am Em F C B B'; p.mel(['horns', 'tpt'], b, 'G4!:3 A4:1 B4:2 D5:2 C5!:3 B4:1 G4:4 A4!:3 C5:1 E5:2 G5:2 F#5!:4 D#5:4', 94); p.ost('violin', b, c, 64, WIDE, 62); p.ost('cello', b, c, 40, ROCK, 84); p.pad('tbn', b, c, 48, 72); p.bass('tuba', b, c, 28, 80); p.bass('bass', b, c, 28, 88, pat=low); beat(b, 8, 4); b += 32
    # he tires: oboe and cello alone, only a heartbeat under them
    c = 'Em C Am B Em C F B'; p.pad('strings', b, c, 52, 50); p.mel('oboe', b, 'B4:3 C5:1 G4:4 A4:2 C5:2 B4:4 E5:3 D5:1 C5:4 A4:2 F4:2 D#4:4', 72); p.mel('cello', b, 'E3:8 A3:4 F#3:4 G3:4 E3:4 F3:4 B2:4', 66); p.ost('pizz', b, c, 52, (0, None, None, 2, None, None, 1, None), 66); p.drum('taiko', b, 8, 'X..X....', 38, 72); p.bass('bass', b, c, 28, 66, pat=((0, 3.8),)); p.roll('timp', b + 26, 6, 40, 24, 118); b += 32
    # everything
    p.crash(b, 116); p.mel(['choir', 'horns'], b, K1, 96); p.mel(['tpt'], b, K1, 90); p.mel('tbn', b, K1, 88, tr=-12); p.ost('violin', b, K1_CH, 64, UP8, 66); p.ost('cello', b, K1_CH, 40, GALLOP, 90); p.ost('viola', b, K1_CH, 52, GALLOP, 72); p.bass('tuba', b, K1_CH, 28, 86); p.bass('bass', b, K1_CH, 28, 92, pat=low); beat(b, 8, 10); b += 32
    c = 'Em F Em F Am F B B'; p.crash(b, 108)
    for i, t in enumerate((2, 3, 2, 3, 7, 3, -3, -3)): p.mel(['tbn_st', 'brass_st'], b + i * 4, riff_for(c.split()[i]), 90, tr=t - (12 if t > 5 else 0))
    p.ost('cello', b, c, 40, GALLOP, 88); p.ost('viola', b, c, 52, GALLOP, 70); p.pad('choir', b, c, 59, 74); p.mel('horns', b + 16, 'E5!:3 C5:1 A4:4 B4!:4 D#5!:4', 92); p.bass('bass', b, c, 28, 90, pat=low); beat(b, 8, 6); p.roll('timp', b + 28, 4, 40, 40, 120); b += 32
    return p, 8, b


def reunion():
    """The blue light, and three friends walking up to him. The warm theme, then the heroic one as they leave together."""
    p = Piece(88, 35, 60); c = 'F C/E Dm Bb'; p.pad('strings', 0, 'Bb:4 C:4', 53, 40); p.pad('oohs', 0, 'Bb:4 C:4', 65, 40); p.ost('harp', 0, 'Bb C', 46, (0, 1, 2, 3, 4, 5, 4, 3), 56, dur=1.4); p.mel('celesta', 0, 'F5:1 D5:1 Bb5:2 E5:1 C5:1 G5:2', 46); p.bass('bass', 0, 'Bb C', 28, 50)
    b = 8; p.mel('horns', b, 'A4:2 C5:2 G4:3 C4:1 F4:2 A4:2 D5:3 C5:1', 74); p.mel('flute', b + 8, 'F5:2 A5:2 F5:4', 56); p.pad('strings', b, c, 53, 54); p.ost('harp', b, c, 48, (0, 1, 2, 3, 4, 5, 4, 2), 58, dur=1.4); p.bass('cello', b, c, 41, 58); p.bass('bass', b, c, 28, 58)
    b = 24; c = 'F C Bb C'; p.mel(['strings', 'vlns'], b, 'C5:2 A4:2 G4:2 C5:2 D5:2 F5:2 E5:3 G5:1', 80, double=(12,)); p.mel('horns', b, 'F4:4 E4:4 F4:4 G4:4', 74); p.pad('choir', b, c, 57, 54); p.ost('harp', b, c, 48, (0, 1, 2, 3, 4, 5, 4, 2), 58, dur=1.4); p.bass('bass', b, c, 28, 68); p.bass('tuba', b, c, 28, 54); p.roll('timp', b + 12, 4, 36, 16, 84)
    b = 40; c = 'F Bb Gm C F:8'; p.crash(b, 84); p.mel(['horns', 'tpt'], b, 'F4:1.5 G4:.5 A4:1 C5:1 D5!:1.5 C5:.5 A4:2 Bb4:1.5 A4:.5 G4:1 Bb4:1 C5!:4 F5!:8', 86); p.mel(['strings', 'vlns'], b, 'A5:4 F5:4 G5:4 E5:4 A5:8', 74); p.pad('choir', b, c, 57, 62); p.pad('tbn', b, c, 48, 62); p.ost('harp', b, 'F Bb Gm C F F', 48, (0, 1, 2, 3, 4, 5, 4, 2), 58, dur=1.4); p.bass('bass', b, c, 28, 76); p.bass('tuba', b, c, 28, 64); p.drum('taiko', b, 4, 'X.....x.|X..x..x.', 41, 66)
    return p, None, 66


def portal_told():
    """Three sentences on black, at 0.9, 5.3 and 9.6 seconds. One beat is one second. Almost nothing: a deep note, bells, breath."""
    p = Piece(60, 41, 72); p.note('bass', 0, 9, 26, 62); p.note('bass', 9, 10.4, 26, 70); p.note('taiko', 0, 3, 36, 66)
    p.pad('strings', .4, 'Dm:4.8 Ebmaj7:4.4 Dm:4.6 Bbmaj7:2.6 A:2.2', 45, 38, 2); p.pad('oohs', 5.2, 'Ebmaj7:4.4 Dm:4.6 Bbmaj7:2.6 A:2.2', 62, 36)
    p.mel('bells', .9, 'D5:4.4 Bb4:4.3 A5:4', 52); p.mel('celesta', .9, 'A5:.5 F5:.5 E5:1 D5:2.4 G5:.5 F5:.5 Eb5:3.3 D6:.5 C6:.5 A5:1 F5:2 E5:1 D5:1 C#5:2', 46); p.ost('harp', 9.6, 'Dm:2 Dm:2 Bb:2 A:2', 50, (0, 2, 3, 4), 44, step=.5, dur=1.6)
    p.mel('horns', 11.6, 'D3:2.2 F3:1.6 E3:2.6', 44); p.pad('trem', 13.6, 'Bb:2.4 A:2.6', 50, 46, 2); p.roll('timp', 14.2, 4.3, 33, 12, 112); p.roll('kit', 16, 2.5, 38, 10, 96); return p, None, 18.6


def portal():
    """The portal, the walk up to it, and through. A beat (0.54 s) is one footstep: portal at 0, walk at 10, the side view at 22, the four go through on 27, 30, 33 and 36, white at 41.5, the three words after it."""
    p = Piece(60 / .54, 43, 62); step = 'X.x.X.x.'
    # it stands there
    p.crash(0, 112); p.note('taiko', 0, 3, 36, 124); p.note('kit', 0, 3, 35, 118); p.roll('timp', 0, 6, 38, 74, 20); p.note('tuba', 0, 9, 26, 92); p.note('bass', 0, 10, 26, 92); p.mel(['tbn', 'horns'], 0, 'D3!:6 Eb3:4', 86); p.pad('choir', 0, 'Dm:6 Eb:4', 57, 78, 4); p.pad('trem', 0, 'Dm:6 Eb:4', 62, 54); p.ost('harp', 0, 'Dm:4 Dm:2 Eb:4', 50, (0, 1, 2, 3, 4, 5, 4, 3), 62, step=.5, dur=1.4); p.ost('celesta', 0, 'Dm:4 Dm:2 Eb:4', 74, (5, 3, 4, 2, 5, 3, 4, 2), 44, step=.5, dur=.8); p.mel('bells', 0, 'D5:4 A4:2 Bb4:4', 50)
    # they walk: his theme, one drum stroke to a step
    b = 10; c = 'Dm Bb F'; p.mel('horns', b, 'D4:1.5 E4:.5 F4:1 A4:1 Bb4!:1.5 A4:.5 F4:2 C5!:1.5 Bb4:.5 A4:2', 90); p.mel('cello', b, 'D4:1.5 E4:.5 F4:1 A4:1 Bb4:1.5 A4:.5 F4:2 C5:1.5 Bb4:.5 A4:2', 76, tr=-12); p.pad('strings', b, c, 53, 58); p.ost('viola', b, c, 50, UP8, 60); p.bass('bass', b, c, 26, 78); p.bass('tuba', b, c, 26, 64); p.drum('taiko', b, 3, step, 41, 80); p.pad('oohs', b, c, 65, 44)
    # up to it and through, a step higher each time
    b = 22; p.crash(b, 88); p.mel(['horns', 'tpt'], b, 'E4:2 F4:1 G4:2', 88); c = 'C:5 Bb:3 C:3 Dm:3 F:3 A:2.5'; p.pad('strings', b, c, 57, 68, 4); p.pad('tbn', b, c, 48, 70); p.pad('choir', b + 5, 'Bb:3 C:3 Dm:3 F:3 A:2.5', 62, 74); p.drum('taiko', b, 1, step, 41, 86); p.note('bass', b, 5, 24, 82)
    for i, (n, lo, ch) in enumerate((('Bb4', 34, 'Bb'), ('C5', 24, 'C'), ('D5', 26, 'Dm'), ('F5', 29, 'F'))):
        k = 27 + i * 3; p.crash(k, 84 + i * 8); p.note('taiko', k, 2, 36, 104 + i * 5); p.note('taiko', k + 1.5, 1, 41, 78); p.note('taiko', k + 2, 1, 41, 84); p.note('taiko', k + 2.5, 1, 43, 88); p.mel(['horns', 'tpt'], k, f'{n}!:3', 90 + i * 4); p.mel(['strings', 'vlns'], k, f'{n}:3', 78 + i * 4, tr=12); p.note('bass', k, 3, lo, 86); p.note('tuba', k, 3, lo, 80); p.ost('harp', k, f'{ch}:3', 50, (0, 1, 2, 3, 4, 5), 66, step=.25, dur=1)
    p.mel(['horns', 'tpt'], 39, 'E5!:1.25 A5!:1.25', 104); p.mel(['strings', 'vlns'], 39, 'C#5:1.25 E5:1.25', 92, tr=12); p.note('bass', 39, 2.5, 33, 92); p.note('tuba', 39, 2.5, 33, 88); p.roll('timp', 37.5, 4, 45, 40, 124); p.roll('kit', 38, 3.5, 38, 20, 120)
    # white. Three words
    b = 41.5; p.crash(b, 118); p.note('taiko', b, 3, 36, 112); p.pad('oohs', b, 'D:10', 69, 46, 3); p.pad('strings', b, 'D:10', 69, 40, 3); p.mel('bells', b + 1.5, 'D5:1.5 A5:1.5 F#5:5', 70); p.mel('celesta', b + 1.5, 'D6:1.5 A6:1.5 F#6:5', 60); p.mel('harp', b + 1.5, 'D4:1.5 A4:1.5 D5:5', 66); p.note('bass', b + 4.5, 5, 26, 52)
    return p, None, 52


W = 'D4:1 A4!:2 G4:.5 F4:.5  E4:1.5 F4:.5 G4:2  F4:1 C5!:2 Bb4:.5 A4:.5  G4:3 A4:1  Bb4:1 F5!:2 E5:.5 D5:.5  C5:1.5 D5:.5 A4:2  Bb4:1.5 A4:.5 G4:1 D5:1  C#5!:3 -:1'
W_CH = 'Dm C F C Bb F Gm A'
W2 = 'D5:1 A5!:2 G5:.5 F5:.5  E5:1.5 F5:.5 C5:2  D5:1 F5:1 Bb5!:2  A5:3 G5:1  F5:1.5 E5:.5 D5:1 F5:1  G5!:2 E5:1 C5:1  F5:1.5 E5:.5 D5:1 E5:1  D5!:4'
W2_CH = 'Dm C Bb F Bb C Gm Dm'


def level6():
    """Silver Wings: he flies. A theme of its own that keeps leaping upwards, a galloping orchestra under it, a fight in low brass, and open sky over the river."""
    p = Piece(152, 61, 42); b = 0; low = ((0, .9), (1.5, .9), (2.5, .9), (3.5, .45)); RUN = (0, 2, 3, 4, 3, 2, 3, 4)
    def groove(at, bars, lvl):
        p.drum('taiko', at, bars, 'X.xxX.x.|X.xxX.xx', 45, 74 + lvl * 7); p.drum('kit', at, bars, '..x...x.', 42, 40 + lvl * 5)
        if lvl > 1: p.drum('kit', at, bars, '....X...', 38, 58 + lvl * 7); p.drum('taiko', at, bars, '....x...|....x.xx', 52, 80)
        if lvl > 2: p.drum('kit', at, bars, 'X..X..x.', 35, 82)
    # off the roof and into the open
    p.crash(0, 118); p.note('taiko', 0, 3, 36, 122); p.mel(['tpt', 'horns'], 0, 'D4!:1 A4:1 D5!:6 C5:1 D5:1 E5!:6', 98); p.pad('tbn', 0, 'Bb:8 C:8', 48, 82); p.pad('choir', 0, 'Bb:8 C:8', 62, 74); p.ost('violin', 0, 'Bb Bb C C', 62, RUN, 72, step=.25, dur=.24); p.ost('cello', 0, 'Bb Bb C C', 38, GALLOP, 84); p.pad('strings', 0, 'Bb:8 C:8', 62, 70, 4); p.bass('bass', 0, 'Bb Bb C C', 26, 88, pat=low); p.bass('tuba', 0, 'Bb Bb C C', 26, 80); groove(0, 4, 2); p.roll('kit', 14, 2, 38, 24, 112); b = 16
    # the flying theme, horns
    p.crash(b, 104); p.mel('horns', b, W, 98); p.mel('strings', b, 'A4:4 G4:4 A4:4 C5:4 D5:4 C5:4 D5:4 E5:4', 60, tr=12); p.ost('cello', b, W_CH, 38, GALLOP, 82); p.ost('viola', b, W_CH, 50, UP8, 66); p.bass('bass', b, W_CH, 28, 86, pat=low); groove(b, 8, 1); b += 32
    p.crash(b, 100); p.mel(['strings', 'vlns'], b, W2, 88); p.mel('horns', b, 'F4:4 G4:4 F4:4 A4:4 D5:4 E5:4 D5:4 A4!:4', 80); p.pad('tbn', b, W2_CH, 48, 66); p.ost('violin', b, W2_CH, 62, RUN, 60); p.ost('viola', b, W2_CH, 50, GALLOP, 66); p.ost('cello', b, W2_CH, 38, GALLOP, 84); p.bass('bass', b, W2_CH, 28, 88, pat=low); p.bass('tuba', b, W2_CH, 28, 70); groove(b, 8, 2); p.roll('kit', b + 30, 2, 38, 30, 106); b += 32
    # drones: low brass and hammering strings, trumpets call over it
    ch = 'Dm Dm Eb Dm Fm Fm Gm A'; p.crash(b, 112)
    for i, t in enumerate((0, 0, 1, 0, 3, 3, -7, -5)): p.mel(['tbn_st', 'brass_st'], b + i * 4, riff_for(ch.split()[i]), 92, tr=t)
    p.ost('cello', b, ch, 38, GALLOP, 88); p.ost('viola', b, ch, 50, GALLOP, 74); p.pad('trem', b, 'Dm:8 Eb:4 Dm:4 Fm:8 Gm:4 A:4', 62, 60); p.bass('bass', b, ch, 28, 90, pat=low); p.mel('tpt', b + 4, 'A4!:.5 D5:.5 F5!:2 -:1 G5!:.5 Eb5:.5 Bb4:2 -:1 A4!:.5 D5:.5 A5!:3 Ab5!:2 F5:2 C5:1 F5:1 Ab5!:2 G5:2 Bb5:2 A5!:4', 88); groove(b, 8, 3); p.roll('timp', b + 28, 4, 45, 40, 118); b += 32
    # between the towers: strings race up and down, his own theme in the horns
    p.crash(b, 104); p.mel(['horns', 'tbn'], b, A, 94); p.ost('violin', b, A_CH, 62, RUN, 72, step=.25, dur=.24); p.ost('viola', b, A_CH, 50, GALLOP, 68); p.ost('cello', b, A_CH, 38, ROCK, 86); p.bass('bass', b, A_CH, 28, 88, pat=low); p.bass('tuba', b, A_CH, 28, 74); p.mel('flute', b + 16, 'D6:2 A5:2 F5:2 Bb5:2 G5:2 D6:2 C#6:4', 68); groove(b, 8, 2); b += 32
    # the river: wide open, the warm theme with choir and harp
    p.crash(b, 96); p.mel(['strings', 'vlns'], b, B2, 86, double=(12,)); p.mel('horns', b, 'F4:4 G4:4 A4:4 Bb4:4 A4:4 Bb4:4 G4:4 A4:4', 78); p.pad('choir', b, B2_CH, 57, 62); p.ost('harp', b, B2_CH, 50, (0, 1, 2, 3, 4, 5, 4, 2), 66, dur=1); p.ost('viola', b, B2_CH, 50, UP8, 62); p.ost('cello', b, B2_CH, 41, ROCK, 70); p.bass('bass', b, B2_CH, 29, 80); p.drum('taiko', b, 8, 'X..x..x.|X..x..xx', 45, 74); p.drum('kit', b, 8, '..x...x.', 42, 38); p.roll('timp', b + 28, 4, 45, 36, 110); b += 32
    # closing in: a step higher every two bars
    ch = 'Bb Bb C C Dm Dm E A'; p.crash(b, 106); p.mel(['horns', 'choir'], b, 'D4:3 F4:1 Bb4!:4 E4:3 G4:1 C5!:4 F4:3 A4:1 D5!:4 G#4:2 B4:2 C#5!:4', 88); p.ost('violin', b, ch, 62, WIDE, 70); p.ost('viola', b, ch, 50, GALLOP, 72); p.ost('cello', b, ch, 36, GALLOP, 88); p.bass('bass', b, ch, 28, 90, pat=low); p.bass('tuba', b, ch, 28, 78); groove(b, 8, 2); p.drum('kit', b + 16, 4, 'x.x.x.x.|xxxxxxxx', 38, 62); p.roll('timp', b + 24, 8, 45, 36, 122); p.roll('kit', b + 28, 4, 38, 24, 116); b += 32
    # the flying theme with everything, a tone higher
    e = 'Em D G D C G Am B'; e2 = 'Em D C G C D Am Em'; p.crash(b, 120); p.mel(['tpt', 'horns'], b, W, 104, tr=2); p.mel('choir', b, W, 76, tr=2); p.mel(['strings', 'vlns'], b, 'B4:4 A4:4 B4:4 D5:4 E5:4 D5:4 E5:4 F#5:4', 78, tr=12); p.pad('tbn', b, e, 48, 82); p.ost('violin', b, e, 62, WIDE, 66); p.ost('cello', b, e, 38, GALLOP, 90); p.bass('tuba', b, e, 28, 86); p.bass('bass', b, e, 28, 92, pat=low); groove(b, 8, 3); b += 32
    p.crash(b, 116); p.mel(['strings', 'vlns'], b, W2, 94, tr=2); p.mel(['tpt', 'horns'], b, 'G4:4 A4:4 G4:4 B4:4 E5!:4 F#5:4 E5:4 B4!:4', 94); p.mel('choir', b, W2, 72, tr=-10); p.pad('tbn', b, e2, 48, 80); p.ost('violin', b, e2, 62, RUN, 64); p.ost('cello', b, e2, 38, GALLOP, 90); p.bass('tuba', b, e2, 28, 84); p.bass('bass', b, e2, 28, 92, pat=low); groove(b, 8, 3); b += 32
    # round again
    c = 'C C A A'; p.crash(b, 100); p.mel('horns', b, 'E4:3 G4:1 C5!:4 E5:3 D5:1 C#5!:4', 88); p.ost('cello', b, c, 38, GALLOP, 84); p.ost('viola', b, c, 50, UP8, 68); p.pad('strings', b, 'C:8 A:8', 57, 62); p.bass('bass', b, c, 28, 86, pat=low); p.drum('taiko', b, 4, 'X.xxX.x.|X.xxX.xx|X.xxX.xx|XxxxXxxx', 45, 86); p.roll('kit', b + 13, 3, 38, 24, 112); b += 16
    return p, 16, b


def tower():
    """The arrival: wings hold the air, one great step on to the stones, and then the eyes go up."""
    p = Piece(96, 62, 60); p.pad('strings', 0, 'Bb:4.4', 57, 58, 4); p.pad('oohs', 0, 'Bb:4.4', 65, 50); p.ost('harp', 0, 'Bb', 50, (5, 4, 3, 2, 1, 2, 1, 0), 60, dur=1); p.roll('timp', 2.4, 2, 38, 20, 90)
    b = 4.4; p.crash(b, 118); p.note('taiko', b, 3, 36, 124); p.note('kit', b, 3, 35, 116); p.mel(['tbn', 'horns'], b, 'D3!:5', 96, double=(12,)); p.pad('trem', b, 'Dm:5.2', 57, 52); p.note('bass', b, 5, 26, 90); p.note('tuba', b, 5, 26, 86); p.mel('horns', b + 1.4, 'D4:.75 E4:.25 F4:.5 A4:.5 Bb4!:1.8', 76)
    b = 9.6; p.pad('strings', b, 'Gm:2 A:4', 57, 62, 4); p.pad('choir', b, 'Gm:2 A:4', 62, 56); p.mel(['horns', 'vlns'], b, 'D5:1 E5:1 F5:1 G5:1 A5!:2.4', 84); p.roll('timp', b + 1, 5, 45, 24, 124); p.roll('kit', b + 3, 3, 38, 16, 112); p.ost('harp', b + 2, 'A', 45, (0, 1, 2, 3, 4, 5, 6, 6), 70, step=.25, dur=1.2)
    return p, None, 16


TRACKS = dict(level6=level6, tower=tower, portal_told=portal_told, portal=portal, level3=level3, keeper=keeper, reunion=reunion, level5=level5, level4=level4, steam=steam, level1=level1, level2=level2, chase=chase, menu=menu, story_peace=story_peace, story_dark=story_dark, story_hope=story_hope, boss=boss, victory=victory, gameover=gameover)
LOUD = dict(level6=-16.5, tower=-17.5, portal_told=-23, portal=-17, level3=-18, keeper=-16, reunion=-17.5, level5=-17, level4=-18, steam=-16.5, level1=-17, level2=-17, chase=-16.5, boss=-16, menu=-18, story_peace=-19, story_dark=-18, story_hope=-16.5, victory=-16, gameover=-20)


def join_loop(raw, start, body, fade=.4, early=.12):
    """Fade the end of the loop into the sound just before its start, finishing a little early to allow for the
    decoder's delay. After that point the file holds exactly what follows the jump back, so nothing clicks."""
    x = array.array('f'); x.frombytes(raw); n = round(body * 44100) * 2; a = round((start + body - early - fade) * 44100) * 2; f = round(fade * 44100)
    for i in range(f):
        k = i / f; u, v = math.cos(k * math.pi / 2), math.sin(k * math.pi / 2)
        for c in (0, 1): x[a + 2 * i + c] = x[a + 2 * i + c] * u + x[a + 2 * i + c - n] * v
    e = a + 2 * f; x[e:] = x[e - n:len(x) - n]
    return x.tobytes()


def make(name, binary, tmp):
    p, loop_from, end = TRACKS[name](); spb = 60 / p.bpm; total = end; parts = {k: list(v) for k, v in p.parts.items()}
    if loop_from is not None:       # play the first bars of the loop again at the end, so the jump back lands on the same sound
        body = end - loop_from; keep = 5 / spb
        for k, v in parts.items(): v += [(b + body, d, q, vel) for b, d, q, vel in p.parts[k] if loop_from - .1 <= b < loop_from + keep]
        total = end + keep
    tracks = []
    for k, v in parts.items():
        src, gain, pan, send, early = INST[k]; t = dict(gain=gain, pan=pan, send=send, notes=[[max(0, b * spb - early), max(.05, d * spb + (early if d * spb > .4 else 0)), q, vel] for b, d, q, vel in v if d > 0])
        if isinstance(src, str): t['exs'] = src
        elif isinstance(src, tuple): t['drums'], t['dls'] = True, src[1]
        else: t['dls'] = src
        if len(t['notes']): tracks.append(t)
    sec = total * spb + (0 if loop_from is not None else 3.2); js, wav = f'{tmp}/{name}.json', f'{tmp}/{name}.wav'; json.dump(dict(seconds=sec, reverb=p.reverb, tracks=tracks), open(js, 'w'))
    subprocess.run([binary, js, wav], check=True); out = f'{ROOT}/audio/music/{name}.mp3'; os.makedirs(os.path.dirname(out), exist_ok=True)
    # gentle tone shaping, then a fixed gain to the target loudness (measured first) and a limiter
    eq = 'highpass=f=28,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3200:t=q:w=1.2:g=1.5,highshelf=f=8000:g=2'
    m = subprocess.run(['ffmpeg', '-hide_banner', '-i', wav, '-af', eq + ',ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr; lufs = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', m)[-1])
    fade = '' if loop_from is not None else f',afade=t=out:st={sec - 2.4:.2f}:d=2.4'
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', wav, '-af', f'{eq},volume={LOUD[name] - lufs:.2f}dB,alimiter=limit=0.89:level=false:attack=4:release=90{fade}', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    if loop_from is not None: raw = join_loop(raw, loop_from * spb + 3, (end - loop_from) * spb)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '160k', out], input=raw, check=True)
    meta = dict(file=f'music/{name}.mp3')
    if loop_from is not None: s = loop_from * spb + 3; n = round((end - loop_from) * spb * 44100) / 44100; meta.update(loopStart=round(s, 6), loopEnd=round(s + n, 6))
    print(f'{name:12s} {sec:6.1f}s  loop {meta.get("loopStart", "-")} to {meta.get("loopEnd", "-")}  raw {lufs:.1f} LUFS  {os.path.getsize(out) // 1024} KB  {sum(len(t["notes"]) for t in tracks)} notes', flush=True); return name, meta


if __name__ == '__main__':
    names = sys.argv[2:] or list(TRACKS)
    with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor(4) as ex: res = dict(ex.map(lambda n: make(n, sys.argv[1], tmp), names))
    f = f'{ROOT}/audio/audio.json'; d = json.load(open(f)) if os.path.exists(f) else dict(music={}, sfx={}); d['music'].update(res); json.dump(d, open(f, 'w'), indent=1)
