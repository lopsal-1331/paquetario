// Publishes the slide styles made by the weekly review, and nothing else (only with DIAPO_PUBLISH=1).
// It stays out of the way: with other changes in those files, another branch, or a branch that is behind, it does not touch git.
import { spawnSync } from 'node:child_process';

export const FILES = ['motor.js', 'slides.css', 'README.md', 'es.js'];
const PRIVATE = /\/home\/|pinterest\.[a-z.]+\/(?!USER|pin\/)[\w-]+\/|pin\.it\/|[\w.+-]+@(?!example)[\w-]+\.\w+/i;

const run = (cwd) => (...args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 60e3, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  if (r.status !== 0) throw new Error(`git ${args[0]}: ${(r.stderr || r.error?.message || '').trim().split('\n').pop()}`);
  return r.stdout.trim();
};

// Before the review: null when it can be published afterwards, or the reason why not
export function blocked(app, files = FILES) {
  try {
    const git = run(app);
    if (git('branch', '--show-current') !== 'main') return 'the repository is not on main';
    if (git('status', '--porcelain', '--', ...files)) return 'the files already had changes';
    git('fetch', '-q', 'origin', 'main');
    if (git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) return 'main and origin/main are not the same';
    return null;
  } catch (e) { return e.message; }
}

export function publish(app, day, files = FILES, title = 'Diapositario: add slide styles from Pinterest') {
  const git = run(app);
  if (git('branch', '--show-current') !== 'main') throw new Error('the repository is not on main');
  const added = git('diff', '-U0', '--', ...files).split('\n').filter((l) => /^\+(?!\+\+)/.test(l));
  if (!added.length) return false;
  if (added.some((l) => PRIVATE.test(l))) throw new Error('the new lines mention something private; look at them before publishing');
  // the paths after -- keep anything else that was staged out of this commit
  git('commit', '-q', '-m', `${title} (${day})`, '--', ...files);
  git('push', '-q', 'origin', 'main');
  return true;
}
