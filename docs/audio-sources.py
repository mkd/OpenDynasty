# SPDX-License-Identifier: AGPL-3.0-only
"""Recreate the optional stereo banks. See audio.md for credits and setup."""
import hashlib, io, random, subprocess, sys, urllib.parse, zipfile
from pathlib import Path
import numpy as np
from scipy import signal
import soundfile as sf

cache = Path(sys.argv[1])
cache.mkdir(parents=True, exist_ok=True)
output = Path(__file__).resolve().parents[1] / 'public/audio'
output.mkdir(exist_ok=True)
rate = 44100
rng = random.Random(7289)
base = 'https://opengameart.org/sites/default/files/'
vsco = 'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/440300901dfe9275fd84e0b7763af1f8443ae62e/'

# Local name, original name, SHA-256. No files are extracted from the ZIPs.
sources = {
    '0_C3.wav': ('Woodwinds/Flute/susvib/LDFlute_susvib_C3_v1_1.wav',
        '073631c8442b275d803e608e840c2ce6cad3b08320018e08510cf3cb57373154'),
    '0_E3.wav': ('Woodwinds/Flute/susvib/LDFlute_susvib_E3_v1_1.wav',
        '831386b21a704a5fccf204b18a536d638ea191f1b56662200192241215e21abd'),
    '0_A3.wav': ('Woodwinds/Flute/susvib/LDFlute_susvib_A3_v1_1.wav',
        '4ea04a7a2ba152752e1b475798619a62f2546f54972caa6ddcd88f29a2046c81'),
    '0_C4.wav': ('Woodwinds/Flute/susvib/LDFlute_susvib_C4_v1_1.wav',
        'e88a0ff35e6b8c29fd88bc778a4c817d955b2c3a2934def97a7d093b72e2ae97'),
    '0_E4.wav': ('Woodwinds/Flute/susvib/LDFlute_susvib_E4_v1_1.wav',
        '83d4eed0c54ebfe25fe9dfb0475fb90a88a43d11777bc2afac879b8b695e494c'),
    '0_A4.wav': ('Woodwinds/Flute/susvib/LDFlute_susvib_A4_v1_1.wav',
        'cf3c1c30943b8b8ef8b5b9ced89430c014987a037204098d002f86e424391ba9'),
    '1_A2.wav': ('Strings/Harp/KSHarp_A2_mf.wav',
        '1df9f4d138ca3931fcb458bcdf01304cadf2e5f4eef67bbc17b0e42c0e60fce6'),
    '1_C3.wav': ('Strings/Harp/KSHarp_C3_mf.wav',
        'e5d232771704e140959819de8cf2a3e0ba49d021ca77354c42664ce4fce6d9f3'),
    '1_E3.wav': ('Strings/Harp/KSHarp_E3_mf.wav',
        'aafa9d41ec0f77da8f2891055af8b3f9557e0ba1f1df93d53ae6e1fda07afae5'),
    '1_G3.wav': ('Strings/Harp/KSHarp_G3_mf.wav',
        '62600eb1b37bc2829ca65351f7ca7e506c9ae472abd5bea0765a8b8fa7df2772'),
    '1_B3.wav': ('Strings/Harp/KSHarp_B3_mf.wav',
        'f6f71be8c640822ef48a448b245585659acdfcc7ed5774e10f37be2fc02fcab4'),
    '1_D4.wav': ('Strings/Harp/KSHarp_D4_mf.wav',
        'ebfde8aab4411019e37e3426f4dd88d6a52a38c2d0261d7f10ec63d8ff584dc7'),
    '1_F4.wav': ('Strings/Harp/KSHarp_F4_mf.wav',
        'db27ebbb37334c10e06f2ae63f4d9ff555e4d11704fcc6f0bcf503863867e577'),
    '1_A4.wav': ('Strings/Harp/KSHarp_A4_mf.wav',
        '3665f3975cad4a33f46784aa4f896f4b4319ba2b7831e892d975bc38c9f09f23'),
    '2_C1.wav': ('Strings/Cello Section/susvib/susvib_C1_v1_1.wav',
        'abdcea431f384e135c469b0f3e4ac2a437f282f521dc5bcbe22abc221536e8de'),
    '2_E1.wav': ('Strings/Cello Section/susvib/susvib_E1_v1_1.wav',
        'de31a61b02d4e1d5a79b8bc432b0f35fe2e434290ad34402cc0f2dd7dc278cde'),
    '2_G1.wav': ('Strings/Cello Section/susvib/susvib_G1_v1_1.wav',
        '9e5d24e8e28d6c7f650f9bb2b33d43c13e341a8bd33124c64e23881378b181ba'),
    '2_B1.wav': ('Strings/Cello Section/susvib/susvib_B1_v1_1.wav',
        '4f95c087c4b8d87ee591e9d39c3c9caf085c6f1b9125eac3ca9e4e637da628ee'),
    '2_D2.wav': ('Strings/Cello Section/susvib/susvib_D2_v1_1.wav',
        'e8640dec9febc6e39fcf06b19d2c95a85d5ff8c38f13c9879e69f551eaf38ab8'),
    '3_G2.wav': ('Strings/Viola Section/susvib/ViolaEns_susvib_G2_v1_1.wav',
        '557c2e033951015c30765bf18266bce0dd0412e3ca646dd1a225c32422c60662'),
    '3_B2.wav': ('Strings/Viola Section/susvib/ViolaEns_susvib_B2_v1_1.wav',
        'ad96d747c5125adec8f069c49091ee3ba937efd4a5b909d3c4938f17e3c8513d'),
    '3_D3.wav': ('Strings/Viola Section/susvib/ViolaEns_susvib_D3_v1_1.wav',
        '61ab4cfc0ea90c683433a7c50b3bb4fa86a81c9d4854589562707d54ed028349'),
    '3_F3.wav': ('Strings/Viola Section/susvib/ViolaEns_susvib_F3_v1_1.wav',
        '7a37f00ecb58fcaa5c32427a5ffb30950787b40c247409a8e18cfe0880955fd8'),
    '4_A3.wav': ('Strings/Violin Section/susVib/VlnEns_susVib_A3_v1.wav',
        '72817a53dfd2eb61eca94658c14e1cab6017629ca2f27bab8e394c6675bfaad7'),
    '4_C4.wav': ('Strings/Violin Section/susVib/VlnEns_susVib_C4_v1.wav',
        'c07edd5b2119fa1da2207aba996961b50dd616f69bbcf2300ab271bc6c16239f'),
    '4_E4.wav': ('Strings/Violin Section/susVib/VlnEns_susVib_E4_v1.wav',
        '787fb4bcfb47d5c88ee1573c8db15f32d345386301be4a8eea6a825847413ae2'),
    '4_G4.wav': ('Strings/Violin Section/susVib/VlnEns_susVib_G4_v1.wav',
        'ed2a89cf254432d2af073699fa43ebfa16cfbc5552c7fc964a184fc434eaaa39'),
    '5_D2.wav': ('Brass/F Horn/sus/MOHorn_sus_D2_v1_1.wav',
        'c8a320cff7c6d19f7089c374e3041b1cbbc73718ba9de37149a82a1117866015'),
    '5_A2.wav': ('Brass/F Horn/sus/MOHorn_sus_A2_v1_1.wav',
        '897ffa7cfdf4e0413e4c80e7fa935f28e0a0971691e112f1516c6102da61809f'),
    '5_C3.wav': ('Brass/F Horn/sus/MOHorn_sus_C3_v1_1.wav',
        'd96bc1821e46352e620fc0e3eaa9bbc415824e0f84f19aac6373c54c6aaa34da'),
    '5_D4.wav': ('Brass/F Horn/sus/MOHorn_sus_D4_v1_1.wav',
        '2866520e737f3826ee9f53693f148109a9cc2d2e54235db0b92f78b2c100b8f7'),
    '5_F4.wav': ('Brass/F Horn/sus/MOHorn_sus_F4_v1_1.wav',
        '580b2e57aa42f5fd6e4ecb65dcb79f01dfe510e98ddc2bea0a77fca1cba8d424'),
    'key_G1.wav': ('Keys/Upright Nr1/UR1_G1_pp_RR1.wav',
        '64182f26bf0896f0945b89d104562f9f8241cbcae448ce80f03e787cbae9c960'),
    'key_C2.wav': ('Keys/Upright Nr1/UR1_C2_pp_RR1.wav',
        '965d05d098e65226bfebbfff2951aa649d527c4a90545e6437e8ced9d703de08'),
    'key_G2.wav': ('Keys/Upright Nr1/UR1_G2_pp_RR1.wav',
        '3ac70e5610a9fd33e0b5512fdd29a29e2d4abeecea7edda53644cab5a16a6aa8'),
    'key_C3.wav': ('Keys/Upright Nr1/UR1_C3_pp_RR1.wav',
        '2fbe80d44b96c24980762eb805594cff6b84a5b4ed06ddfed70a8f8c692b856f'),
    'key_G3.wav': ('Keys/Upright Nr1/UR1_G3_pp_RR1.wav',
        '328f35968d8c52f854baae364529e41d4b1eeffc3c42de6fefe506617ddb4e88'),
    'key_C4.wav': ('Keys/Upright Nr1/UR1_C4_pp_RR1.wav',
        '0354bf405b644eb16b0d1223e304de93b4abef4e2191c552665563784d40f1ea'),
    'key_G4.wav': ('Keys/Upright Nr1/UR1_G4_pp_RR1.wav',
        '23c25a7d2757a0aaca9292b6e9a9197223fd34a946dc4fa19883fda1f7bed9a2'),
    'key_C5.wav': ('Keys/Upright Nr1/UR1_C5_pp_RR1.wav',
        'e0d5353f67afe55e4d6d49253651f2a8aa0c456603f538175e103769e1e1e73c'),
    'key_G5.wav': ('Keys/Upright Nr1/UR1_G5_pp_RR1.wav',
        '6006fc831f64d3f459825d58d5a51474ba77d59a009bd8282788abb410f7c174'),
    'key_C6.wav': ('Keys/Upright Nr1/UR1_C6_pp_RR1.wav',
        'd5c574169167c0a3186bda3a3c721073c4b5435d58357285182e09e18f957ea8'),
    'timp_1.wav': ('Percussion/Timpani/Timpani1_Hit_v3_rr1_Sum.wav',
        '8b39a785901d08dee14dd89914bdf2201e16ee418965e4d903fdb8e280a14d24'),
    'timp_2.wav': ('Percussion/Timpani/Timpani2_Hit_v3_rr1_Sum.wav',
        '69e5d604effd3f29c86117d22ad2335f73e43f5d47868dc57d8fa593975ee241'),
    'cel_G1.wav': ('Strings/Cello Section/spic/spic_G1_v1_RR1.wav',
        '62ad206529cfa2ea5630042f2d23f6442afd1f008435a2c5e79f1b8bc924d3ec'),
    'cel_B1.wav': ('Strings/Cello Section/spic/spic_B1_v1_RR1.wav',
        'f0c46e179f8b76c07097ff6ae1fe7582b05865cdbb6ff3bba9bec51c68fcb99f'),
    'cel_D2.wav': ('Strings/Cello Section/spic/spic_D2_v1_RR1.wav',
        '6fe41bb3cf9212480ce2e856b5da3971267f75d64b629e90224cc9c6deeb1cb2'),
    'via_G2.wav': ('Strings/Viola Section/spic/Violas_spic_G2_v1_rr1.wav',
        'd70fe8d86a36ae346e12ddaeac16027c4341f918175f9f553098a31501e67c5d'),
    'via_B2.wav': ('Strings/Viola Section/spic/Violas_spic_B2_v1_rr1.wav',
        '385801a97a43b54fb1421721714057542cb05db89eda126a8f296984b4fc7803'),
    'via_D3.wav': ('Strings/Viola Section/spic/Violas_spic_D3_v1_rr1.wav',
        'f4ac6ccac34a62b862bc57d24939771c05800a2aaa06b8222eb822c88bfd9cc2'),
    'via_F3.wav': ('Strings/Viola Section/spic/Violas_spic_F3_v1_rr1.wav',
        'd7af73aacb19298f6dc2ea29c9c925d1384056dc63d065c51ec2cab23fc0396b'),
    'vln_A3.wav': ('Strings/Violin Section/Spic/VlnEns_Spic_A3_v1_rr1.wav',
        '63ac2de6113b1f12822ea84a30a49c4a326e89027139b8a5e0369542ce6f74ad'),
    'vln_C4.wav': ('Strings/Violin Section/Spic/VlnEns_Spic_C4_v1_rr1.wav',
        'b734950875dff1dd7cda7c4721901516560b99f5655c3ffd40b6dc43c16e9c2f'),
    'vln_E4.wav': ('Strings/Violin Section/Spic/VlnEns_Spic_E4_v1_rr1.wav',
        '67314bb58fcf351654874664f253257c66d5d4e0ef5a3f36d7249c472faf85d3'),
    'horn_G1.wav': ('Brass/F Horn/sus/MOHorn_sus_G1_v1_1.wav',
        'f26c86c4ed934343c37291c33324c4797db1de62f5030dee1670d2d6e64dcb65'),
    'horn_F2.wav': ('Brass/F Horn/sus/MOHorn_sus_F2_v1_1.wav',
        'd3dcfb6c90cb76954887eb56a85041d5e758bad21234ec0ed11e476d6f05352b'),
    'mute_G3.wav': ('Brass/F Horn/mute/MOHorn_mute_G#3_v1_1.wav',
        'e8e953f46ca6167240bef09bcd0b4ff6d57dd73b402ab2d4c30f4a62d3fb0245'),
    'lyre_C5.wav': ('Strings/Harp/KSHarp_C5_mf.wav',
        '7c8b862f6fd3f1442ed87537af976d84bda8c05a5b4900e8907d570b5202a517'),
    'high_D5.wav': ('Strings/Violin Section/susVib/VlnEns_susVib_D5_v1.wav',
        'f8d870457826c94270b9c3ead8e8ec02cb7e6c4a3481cded055641b7fab7df62'),
    'Forest_Ambience.mp3': ('Forest_Ambience.mp3',
        '9850aa1d0d5d66bd9c5daf8bb77c6d852e01f2f4de22f283bd5621e8bed13b75'),
    'wave_01_cc0-18363__jasinski__alkaibeach.flac': ('wave_01_cc0-18363__jasinski__alkaibeach.flac',
        'fcfca178eca2eac536e8c2a4ed5cf8096e44c921acd587047b3d9f1d7845435c'),
    'wave_02_cc0-18363__jasinski__alkaibeach.flac': ('wave_02_cc0-18363__jasinski__alkaibeach.flac',
        '53b5c28c0edc36f049e77e65f2cf8a86135103328c44c1507c416e6469d18096'),
    'wave_03_cc0-18363__jasinski__alkaibeach.flac': ('wave_03_cc0-18363__jasinski__alkaibeach.flac',
        'fc795f95f352b354867d69a587daecb8815334e28e3b56a7798c5f3005349054'),
    'wave_04_cc0-18363__jasinski__alkaibeach.flac': ('wave_04_cc0-18363__jasinski__alkaibeach.flac',
        '3c490e736365fdd617ce8405470d8878fc6146d9a8dba448d622addb01cfff3b'),
    'footsteps_0.zip': ('footsteps_0.zip',
        '542564e7f6b3a0b89a0d08542438e030e77a46303855fe5bf1644a48185861e9'),
    'archive_2.zip': ('archive_2.zip',
        '8cafb1ffb6cf17428c32735f2303bd94faa5fe8876eef1d921d2a7d04a84be77'),
    '100-CC0-wood-metal-SFX.zip': ('100-CC0-wood-metal-SFX.zip',
        'be6eba63b03409ac0c77787a956b1503a7c186403d04aef9725c52644a4b7878'),
    '80-CC0-RPG-SFX_0.zip': ('80-CC0-RPG-SFX_0.zip',
        '1c2f06ff4e8563b5b8b745b23cf213c1474142a69bb82bd8f5e10d9b3f7a7bbd'),
}

def asset(name):
    source, expected = sources[name]
    target = cache / name
    if not target.exists():
        url = (vsco if name.endswith('.wav') else base) + urllib.parse.quote(source)
        subprocess.run(['curl', '-fsSL', '--retry', '2', '--remove-on-error', url, '-o', str(target)], check=True)
    if hashlib.sha256(target.read_bytes()).hexdigest() != expected:
        raise ValueError(f'Unexpected recording: {source}')
    return target

def read(path):
    data, hz = sf.read(path, dtype='float32', always_2d=True)
    if data.shape[1] == 1:
        data = np.repeat(data, 2, axis=1)
    if hz != rate:
        data = signal.resample_poly(data, rate, hz, axis=0)
    return data

def shape(data, rms=.12, fade=.006, tail=.04, cut=38):
    a = signal.sosfilt(signal.butter(2, cut, 'high', fs=rate, output='sos'), data, axis=0)
    n = min(len(a), round(rate * fade))
    m = min(len(a), round(rate * tail))
    a[:n] *= np.linspace(0, 1, n)[:, None]
    a[-m:] *= np.linspace(1, 0, m)[:, None]
    return a * min(.845/abs(a).max(), rms/np.sqrt((a*a).mean()))

def write(name, data, bitrate):
    subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '2',
                    '-i', '-', '-codec:a', 'libmp3lame', '-b:a', str(bitrate)+'k', '-y',
                    str(output/(name+'.mp3'))], input=data.astype('<f4').tobytes(), check=True)

# The five-second order and written pitch table match src/earth/samples.ts.
def orchestra():
    notes = []
    for key in sources:
        if not key[0].isdigit() or not key.endswith('.wav'):
            continue
        a = read(asset(key))
        threshold = .06 * abs(a[:rate*2]).max()
        offset = np.argmax(abs(a).max(axis=1) > threshold)
        harp = key.startswith('1_')
        offset = max(0, offset-int(rate*(.009 if harp else .04)))
        a = a[offset:offset+round(4.88*rate)]
        note = shape(a, .076 if harp else .128, .002 if harp else .014, .22, 32)
        notes.append(np.pad(note, ((0, 5*rate-len(a)), (0, 0))))
    write('tides', np.concatenate(notes), 144)

# Ten four-second piano notes, two two-second timpani strokes, ten
# one-second short bows and five four-second upper and lower responses.
def keys():
    layout = {
        'key': (4, .078, .002, .32),
        'timp': (2, .145, .002, .24),
        'cel': (1, .092, .003, .095),
        'via': (1, .092, .003, .095),
        'vln': (1, .092, .003, .095),
        'horn': (4, .125, .012, .29),
        'mute': (4, .107, .012, .28),
        'lyre': (4, .076, .002, .22),
        'high': (4, .127, .014, .26),
    }
    notes = []
    for key in sources:
        name = key.split('_')[0]
        if name not in layout:
            continue
        length, rms, fade, release = layout[name]
        data = read(asset(key))
        threshold = .05 * abs(data[:2*rate]).max()
        attack = np.argmax(abs(data).max(axis=1) > threshold)
        start = max(0, attack-round(rate*fade*4))
        note = shape(data[start:start+round(rate*(length-.06))], rms, fade, release, 30)
        notes.append(np.pad(note, ((0, rate*length-len(note)), (0, 0))))
    write('keys', np.concatenate(notes), 160)

def layer(dest, src, when, speed=1, pan=0, amp=1):
    start = int(rate*when)
    if speed != 1:
        src = signal.resample_poly(src, 100, round(100*speed), axis=0)
    target = dest[start:start+len(src)]
    target += src[:len(target)] * amp * np.sqrt([1-pan,1+pan])

def landscapes():
    forest = read(asset('Forest_Ambience.mp3'))
    waves = [shape(read(asset(name)), .12, .09, .24, 65) for name in sources if name.endswith('.flac')]
    a = np.zeros((64*rate, 2))
    layer(a, forest, 0)
    layer(a, forest[:, ::-1], 40, .936, amp=.93)
    write('forest', shape(a, .105, 1.5, 2, 78), 128)
    b = np.zeros_like(a)
    for distance in [0,1,2]:
        when = 0
        for n in range(40):
            layer(b, waves[(n+distance)%4], when, rng.uniform(.72,1.05), rng.uniform(-.6,.6), .8/(1+distance))
            when += rng.uniform(2.1,3.8)
            if when >= 64:
                break
    write('shore', shape(b, .142, 1.8, 2, 55), 128)

def actions():
    def get(pack, name):
        with zipfile.ZipFile(asset(pack)) as z:
            a = read(io.BytesIO(z.read(name)))
        onset = np.argmax(abs(a).max(axis=1) > abs(a).max()*.08)
        return shape(a[max(0,onset-400):], .136, .002, .025)
    foot = [get('footsteps_0.zip', f'footsteps/gravel/{i}.ogg') for i in range(10)]
    gallop = [get('archive_2.zip', i+'.mp3') for i in ['ground','grass','muffled']]
    def effect(family, i):
        pack = '80-CC0-RPG-SFX_0.zip' if family.startswith('item_') else '100-CC0-wood-metal-SFX.zip'
        return get(pack, f'{family}_0{i+1}.ogg')
    clips = []
    for group in ['steps','stone','march','ranks','hooves','clash','impact','found','trade']:
        for take in range(4):
            a = np.zeros((rate,2))
            if group in ['steps','stone','march','ranks']:
                for rank in range(3 if group in ['march','ranks'] else 1):
                    for step in range(3):
                        src = foot[(take*2+step+rank*3)%10]
                        hard = group in ['stone','ranks']
                        if not hard:
                            src = signal.sosfilt(signal.butter(2, 1950, fs=rate, output='sos'), src, axis=0)
                        when = .03 + .221*step + .045*rank + rng.random()*.022
                        pan = rng.uniform(-.37,.37)
                        layer(a, src, when, .88+rank*.055+rng.random()*.08, pan, 1/(rank+1))
                        if hard:
                            layer(a, effect('item_stone',(take+step)%4)[:rate//6], when, .93, pan, .4)
            elif group == 'hooves':
                for i in range(2):
                    layer(a, gallop[(take+i)%3], .02+i*.38, .92+take*.046, (-1)**i*.21)
            elif group == 'clash':
                layer(a, effect('metal_hit',take), .081, .91+.04*take)
                layer(a, effect('hammer',take), .12, 1.06, -.31, .56)
            elif group == 'impact':
                layer(a, effect('wood_hit',take), .02, .72)
                layer(a, effect('wood_slam',take), .055, .8, .2, .79)
            elif group == 'found':
                for i in range(3):
                    layer(a, effect('wood_hit',take+i), .023+i*.235, .81+i*.18, (i-1)*.25)
            else:
                layer(a, effect('item_coins',take), .02, .98)
            clips.append(shape(a, .109, .004, .14, 58))
    write('foley', np.concatenate(clips), 144)

orchestra()
keys()
landscapes()
actions()
