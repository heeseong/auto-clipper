"""이 포크의 기본 출력 언어(한국어) 정책."""
from backend.services.studio.languages import resolve_output_language


def test_korean_default_on_every_platform(monkeypatch):
    monkeypatch.setenv('AUTOCLIP_OUTPUT_LANGUAGE', 'ko')
    for platform in ('zh', 'en', None):
        for src in ('zh', 'en', 'ko', 'ja', None):
            assert resolve_output_language('source', src, None, platform) == 'ko'
            assert resolve_output_language(None, src, None, platform) == 'ko'


def test_explicit_choice_still_wins(monkeypatch):
    monkeypatch.setenv('AUTOCLIP_OUTPUT_LANGUAGE', 'ko')
    assert resolve_output_language('en', 'ko', None, 'zh') == 'en'


def test_source_setting_restores_upstream_policy(monkeypatch):
    monkeypatch.setenv('AUTOCLIP_OUTPUT_LANGUAGE', 'source')
    assert resolve_output_language('source', 'ko', None, 'zh') == 'zh'
    assert resolve_output_language('source', 'ko', None, 'en') == 'ko'
