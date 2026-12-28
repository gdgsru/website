import ctypes
import ctypes.wintypes
import subprocess
import sys
import os
import shutil

_git_cmd_dir = r'C:\Users\Narayan Bora\AppData\Local\GitHubDesktop\app-3.6.10\resources\app\git\cmd'
if not shutil.which('git') and os.path.isdir(_git_cmd_dir):
    os.environ['PATH'] = _git_cmd_dir + os.pathsep + os.environ.get('PATH', '')

class CREDENTIAL(ctypes.Structure):
    _fields_ = [
        ('Flags', ctypes.wintypes.DWORD),
        ('Type', ctypes.wintypes.DWORD),
        ('TargetName', ctypes.c_wchar_p),
        ('Comment', ctypes.c_wchar_p),
        ('LastWritten', ctypes.wintypes.FILETIME),
        ('CredentialBlobSize', ctypes.wintypes.DWORD),
        ('CredentialBlob', ctypes.POINTER(ctypes.c_char)),
        ('Persist', ctypes.wintypes.DWORD),
        ('AttributeCount', ctypes.wintypes.DWORD),
        ('Attributes', ctypes.c_void_p),
        ('TargetAlias', ctypes.c_wchar_p),
        ('UserName', ctypes.c_wchar_p)
    ]

PCREDENTIAL = ctypes.POINTER(CREDENTIAL)
CredRead = ctypes.windll.Advapi32.CredReadW
CredRead.argtypes = [ctypes.c_wchar_p, ctypes.wintypes.DWORD, ctypes.wintypes.DWORD, ctypes.POINTER(PCREDENTIAL)]
CredRead.restype = ctypes.wintypes.BOOL
CredFree = ctypes.windll.Advapi32.CredFree
CredFree.argtypes = [ctypes.c_void_p]
CredFree.restype = None

def get_github_token(target='GitHub - https://api.github.com/gdgsru'):
    pcred = PCREDENTIAL()
    if CredRead(target, 1, 0, ctypes.byref(pcred)):
        try:
            cred = pcred.contents
            token = ctypes.string_at(cred.CredentialBlob, cred.CredentialBlobSize).decode('utf-8', errors='ignore')
            user = cred.UserName or 'gdgsru'
            return user, token
        finally:
            CredFree(pcred)
    return None, None

def get_current_branch():
    res = subprocess.run(['git', 'rev-parse', '--abbrev-ref', 'HEAD'], capture_output=True, text=True, check=True)
    return res.stdout.strip()

def push(commit_message='update site'):
    user, token = get_github_token()
    if not token:
        print('Error: Could not retrieve GitHub token from Windows Credential Manager.')
        sys.exit(1)

    branch = get_current_branch()
    deploy_to_main = '--main' in sys.argv or '--prod' in sys.argv

    # 1. Add all changes
    subprocess.run(['git', 'add', '-A'], check=True)

    # 2. Check if there are changes to commit
    diff_check = subprocess.run(['git', 'diff', '--cached', '--quiet'])
    if diff_check.returncode != 0:
        subprocess.run(['git', 'commit', '-m', commit_message], check=True)
        print(f'[OK] Committed to local branch "{branch}"')
    else:
        print('No staged changes to commit.')

    import base64
    basic = base64.b64encode(f'{user}:{token}'.encode('utf-8')).decode('ascii')
    git_env = os.environ.copy()
    git_env['GIT_CONFIG_COUNT'] = '1'
    git_env['GIT_CONFIG_KEY_0'] = 'http.https://github.com/.extraheader'
    git_env['GIT_CONFIG_VALUE_0'] = f'AUTHORIZATION: basic {basic}'

    push_url = 'https://github.com/gdgsru/website.git'
    force_flag = ['--force-with-lease'] if (('--force' in sys.argv or '-f' in sys.argv) and branch != 'main') else []

    # 3. Push current branch first (token passed via env header, never in CLI args)
    push_args = ['git', 'push', push_url, f'{branch}:{branch}'] + force_flag
    res = subprocess.run(push_args, env=git_env)
    if res.returncode == 0:
        print(f'[SUCCESS] Pushed changes to origin/{branch}!')
    else:
        print(f'[ERROR] Failed to push to origin/{branch} (code {res.returncode})')
        sys.exit(res.returncode)

    # 4. If deploy_to_main is requested, merge into main and push main (never force-push main)
    if deploy_to_main and branch != 'main':
        print(f'\n[MERGE] Merging "{branch}" into "main" to trigger production deployment...')
        subprocess.run(['git', 'checkout', 'main'], check=True)
        subprocess.run(['git', 'merge', branch, '--no-edit'], check=True)
        push_main_args = ['git', 'push', push_url, 'main:main']
        res_main = subprocess.run(push_main_args, env=git_env)
        if res_main.returncode == 0:
            print('[SUCCESS] Successfully pushed to origin/main! Production deploy triggered at https://gdgsru.pages.dev')
        else:
            print(f'[ERROR] Failed to push to origin/main (code {res_main.returncode})')
            sys.exit(res_main.returncode)
        # Return back to original branch
        subprocess.run(['git', 'checkout', branch], check=True)

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a not in ('--force', '-f', '--main', '--prod')]
    msg = args[0] if args else 'feat(admin): enhance workbench UX and test claim'
    push(msg)
