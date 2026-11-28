// Lullock, the bedtime puzzle: entrypoint.
//
// Running this file stages the entry for the scorer. It copies the playable
// game and its screenshots into the output folder, then asks the kit library
// to build the dossier from what it just staged. The dossier is the part the
// scorer re-derives, so this file must not invent any of it: it only moves
// files and hands the staged folder to buildDossier.
//
// When the staged material cannot become a dossier, this file says so on
// stderr, naming every offending path and the cap it breaks, and exits 1
// instead of writing a dossier that would fail the gate anyway.
//
// Node 22, standard library only. Run it as `node main.ts`; the output
// folder comes from MAKEFUN_OUTPUT_DIR, or /output when that is unset.

import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// The caps the bounty hands the dossier builder, from its gate.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const SHOT_LIMIT = CAPS.screenshots?.max ?? DOSSIER_MAX_IMAGES;
const SHOT_BYTES = CAPS.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES;

// A PNG starts with these eight bytes; a JPEG with these three.
const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_HEAD = [0xff, 0xd8, 0xff];

// A screenshot name: 1 to 128 characters of letters, digits, dot, underscore
// or dash, opening with a letter, a digit or an underscore.
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

// One thing about the entry that keeps it from becoming a dossier.
interface Problem {
  // Where it is, as the entry sees it: `game/...`, `screenshots/...`.
  where: string;
  // The cap it breaks, when a cap is what breaks it.
  cap: string | null;
  // What is wrong with it, in plain words.
  why: string;
}

const problem = (where: string, why: string, cap: string | null = null): Problem => ({
  where,
  cap,
  why,
});

// The folder this file lives in, which is also the entry's root.
const entryRoot = (): string => dirname(fileURLToPath(import.meta.url));

// Where the staged entry goes.
const outputDir = (): string => resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// Whether `bytes` opens with the given magic prefix.
const startsWithMagic = (bytes: Uint8Array, magic: readonly number[]): boolean =>
  bytes.length >= magic.length && magic.every((b, i) => bytes[i] === b);

// Walk game/ once, collecting everything that would keep the dossier from
// being built: a missing or non-directory game/, entries that are links or
// special files, paths longer than the cap, too many entries, too many bytes
// in total, and a missing, directory-shaped or oversized index.html.
function checkGame(root: string, found: Problem[]): void {
  const gameDir = join(root, 'game');
  let rootStat;
  try {
    rootStat = lstatSync(gameDir);
  } catch {
    found.push(problem('game/', 'no such directory: an entry needs a game/ folder of static files'));
    return;
  }
  if (!rootStat.isDirectory()) {
    found.push(problem('game/', 'not a directory: an entry needs a game/ folder of static files'));
    return;
  }

  const limitFiles = CAPS.game_max_files ?? Infinity;
  const limitBytes = CAPS.game_max_bytes ?? Infinity;
  const limitPath = CAPS.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  let entries = 0;
  let totalBytes = 0;
  let sawIndex = false;
  let indexIsDir = false;
  let indexBytes = 0;
  let tooManyReported = false;
  let tooBigReported = false;

  // A stack of relative directory paths still to list; '' is game/ itself.
  const pending: string[] = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    let listing;
    try {
      listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch (err) {
      found.push(problem(`game/${rel === '' ? '' : `${rel}/`}`, `cannot be read (${(err as Error).message})`));
      continue;
    }
    for (const item of listing) {
      const path = rel === '' ? item.name : `${rel}/${item.name}`;
      const shown = `game/${path}`;
      if (Buffer.byteLength(path, 'utf8') > limitPath) {
        found.push(
          problem(
            shown,
            `its path is ${Buffer.byteLength(path, 'utf8')} bytes, over the ${limitPath} allowed`,
            'game_path_max_bytes',
          ),
        );
      }
      let stat;
      try {
        stat = lstatSync(join(gameDir, path));
      } catch {
        found.push(problem(shown, 'cannot be read'));
        continue;
      }
      entries += 1;
      if (entries > limitFiles && !tooManyReported) {
        tooManyReported = true;
        found.push(
          problem(
            'game/',
            `holds more than the ${limitFiles} files and directories allowed`,
            'game_max_files',
          ),
        );
      }
      if (stat.isDirectory()) {
        if (path === 'index.html') indexIsDir = true;
        pending.push(path);
      } else if (stat.isFile()) {
        totalBytes += stat.size;
        if (totalBytes > limitBytes && !tooBigReported) {
          tooBigReported = true;
          found.push(
            problem(
              'game/',
              `its files come to more than the ${limitBytes} bytes allowed`,
              'game_max_bytes',
            ),
          );
        }
        if (path === 'index.html') {
          sawIndex = true;
          indexBytes = stat.size;
        }
      } else {
        found.push(problem(shown, 'a symbolic link or special file: game/ holds plain files and directories only'));
      }
    }
  }

  if (!sawIndex) {
    found.push(
      problem(
        'game/index.html',
        indexIsDir
          ? 'a directory, not the page: a game needs its index.html at the root of game/'
          : 'no such file: a game needs its index.html at the root of game/',
      ),
    );
  } else if (indexBytes > INDEX_HTML_MAX_BYTES) {
    found.push(
      problem(
        'game/index.html',
        `${indexBytes} bytes, over the ${INDEX_HTML_MAX_BYTES} a page may be`,
      ),
    );
  }
}

// Look over screenshots/ and collect what would keep the dossier from being
// built: a missing or non-directory screenshots/, no image at all, more than
// the allowed number, a bad name, an oversized file, or a file that is
// neither a PNG nor a JPEG. Dotfiles are skipped, as the dossier builder
// skips them too.
function checkShots(root: string, found: Problem[]): void {
  const shotsDir = join(root, 'screenshots');
  let shotsStat;
  try {
    shotsStat = lstatSync(shotsDir);
  } catch {
    found.push(problem('screenshots/', 'no such directory: an entry hands in 3 or 4 renders of its game'));
    return;
  }
  if (!shotsStat.isDirectory()) {
    found.push(problem('screenshots/', 'not a directory: an entry hands in 3 or 4 renders of its game'));
    return;
  }
  let listing;
  try {
    listing = readdirSync(shotsDir, { withFileTypes: true });
  } catch (err) {
    found.push(problem('screenshots/', `cannot be read (${(err as Error).message})`));
    return;
  }
  const names = listing
    .filter((item) => item.isFile() && !item.name.startsWith('.'))
    .map((item) => item.name)
    .sort();
  if (names.length === 0) {
    found.push(problem('screenshots/', 'holds no image: the first image by name is the cover'));
    return;
  }
  if (names.length > SHOT_LIMIT) {
    found.push(
      problem(
        'screenshots/',
        `holds ${names.length} files, over the ${SHOT_LIMIT} allowed`,
        'screenshots.max',
      ),
    );
  }
  for (const name of names) {
    const shown = `screenshots/${name}`;
    if (!SHOT_NAME.test(name)) {
      found.push(
        problem(
          shown,
          'a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -',
        ),
      );
      continue;
    }
    const filePath = join(shotsDir, name);
    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(readFileSync(filePath));
    } catch (err) {
      found.push(problem(shown, `cannot be read (${(err as Error).message})`));
      continue;
    }
    if (bytes.length > SHOT_BYTES) {
      found.push(
        problem(shown, `${bytes.length} bytes, over the ${SHOT_BYTES} allowed`, 'screenshots.max_bytes'),
      );
      continue;
    }
    if (!startsWithMagic(bytes, PNG_HEAD) && !startsWithMagic(bytes, JPEG_HEAD)) {
      found.push(problem(shown, 'neither a PNG nor a JPEG: check the first bytes of the file'));
    }
  }
}

// Every refusal this entry carries, game/ first, then screenshots/.
function gatherProblems(root: string): Problem[] {
  const found: Problem[] = [];
  checkGame(root, found);
  checkShots(root, found);
  return found;
}

// The refusal report: one line per problem, each with its path and its cap,
// so the builder can see everything that needs fixing in one pass.
function showProblems(found: readonly Problem[], extra?: Problem): void {
  const all = extra === undefined ? found : [...found, extra];
  process.stderr.write(`Refused: the entry cannot become a dossier (${all.length} problem${all.length === 1 ? '' : 's'}):\n`);
  for (const p of all) {
    const cap = p.cap === null ? 'no cap' : `cap: ${p.cap}`;
    process.stderr.write(`  - ${p.where}: ${p.why} (${cap})\n`);
  }
}

function main(): void {
  const root = entryRoot();
  const out = outputDir();

  // Refuse up front, with the whole list, rather than failing halfway
  // through staging.
  const problems = gatherProblems(root);
  if (problems.length > 0) {
    showProblems(problems);
    process.exitCode = 1;
    return;
  }

  mkdirSync(out, { recursive: true });
  cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(root, 'screenshots'))) {
    cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(out, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      // The builder refused on something the upfront checks do not cover
      // (a text cap too small for the Game block, a dossier past its own
      // size cap): report that refusal the same way and stop.
      showProblems([], problem('dossier.json', err.message, err.limit));
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(out, 'dossier.json'), dossier);
}

main();
