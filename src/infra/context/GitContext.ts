import * as child_process from 'child_process';

export interface GitSnapshot {
  branch?: string;
  stagedDiff?: string;
}

function exec(cmd: string, cwd: string): Promise<string> {
  return new Promise(resolve => {
    child_process.exec(cmd, { cwd, windowsHide: true, timeout: 3000 }, (err, stdout) => {
      if (err) return resolve('');
      resolve(String(stdout || ''));
    });
  });
}

export async function captureGit(cwd: string): Promise<GitSnapshot> {
  const branch = (await exec('git rev-parse --abbrev-ref HEAD 2>nul', cwd)).trim();
  const stagedDiff = await exec('git --no-pager diff --cached 2>nul', cwd);
  return { branch, stagedDiff };
}

