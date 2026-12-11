import os

from api.env import load


def test_env_file_sets_defaults_without_overriding_the_environment(tmp_path, monkeypatch):
    path = tmp_path / ".env"
    path.write_text(
        '# local settings\nQUOTED="two words"\nSINGLE=one\nEXISTING=file\n'
        "export EXPORTED=yes\ninvalid line\n=missing\n",
        encoding="utf-8",
    )
    monkeypatch.setenv("EXISTING", "process")
    for key in ("QUOTED", "SINGLE", "EXPORTED"):
        monkeypatch.delenv(key, raising=False)
    load(path)
    assert os.environ["QUOTED"] == "two words"
    assert os.environ["SINGLE"] == "one"
    assert os.environ["EXISTING"] == "process"
    assert os.environ["EXPORTED"] == "yes"
    assert "invalid line" not in os.environ


def test_missing_env_file_is_ignored(tmp_path):
    load(tmp_path / "absent.env")
