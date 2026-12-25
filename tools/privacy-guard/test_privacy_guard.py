"""Tests for privacy_guard.py.

Every private-looking value is assembled at run time so that this file itself
contains nothing the guard would flag. All values are synthetic.
"""

import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

CONF = tempfile.mkdtemp(prefix="pg-conf-")
os.environ["PRIVACY_GUARD_CONF_DIR"] = CONF
os.environ["PRIVACY_GUARD_NO_LOCAL_IDENTITY"] = "1"
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import privacy_guard as pg  # noqa: E402

BLOCK, REVIEW = pg.BLOCK, pg.REVIEW

# synthetic "private-looking" values, built so they never appear literally here
PUBLIC_IP = ".".join(["11", "22", "33", "44"])
PRIVATE_IP = ".".join(["192", "168", "77", "23"])
FAKE_REAL_IP = ".".join(["10", "99", "8", "7"])
FAKE_REAL_NET = ".".join(["10", "99", "8", "0"]) + "/24"
OTHER_MAC = ":".join(["a4", "5e", "60", "01", "02", "03"])
FAKE_REAL_MAC = ":".join(["3a", "7f", "00", "12", "34", "56"])
PERSONAL_EMAIL = "jan.kowalski" + "@" + "gmail.com"
TOKEN = "gh" + "p_" + "A" * 36
KEY_HEADER = "-----BEGIN " + "OPENSSH PRIVATE KEY-----"
HOME_PATH = "/" + "Users/" + "bobsmith" + "/dev"
ASN = "AS" + " 12345"
TRAILER = "Co-" + "Authored-By: Claude <noreply" + "@" + "anthropic.com>"
GLOBAL_V6 = "2a02" + ":1234:5678::1"
PRIVATE_NET = ".".join(["192", "168", "77", "0"]) + "/24"
LAN_HOST = "ping kitchen-pi" + ".local"
OTHER_EMAIL = "user" + "@" + "corp.example.org.pl"
GITHUB_URL = "https://github.com/example-org/example-repo.git"
DEPENDABOT_SIGNOFF = "Signed-off-by: dependabot[bot] <" + "support" + "@" + "github.com>"


def empty_identity():
    ident = {k: set() for k in ("usernames", "fullnames", "hostnames", "ipv4", "ipv6", "macs",
                                "ssids", "emails", "literals")}
    ident["nets"] = []
    return ident


def fake_identity():
    ident = empty_identity()
    ident["usernames"].add("janedoe")
    ident["hostnames"].add("Janes-Test-MacBook")
    ident["ipv4"].add(FAKE_REAL_IP)
    ident["nets"].append(pg.ipaddress.ip_network(FAKE_REAL_NET))
    ident["macs"].add(FAKE_REAL_MAC)
    ident["ssids"].add("DoeFamilyNet-5G")
    return ident


def scan(text, ident=None, allow=None):
    F = pg.Findings()
    pg.scan_text(text, "t", ident or empty_identity(), allow or pg.load_allowlist(), F)
    return {(i["level"], i["kind"]) for i in F.items}


def levels(text, ident=None):
    return {lvl for lvl, _ in scan(text, ident)}


class ScanLineTests(unittest.TestCase):
    def test_documentation_values_pass(self):
        text = ("Gateway 192.0.2.1, peer 198.51.100.17, net 203.0.113.0/24, resolvers 1.1.1.1 8.8.8.8.\n"
                "Ranges 10.0.0.0/8 and 172.16.0.0/12, AS64500, MAC 00:00:5e:00:53:01, 2001:db8::1.\n"
                "Mail user@example.com, path /Users/<user>/dev and ~/dev, Chrome/120.0.0.0, OID 1.3.6.1.4.1.\n"
                "Ranges 2000::/3 and fc00::/7, file config/.env.local, router.local.")
        self.assertEqual(scan(text), set())

    def test_dependabot_signoff_passes(self):
        self.assertEqual(scan("Bump serde_with from 3.20.0 to 3.21.0\n\n" + DEPENDABOT_SIGNOFF), set())

    def test_generic_patterns_need_review(self):
        for text in (PUBLIC_IP, PRIVATE_IP, PUBLIC_IP + "/32", ".".join(["11", "22", "33", "0"]) + "/24",
                     OTHER_MAC, HOME_PATH, ASN, GLOBAL_V6, LAN_HOST, OTHER_EMAIL):
            with self.subTest(text=text):
                self.assertEqual(levels(text), {REVIEW})

    def test_hard_patterns_block(self):
        for text in (PERSONAL_EMAIL, TOKEN, KEY_HEADER, TRAILER):
            with self.subTest(text=text[:12]):
                self.assertIn(BLOCK, levels(text))

    def test_this_machine_identity_blocks(self):
        ident = fake_identity()
        for text in (FAKE_REAL_IP, ".".join(["10", "99", "8", "40"]), FAKE_REAL_MAC, "DoeFamilyNet-5G",
                     "built on Janes-Test-MacBook", "/" + "Users/janedoe/x", FAKE_REAL_NET):
            with self.subTest(text=text):
                self.assertIn(BLOCK, levels(text, ident))

    def test_allowlist(self):
        allow = {"lits": set(), "nets": [pg.ipaddress.ip_network(PRIVATE_NET)], "res": []}
        self.assertEqual(scan(PRIVATE_IP, allow=allow), set())

    def test_sensitive_file_names(self):
        for path, level in ((".env", BLOCK), ("config/.env.local", BLOCK), ("id_ed25519", BLOCK),
                            ("capture.pcapng", BLOCK), ("session.har", BLOCK), ("debug.log", REVIEW),
                            (".env.example", None), ("id_ed25519.pub", None)):
            F = pg.Findings()
            pg.check_path(path, path, empty_identity(), pg.load_allowlist(), F)
            got = {i["level"] for i in F.items if i["kind"].startswith("sensitive file")}
            with self.subTest(path=path):
                self.assertEqual(got, {level} if level else set())


class NoreplyTests(unittest.TestCase):
    def test_domain_must_match_exactly(self):
        noreply = "12345+someone" + "@" + "users.noreply.github.com"
        self.assertTrue(pg.is_noreply(noreply))
        self.assertTrue(pg.is_noreply(noreply.upper()))
        for lookalike in ("someone" + "@" + "evilusers.noreply.github.com",
                          "someone" + "@" + "users.noreply.github.com.example.org",
                          "users.noreply.github.com"):
            with self.subTest(email=lookalike):
                self.assertFalse(pg.is_noreply(lookalike))


class CommandParsingTests(unittest.TestCase):
    def actions(self, cmd):
        acts, ack = pg.parse_command(cmd, "/tmp")
        return [(a["type"], bool(a.get("after_other"))) for a in acts], ack

    def test_plain_commands(self):
        self.assertEqual(self.actions("cd /tmp && git add -A && git commit -m x && git push")[0],
                         [("commit", False), ("push", False)])

    def test_write_before_publish_is_flagged(self):
        self.assertEqual(self.actions("echo x > f && git commit -am x")[0], [("commit", True)])

    def test_wrappers_and_keywords(self):
        self.assertEqual(self.actions("bash -c 'cd /tmp && git push'")[0], [("push", False)])
        self.assertEqual(self.actions("make && bash -c 'git push'")[0], [("push", True)])
        self.assertEqual(self.actions("if true; then git push; fi")[0][0][0], "push")
        self.assertEqual(self.actions("eval git push")[0], [("push", False)])

    def test_redirections_are_not_arguments(self):
        acts, _ = pg.parse_command("git push -q -u origin main 2>&1 | tail -3", "/tmp")
        self.assertEqual([(a["type"], a["remote"], a["refspecs"]) for a in acts], [("push", "origin", ["main"])])
        self.assertEqual(pg.tokens("git commit -m x > /dev/null 2>&1"), ["git", "commit", "-m", "x"])

    def test_ack_prefix(self):
        self.assertTrue(self.actions("PRIVACY_ACK=1 git push")[1])

    def test_heredoc_body_is_not_a_command(self):
        cmd = "cat > /dev/null <<'EOF'\ncd x && git push origin main\nEOF"
        self.assertEqual(self.actions(cmd)[0], [])
        self.assertIsNone(pg.OUTWARD_HINT.search(pg.strip_heredoc_bodies(cmd)))


class RepositoryTests(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp(prefix="pg-repo-")
        self.repo = os.path.join(self.dir, "r")
        self.git("init", "-q", "-b", "main", self.repo, cwd=self.dir)
        self.git("config", "user.name", "test-user")
        self.git("config", "user.email", "12345+test-user@users.noreply.github.com")
        self.commit("README.md", "base\n", "init")
        self.base = self.git("rev-parse", "HEAD").strip()

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def git(self, *args, cwd=None):
        return subprocess.run(["git"] + list(args), cwd=cwd or self.repo, check=True,
                              capture_output=True, text=True).stdout

    def commit(self, name, content, msg, email=None):
        with open(os.path.join(self.repo, name), "w", encoding="utf-8") as f:
            f.write(content)
        self.git("add", name)
        extra = ["-c", "user.email=" + email] if email else []
        self.git(*(extra + ["commit", "-q", "-m", msg]))
        return self.git("rev-parse", "HEAD").strip()

    def run_ci(self):
        old = os.getcwd()
        os.chdir(self.repo)
        try:
            return pg.ci(self.base, "HEAD")
        finally:
            os.chdir(old)

    def tag(self, name, msg, target="HEAD", email=None, tagger=None):
        extra = (["-c", "user.email=" + email] if email else []) + (["-c", "user.name=" + tagger] if tagger else [])
        self.git(*(extra + ["-c", "tag.gpgSign=false", "tag", "-a", name, "-m", msg, target]))

    def push_tag(self, name, ack=False, url=GITHUB_URL):
        """Run the pre-push check for a new tag whose commit is already on the remote."""
        self.git("update-ref", "refs/remotes/origin/main", "HEAD")
        oid = self.git("rev-parse", "refs/tags/" + name).strip()
        line = "refs/tags/%s %s refs/tags/%s %s\n" % (name, oid, name, "0" * 40)
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            code = self.run_pre_push(ack=ack, line=line, url=url)
        return code, err.getvalue()

    def run_pre_push(self, ack=False, line=None, url=GITHUB_URL):
        head = self.git("rev-parse", "HEAD").strip()
        old, old_ack = os.getcwd(), os.environ.pop("PRIVACY_ACK", None)
        os.chdir(self.repo)
        if ack:
            os.environ["PRIVACY_ACK"] = "1"
        try:
            line = line or "refs/heads/main %s refs/heads/main %s\n" % (head, self.base)
            return pg.pre_push("origin", url, line)
        finally:
            os.chdir(old)
            os.environ.pop("PRIVACY_ACK", None)
            if old_ack is not None:
                os.environ["PRIVACY_ACK"] = old_ack

    def test_clean_commits_pass(self):
        self.commit("doc.md", "Gateway 192.0.2.1 and 1.1.1.1\n", "docs")
        self.assertEqual(self.run_ci(), 0)
        self.assertEqual(self.run_pre_push(), 0)

    def test_planted_value_fails(self):
        self.commit("doc.md", "peer %s\n" % PUBLIC_IP, "docs")
        self.assertEqual(self.run_ci(), 1)
        self.assertEqual(self.run_pre_push(), 1)
        self.assertEqual(self.run_pre_push(ack=True), 0)

    def test_value_added_then_removed_still_fails(self):
        self.commit("doc.md", "peer %s\n" % PRIVATE_IP, "add")
        self.commit("doc.md", "peer 192.0.2.1\n", "fix")
        self.assertEqual(self.run_ci(), 1)

    def test_personal_author_email_blocks_even_with_ack(self):
        self.commit("doc.md", "x\n", "docs", email=PERSONAL_EMAIL)
        self.assertEqual(self.run_ci(), 1)
        self.assertEqual(self.run_pre_push(ack=True), 1)

    def test_repository_allowlist(self):
        self.commit(".privacy-allowlist", PRIVATE_NET + "\n", "allowlist")
        self.commit("doc.md", "lan %s\n" % PRIVATE_IP, "docs")
        self.assertEqual(self.run_ci(), 0)

    def test_clean_annotated_tag_passes(self):
        self.tag("v1.0.0", "Release 1.0.0\n\nGateway 192.0.2.1")
        self.assertEqual(self.push_tag("v1.0.0"), (0, ""))

    def test_lightweight_tag_has_no_tag_object_to_check(self):
        self.git("tag", "v1.0.0")
        self.assertEqual(self.push_tag("v1.0.0"), (0, ""))

    def test_personal_tagger_email_blocks_even_with_ack(self):
        for i, email in enumerate((PERSONAL_EMAIL, OTHER_EMAIL)):
            with self.subTest(email=email):
                name = "v1.0.%d" % i
                self.tag(name, "Release", email=email)
                code, err = self.push_tag(name, ack=True)
                self.assertEqual(code, 1)
                self.assertIn("[BLOCK] tagger e-mail", err)

    def test_tagger_email_rule_is_only_for_github(self):
        self.tag("v1.0.0", "Release", email=OTHER_EMAIL)
        self.assertEqual(self.push_tag("v1.0.0", url="https://git.example.com/r.git"), (0, ""))

    def test_allowlisted_tagger_email_passes(self):
        self.commit(".privacy-allowlist", OTHER_EMAIL + "\n", "allowlist")
        self.tag("v1.0.0", "Release", email=OTHER_EMAIL)
        self.assertEqual(self.push_tag("v1.0.0"), (0, ""))

    def test_tag_message_is_scanned(self):
        self.tag("v1.0.0", "Release\n\nseen at " + PUBLIC_IP)
        code, err = self.push_tag("v1.0.0")
        self.assertEqual(code, 1)
        self.assertRegex(err, r"\[REVIEW\].*\| tag [0-9a-f]{12} message:3 \|")
        self.assertEqual(self.push_tag("v1.0.0", ack=True)[0], 0)
        self.tag("v1.0.1", "Release\n\n" + TRAILER)
        self.assertEqual(self.push_tag("v1.0.1", ack=True)[0], 1)

    def test_tagger_name_is_scanned(self):
        self.tag("v1.0.0", "Release", tagger="me at " + PUBLIC_IP)
        code, err = self.push_tag("v1.0.0")
        self.assertEqual(code, 1)
        self.assertIn("(tagger name)", err)

    def test_tag_of_a_tag_is_followed(self):
        inner = "inner-" + PUBLIC_IP
        self.tag(inner, "Inner", email=PERSONAL_EMAIL)
        self.tag("outer", "Outer", target=inner)
        code, err = self.push_tag("outer")
        self.assertEqual(code, 1)
        self.assertIn("[BLOCK] tagger e-mail", err)
        self.assertIn("(tag name)", err)

    def test_commits_behind_an_annotated_tag_are_still_scanned(self):
        self.commit("doc.md", "peer %s\n" % PUBLIC_IP, "docs")
        self.tag("v1.0.0", "Release")
        oid = self.git("rev-parse", "refs/tags/v1.0.0").strip()
        line = "refs/tags/v1.0.0 %s refs/tags/v1.0.0 %s\n" % (oid, "0" * 40)
        self.assertEqual(self.run_pre_push(line=line), 1)


class HookModeTests(unittest.TestCase):
    def run_hook(self, payload):
        script = os.path.join(os.path.dirname(os.path.abspath(__file__)), "privacy_guard.py")
        out = subprocess.run([sys.executable, script], input=json.dumps(payload), capture_output=True,
                             text=True, check=True).stdout
        return json.loads(out)["hookSpecificOutput"]["permissionDecision"] if out.strip() else None

    def test_unrelated_command_is_silent(self):
        self.assertIsNone(self.run_hook({"tool_name": "Bash", "cwd": "/", "tool_input": {"command": "ls"}}))

    def test_mcp_write_is_scanned(self):
        payload = {"tool_name": "mcp__plugin_github_github__create_pull_request", "cwd": "/",
                   "tool_input": {"title": "t", "body": "seen at " + PUBLIC_IP}}
        self.assertEqual(self.run_hook(payload), "deny")


if __name__ == "__main__":
    unittest.main()
