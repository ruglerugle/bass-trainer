// ベースの録音の音を作る：Karoryfer Samples「Swagbass」（CC0）の wav から、
// アプリで鳴らす短い mp3 と manifest.json を作る。
//   node scripts/build-bass-samples.mjs <Swagbass の notes を落としたフォルダ>
// 元の音源はリポジトリに入れない。必要なファイルだけを次の場所から取る：
//   https://github.com/sfzinstruments/karoryfer.swagbass （下の SOURCE_REVISION の版）
// ファイル名の音名は、MIDI 番号より1オクターブ上の呼び方（a2 = MIDI 33 = A1）。SFZ の pitch_keycenter と実測の高さで確認済み。
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_REVISION = '9d10fcae71af1975988ddecd5af1c95d372c7355';
const SRC = process.argv[2];
if (!SRC) { console.error('使い方: node scripts/build-bass-samples.mjs <notes のフォルダ>'); process.exit(1); }
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'sounds', 'bass');
mkdirSync(OUT, { recursive: true });

// 短3度ごとに録音されている音（ファイルの音名 → MIDI 番号）。4弦ベースの E1(28)〜G 弦の上のほう(69) を覆う分だけ
const NOTES = { eb2: 27, gb2: 30, a2: 33, c3: 36, eb3: 39, gb3: 42, a3: 45, c4: 48, eb4: 51, gb4: 54, a4: 57, c5: 60, eb5: 63, gb5: 66, a5: 69 };
// 強さ：元の3段 p・f・fff を「弱・中・強」に使う
const LAYERS = [{ key: 's', src: 'p' }, { key: 'm', src: 'f' }, { key: 'h', src: 'fff' }];
const LEN = 3.2; // 秒
const FADE = 0.6;

const sha = (b) => createHash('sha256').update(b).digest('hex');
const files = [];
for (const [name, midi] of Object.entries(NOTES)) {
  for (const l of LAYERS) {
    const sourceFile = `${name}_${l.src}_rr1.wav`;
    const src = join(SRC, sourceFile);
    const file = `${midi}-${l.key}.mp3`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src,
      '-af', `atrim=0:${LEN},afade=t=out:st=${LEN - FADE}:d=${FADE}`,
      '-ac', '1', '-ar', '44100', '-b:a', '96k', join(OUT, file)]);
    const out = readFileSync(join(OUT, file));
    files.push({ midi, layer: l.key, sourceFile, sourceSha256: sha(readFileSync(src)), file, bytes: out.length, sha256: sha(out) });
  }
}
writeFileSync(join(OUT, 'manifest.json'), `${JSON.stringify({ source: 'Karoryfer Samples Swagbass (direct, neck pickup)', sourceRevision: SOURCE_REVISION, license: 'CC0-1.0', sampleRate: 44100, files }, null, 2)}\n`);
console.log(`${files.length} files, ${(files.reduce((s, f) => s + f.bytes, 0) / 1e6).toFixed(2)} MB → ${OUT}`);
