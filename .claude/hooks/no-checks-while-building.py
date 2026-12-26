import json
import pathlib
import re
import shlex
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
SEPARATORS = ";&|()\n"
SHELLS = {"sh", "bash", "zsh", "dash"}
WORDS = {"do", "then", "else", "elif", "if", "while", "until", "!", "{", "time"}
WRAPPERS = {
    "sudo", "nice", "caffeinate", "xargs", "env", "command", "exec", "nohup",
    "timeout", "gtimeout", "builtin", "stdbuf", "parallel", "watch", "entr",
}
NOT_BUN = {"npm", "npx", "pnpm", "pnpx", "yarn", "node", "corepack"}
RUNNERS = NOT_BUN | {"bun", "bunx", "turbo", "make", "gmake", "composer", "php"}
PASS = {"run", "exec", "x", "dlx", "run-script"}
VALUED = {
    "--filter", "-F", "-C", "--dir", "--cwd", "--prefix", "-w", "--workspace",
    "-p", "--package", "-f", "--env-file", "--config", "-c", "--concurrency",
}
FOLDER = {"-C", "--dir", "--cwd", "--prefix"}
TOOLS = {
    "vitest", "jest", "eslint", "oxlint", "stylelint", "prettier", "biome", "knip",
    "tsc", "tsgo", "phpstan", "php-cs-fixer", "twig-cs-fixer",
}
PAIRS = {
    "playwright": {"test"},
    "next": {"build", "lint"},
    "medusa": {"build", "lint"},
    "payload": {"build"},
    "vite": {"build"},
    "k6": {"run", "cloud"},
    "docker": {"build", "buildx"},
}
SCRIPT = re.compile(
    r"(?:tests?|lint|types?|type-?check|check|verify|validate|format|fmt|stylelint|knip"
    r"|build|prettier|eslint|e2e|unit|ci|coverage|prod|production|preview|bench)"
    r"(?:[:._-].*)?|.*[:._-](?:tests?|lint|type-?check|check|build|e2e)"
)
HEREDOC = re.compile(r"<<-?\s*(['\"]?)(\w+)\1([^\n]*)\n(.*?)^\s*\2\s*$", re.S | re.M)
NESTED = re.compile(r"\$\(((?:[^()]|\([^()]*\))*)\)|`([^`]*)`")
CHECKS = (
    "Blocked by the owner's hard rule: no test, lint, format, type check or build "
    "runs before every line of the new shop is written, refactored and merged. "
    "Write the code and its tests, run nothing, and report them as written, not run. "
    "Do not work around this. Only the lead opens the one final round, after the "
    "owner agrees, by adding .claude/final-round."
)
BUN = "Blocked by the owner's hard rule: Bun only (C26). Use bun or bunx instead."


def tool_name(token: str) -> str:
    name = token
    package = re.search(r"node_modules/(?!\.)((?:@[^/]+/)?[^/]+)/", token)
    if package:
        return tool_name(package[1])
    if name.startswith("@"):
        name = name.split("/", 1)[-1]
        if token.startswith("@playwright/test"):
            name = "playwright"
    return pathlib.PurePath(name).name.split("@")[0]


def segments(text: str) -> list[list[str]]:
    lexer = shlex.shlex(text, posix=True, punctuation_chars=SEPARATORS)
    lexer.whitespace = " \t\r"
    lexer.commenters = ""
    lexer.whitespace_split = True
    try:
        tokens = list(lexer)
    except ValueError:
        tokens = re.sub(rf"([{re.escape(SEPARATORS)}])", r" \1 ", text).split(" ")
    parts: list[list[str]] = [[]]
    for token in tokens:
        if token and all(char in SEPARATORS for char in token):
            parts.append([])
        elif token:
            parts[-1].append(token)
    return [part for part in parts if part]


def unwrap(tokens: list[str]) -> list[str]:
    rest = list(tokens)
    wrapped = False
    while rest:
        head = rest[0]
        if head in WORDS or re.fullmatch(r"\w+=.*", head, re.S):
            rest.pop(0)
        elif head == "command" and rest[1:2] in (["-v"], ["-V"]):
            return []
        elif tool_name(head) in WRAPPERS:
            wrapped = True
            rest.pop(0)
        elif wrapped and (head.startswith("-") or re.fullmatch(r"[\d.]+[smhd]?|\{\}", head)):
            rest.pop(0)
        else:
            return rest
    return rest


def forbidden_tool(tokens: list[str]) -> bool:
    if not tokens:
        return False
    name = tool_name(tokens[0])
    words = [token for token in tokens[1:] if not token.startswith("-")]
    if name in TOOLS:
        return True
    if name == "docker" and words[:1] == ["compose"]:
        return "build" in words[1:2] or "--build" in tokens
    return bool(words) and words[0] in PAIRS.get(name, set())


def verdict(tokens: list[str], folder: pathlib.Path) -> tuple[str, pathlib.Path] | None:
    if not tokens:
        return None
    name = tool_name(tokens[0])
    if forbidden_tool(tokens):
        return CHECKS, folder
    if name not in RUNNERS:
        return None
    rest = tokens[1:]
    words: list[str] = []
    index = 0
    while index < len(rest):
        token = rest[index]
        flag, _, value = token.partition("=")
        if token.startswith("-"):
            if flag in VALUED and not value and index + 1 < len(rest):
                index += 1
                value = rest[index]
            if flag in FOLDER and value:
                folder = (folder / pathlib.Path(value).expanduser()).resolve()
            if flag == "--test":
                return CHECKS, folder
        elif words or token not in PASS:
            words.append(token)
            if name != "turbo" and len(words) == 1 and not SCRIPT.fullmatch(token):
                words = rest[index:]
                break
        index += 1
    if words:
        nested = verdict(words, folder)
        if nested and nested[0] == CHECKS:
            return nested
        checked = words if name == "turbo" else words[:1]
        if any(SCRIPT.fullmatch(word) for word in checked):
            return CHECKS, folder
        if name in {"make", "gmake"} and words[0] == "install":
            return CHECKS, folder
    return (BUN, folder) if name in NOT_BUN else None


def findings(command: str, folder: pathlib.Path) -> list[tuple[str, pathlib.Path]]:
    found: list[tuple[str, pathlib.Path]] = []

    def shell_body(match: re.Match[str]) -> str:
        start = command.rfind("\n", 0, match.start()) + 1
        words = command[start : match.start()].split()
        if words and tool_name(words[-1]) in SHELLS:
            found.extend(findings(match[4], folder))
        return match[3] + "\n"

    text = HEREDOC.sub(shell_body, command).replace("\\\n", " ")
    for part in segments(text):
        for token in part:
            for match in NESTED.finditer(token):
                found.extend(findings(match[1] or match[2] or "", folder))
        tokens = unwrap(part)
        if not tokens:
            continue
        name = tool_name(tokens[0])
        if name in {"cd", "pushd"} and len(tokens) > 1:
            folder = (folder / pathlib.Path(tokens[1]).expanduser()).resolve()
        elif name == "eval":
            found.extend(findings(" ".join(tokens[1:]), folder))
        elif name == "find":
            for index, token in enumerate(tokens[:-1]):
                if token in {"-exec", "-execdir", "-ok"}:
                    result = verdict(tokens[index + 1 :], folder)
                    found.extend([result] if result else [])
        elif name in SHELLS:
            for index, token in enumerate(tokens[1:-1], 1):
                if re.fullmatch(r"-\w*c", token):
                    found.extend(findings(tokens[index + 1], folder))
                    break
        else:
            result = verdict([token.strip("`") for token in tokens], folder)
            if result:
                found.append(result)
    return found


def building(folder: pathlib.Path) -> bool:
    while not folder.is_dir():
        folder = folder.parent

    def git(*args: str) -> str:
        result = subprocess.run(
            ["git", "-C", str(folder), *args], capture_output=True, text=True
        )
        return result.stdout.strip()

    root = pathlib.Path(git("rev-parse", "--show-toplevel") or ROOT)
    if (root / ".claude/final-round").exists():
        return False
    return (root / ".claude/building").exists() or git(
        "branch", "--show-current"
    ).startswith("nextjs-shop")


def main() -> None:
    call = json.load(sys.stdin)
    command = call.get("tool_input", {}).get("command", "")
    start = pathlib.Path(call.get("cwd") or ROOT)
    for reason, folder in findings(command, start):
        if building(folder):
            print(
                json.dumps(
                    {
                        "hookSpecificOutput": {
                            "hookEventName": "PreToolUse",
                            "permissionDecision": "deny",
                            "permissionDecisionReason": reason,
                        }
                    }
                )
            )
            return


if __name__ == "__main__":
    main()
