"""스타일 복제(샘플 영상 → 내 스타일)의 한국어 대응 회귀 테스트."""
from __future__ import annotations

from backend.services.studio.templates import cloner, registry


def test_cloned_template_has_korean_name_and_desc(tmp_path):
    bp = cloner.StyleBlueprint(name_ko='네온 질주', desc_ko='네온 강조색의 빠른 자막')
    dest = tmp_path / 'clone_ko'
    cloner.synthesize_template_dir('clone_ko', bp, dest)
    spec = registry.load_folder(dest)
    assert spec.name.locales.get('ko') == '네온 질주'
    assert spec.meta.desc.locales.get('ko') == '네온 강조색의 빠른 자막'


def test_cloned_template_prefers_korean_fonts_and_spaced_captions(tmp_path):
    dest = tmp_path / 'clone_font'
    cloner.synthesize_template_dir('clone_font', cloner.StyleBlueprint(depth_enabled=True), dest)
    js = (dest / 'template.js').read_text(encoding='utf-8')
    assert "'Noto Sans KR'" in js and js.index("'Malgun Gothic'") < js.index("'PingFang SC'")
    assert 'function spacedChunks' in js and "lang === 'ko'" in js
    back = (dest / 'back.js').read_text(encoding='utf-8')
    assert "lang === 'ko'" in back


def test_blueprint_defaults_keep_old_payloads_valid():
    bp = cloner.StyleBlueprint.model_validate({'name_zh': '赛博霓虹', 'name_en': 'Cyber Neon'})
    assert bp.name_zh == '赛博霓虹'
    assert bp.name_ko == '내 스타일'
