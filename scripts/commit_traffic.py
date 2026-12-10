"""갱신된 소통정보 파일을 커밋하고 push한다.

셸마다 문법과 한글 처리 방식이 달라서 Git 명령을 Python에서 직접 부른다.
"""
import subprocess
import sys
from datetime import datetime, timedelta, timezone

FILES = ["data/traffic.json", "data/traffic_history.json"]


def git(*args, check=True):
    print("git", " ".join(args))
    return subprocess.run(["git", *args], check=check)


def main():
    git("config", "user.name", "github-actions[bot]")
    git("config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com")
    git("add", *FILES)
    if git("diff", "--cached", "--quiet", check=False).returncode == 0:
        print("변경 없음")
        return
    now = datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d %H:%M")
    git("commit", "-m", f"교통소통정보 갱신 {now}")
    git("pull", "--rebase", "origin", "main")
    git("push", "origin", "HEAD:main")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as e:
        sys.exit(e.returncode)
