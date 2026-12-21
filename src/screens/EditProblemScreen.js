import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, SafeAreaView,
  TextInput, Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { supabase, TABLES } from '../config/supabase';

const COLORS = {
  bg: '#09090B',
  surface: '#18181B',
  surfaceLight: '#27272A',
  border: '#3F3F46',
  text: '#FAFAFA',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  accent: '#E4E4E7',
  success: '#22C55E',
  info: '#3B82F6',
  warning: '#F59E0B',
  danger: '#EF4444',
  violet: '#8B5CF6',
  teal: '#14B8A6',
  gold: '#EAB308',
  rose: '#F43F5E',
};

// ── Domain taxonomy ──────────────────────────────────────────────────────────
const TRACKS = [
  { key: 'AI Engineering',    icon: '🤖', color: COLORS.violet },
  { key: 'Data Engineering',  icon: '🗄️', color: COLORS.teal   },
  { key: 'ML Systems',        icon: '⚙️', color: COLORS.info   },
  { key: 'LLMOps',            icon: '🧠', color: COLORS.rose   },
  { key: 'Data Architecture', icon: '🏛️', color: COLORS.gold   },
];

const LEVELS = [
  { key: 'Foundational', color: COLORS.success, desc: 'Core concept — must know'              },
  { key: 'Practitioner', color: COLORS.warning, desc: 'Applied — production experience'       },
  { key: 'Expert',       color: COLORS.danger,  desc: 'Deep design & trade-off knowledge'     },
  { key: 'Guru',         color: COLORS.violet,  desc: 'Architectural leadership + nuance'     },
];

const QUESTION_TYPES = [
  { key: 'concept',  label: 'Concept',       icon: '💡', hint: 'What is X and how does it work?' },
  { key: 'tradeoff', label: 'Trade-off',      icon: '⚖️',  hint: 'When to use X vs Y, and why?'   },
  { key: 'design',   label: 'System Design',  icon: '🏗️', hint: 'Design X at scale / from scratch' },
  { key: 'debug',    label: 'Debug',          icon: '🔍', hint: 'X is broken — how do you diagnose?' },
  { key: 'optimise', label: 'Optimise',       icon: '⚡', hint: 'X is slow/expensive — what do you do?' },
  { key: 'critique', label: 'Critique',       icon: '🎯', hint: 'What are the weaknesses of X?' },
];

// Accordion sections — each maps to a group of fields
const SECTIONS = [
  { key: 'core',      label: 'Core Question',      icon: '📌', required: true,  fields: ['title','question','track','level','type','why_it_matters'] },
  { key: 'guru',      label: 'Guru Answer',         icon: '🧠', required: true,  fields: ['guru_answer'] },
  { key: 'depth',     label: 'Depth Layers',        icon: '🔬', required: false, fields: ['foundational_answer','expert_nuance','common_misconception'] },
  { key: 'probes',    label: 'Probe Questions',     icon: '❓', required: false, fields: ['probe_questions'] },
  { key: 'context',   label: 'Real-World Context',  icon: '🌍', required: false, fields: ['real_world_example','anti_patterns','tools_and_papers'] },
  { key: 'meta',      label: 'Tags & Links',        icon: '🏷️', required: false, fields: ['tags','related_concepts'] },
];

// Per-field content config
const FIELD_CONFIG = {
  title:               { label: 'Title *',                    ph: 'e.g. Explain multi-head attention and why it matters',              multi: false, height: null,  hint: null },
  question:            { label: 'Question *',                 ph: 'Write the exact question a great teacher would ask...',             multi: true,  height: 90,   hint: 'Be precise. Vague questions produce vague understanding.' },
  why_it_matters:      { label: 'Why It Matters',             ph: 'Every engineer building X needs this because...',                  multi: true,  height: 70,   hint: 'Motivation drives retention — make the stakes clear.' },
  guru_answer:         { label: 'Guru Answer *',              ph: 'The deep, complete, production-grade answer a true expert gives — with nuance, caveats, and concrete examples...',  multi: true, height: 160, hint: 'Write as if teaching a senior engineer who keeps asking "but why?" — include trade-offs, real constraints, and when this breaks.' },
  foundational_answer: { label: 'Foundational Answer',        ph: 'The simplified version — what a junior should understand first...', multi: true,  height: 90,   hint: 'Scaffold from basics. Avoid jargon. Build the mental model.' },
  expert_nuance:       { label: 'Expert Nuance',              ph: 'What experienced practitioners know that textbooks miss — edge cases, gotchas, production surprises...',           multi: true, height: 100, hint: 'The insights that separate "read a blog post" from "ran this at scale".' },
  common_misconception:{ label: 'Common Misconception',       ph: 'The thing most people get wrong about this...',                    multi: true,  height: 80,   hint: 'Misconceptions are the fastest path to genuine understanding.' },
  probe_questions:     { label: 'Probe Questions',            ph: 'How does X behave under Y condition?\nWhat breaks when Z scales?\nWhy not just use W instead?', multi: true, height: 100, hint: 'One per line. Follow-up questions a great teacher would ask.' },
  real_world_example:  { label: 'Real-World Example',         ph: 'A concrete scenario from production, a known system, or a named company/paper that illustrates this...',          multi: true, height: 90, hint: 'Abstract knowledge becomes sticky with a concrete anchor.' },
  anti_patterns:       { label: 'Anti-Patterns',              ph: 'Using X without Y in production\nAssuming Z is always true\nIgnoring W at scale', multi: true, height: 90, hint: 'One per line. Common mistakes, wrong assumptions, dangerous shortcuts.' },
  tools_and_papers:    { label: 'Tools, Libraries & Papers',  ph: 'e.g. vLLM for efficient serving; "Attention Is All You Need" (Vaswani 2017); Evidently AI for drift...', multi: true, height: 80, hint: 'Point the learner to canonical resources.' },
  tags:                { label: 'Tags',                       ph: 'e.g. transformer, attention, data-drift, CDC, dbt',               multi: false, height: null,  hint: 'Comma separated.' },
  related_concepts:    { label: 'Related Concepts',           ph: 'e.g. RLHF, LoRA, feature stores, lakehouse',                      multi: false, height: null,  hint: 'Comma separated. Concepts a learner should study alongside this.' },
};

function getTrackColor(key) {
  return TRACKS.find(t => t.key === key)?.color || COLORS.accent;
}

function getLevelColor(key) {
  return LEVELS.find(l => l.key === key)?.color || COLORS.border;
}

// ════════════════════════════════════════════════════════════════════════════
export default function EditProblemScreen({ problem, userProfile, onSave, onCancel }) {
  const [formData, setFormData] = useState({
    title:                problem?.title                || '',
    question:             problem?.question             || '',
    track:                problem?.track                || 'AI Engineering',
    level:                problem?.level                || 'Practitioner',
    type:                 problem?.type                 || 'concept',
    why_it_matters:       problem?.why_it_matters       || '',
    guru_answer:          problem?.guru_answer          || '',
    foundational_answer:  problem?.foundational_answer  || '',
    expert_nuance:        problem?.expert_nuance        || '',
    common_misconception: problem?.common_misconception || '',
    probe_questions:      problem?.probe_questions?.join('\n')   || '',
    real_world_example:   problem?.real_world_example   || '',
    anti_patterns:        problem?.anti_patterns?.join('\n')     || '',
    tools_and_papers:     problem?.tools_and_papers     || '',
    tags:                 problem?.tags?.join(', ')              || '',
    related_concepts:     problem?.related_concepts?.join(', ') || '',
  });
  const [saving, setSaving]           = useState(false);
  const [openSection, setOpenSection] = useState('core');

  const update = (key, val) => setFormData(prev => ({ ...prev, [key]: val }));
  const toggle = (key)      => setOpenSection(prev => prev === key ? null : key);

  // Completion score
  const filledCount = ['title','question','why_it_matters','guru_answer','foundational_answer','probe_questions','real_world_example']
    .filter(k => formData[k].trim().length > 10).length;
  const pct = Math.round((filledCount / 7) * 100);

  // ── Save ────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!formData.title.trim() || !formData.question.trim()) {
      Alert.alert('Required', 'Title and Question are required.');
      return;
    }
    if (!formData.guru_answer.trim()) {
      Alert.alert('Required', 'Guru Answer is required — it\'s the heart of the bank.');
      return;
    }
    setSaving(true);
    try {
      const split = (val, sep = ',') => val.split(sep).map(s => s.trim()).filter(Boolean);
      const { error } = await supabase
        .from(TABLES.PRACTICE_PROBLEMS)
        .update({
          title:                formData.title.trim(),
          question:             formData.question.trim(),
          track:                formData.track,
          level:                formData.level,
          type:                 formData.type,
          why_it_matters:       formData.why_it_matters.trim()       || null,
          guru_answer:          formData.guru_answer.trim(),
          foundational_answer:  formData.foundational_answer.trim()  || null,
          expert_nuance:        formData.expert_nuance.trim()        || null,
          common_misconception: formData.common_misconception.trim() || null,
          probe_questions:      split(formData.probe_questions, '\n').length ? split(formData.probe_questions, '\n') : null,
          real_world_example:   formData.real_world_example.trim()   || null,
          anti_patterns:        split(formData.anti_patterns, '\n').length ? split(formData.anti_patterns, '\n') : null,
          tools_and_papers:     formData.tools_and_papers.trim()     || null,
          tags:                 split(formData.tags),
          related_concepts:     split(formData.related_concepts).length ? split(formData.related_concepts) : null,
          updated_at:           new Date().toISOString(),
        })
        .eq('id', problem.id)
        .eq('user_id', userProfile.userId);

      if (error) throw error;
      Alert.alert('✓ Saved', 'Question updated in the bank.');
      onSave?.();
    } catch (e) {
      console.error('Save error:', e);
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Field renderer ──────────────────────────────────────────────────────
  const renderField = (key) => {
    // ── Track chips ──
    if (key === 'track') return (
      <View key={key} style={s.fieldBlock}>
        <Text style={s.label}>Track</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {TRACKS.map(t => {
              const active = formData.track === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={[s.chipBtn, { backgroundColor: active ? t.color + '30' : t.color + '10', borderColor: active ? t.color : COLORS.border }]}
                  onPress={() => update('track', t.key)}
                  disabled={saving}
                >
                  <Text style={{ fontSize: 14, marginRight: 5 }}>{t.icon}</Text>
                  <Text style={[s.chipText, { color: active ? t.color : COLORS.textSecondary }]}>{t.key}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>
    );

    // ── Level pills ──
    if (key === 'level') return (
      <View key={key} style={s.fieldBlock}>
        <Text style={s.label}>Mastery Level</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {LEVELS.map(l => {
            const active = formData.level === l.key;
            return (
              <TouchableOpacity
                key={l.key}
                style={[
                  s.levelBtn,
                  { backgroundColor: active ? l.color + '25' : l.color + '0D', borderColor: active ? l.color : COLORS.border },
                ]}
                onPress={() => update('level', l.key)}
                disabled={saving}
              >
                <Text style={[s.levelBtnTitle, { color: active ? l.color : COLORS.textSecondary }]}>{l.key}</Text>
                <Text style={s.levelBtnDesc}>{l.desc}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );

    // ── Question type grid ──
    if (key === 'type') return (
      <View key={key} style={s.fieldBlock}>
        <Text style={s.label}>Question Type</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {QUESTION_TYPES.map(qt => {
            const active = formData.type === qt.key;
            return (
              <TouchableOpacity
                key={qt.key}
                style={[s.typeBtn, active && { backgroundColor: COLORS.info + '20', borderColor: COLORS.info }]}
                onPress={() => update('type', qt.key)}
                disabled={saving}
              >
                <Text style={{ fontSize: 13 }}>{qt.icon}</Text>
                <Text style={[s.typeBtnText, active && { color: COLORS.info }]}>{qt.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {formData.type && (
          <Text style={s.typeHint}>{QUESTION_TYPES.find(qt => qt.key === formData.type)?.hint}</Text>
        )}
      </View>
    );

    // ── Probe questions with live preview ──
    if (key === 'probe_questions') return (
      <View key={key} style={s.fieldBlock}>
        <Text style={s.label}>Probe Questions <Text style={s.subLabel}>(one per line)</Text></Text>
        <Text style={s.fieldHint}>Follow-up questions a great teacher would ask to reveal gaps.</Text>
        <TextInput
          style={[s.input, { minHeight: 100, textAlignVertical: 'top' }]}
          placeholder={'How does X behave under Y condition?\nWhat breaks when Z scales?\nWhy not just use W instead?'}
          placeholderTextColor={COLORS.textMuted}
          value={formData.probe_questions}
          onChangeText={v => update('probe_questions', v)}
          multiline editable={!saving}
        />
        {formData.probe_questions.trim().length > 0 && (
          <View style={s.previewList}>
            {formData.probe_questions.split('\n').filter(Boolean).map((q, i) => (
              <View key={i} style={s.previewRow}>
                <View style={[s.bullet, { backgroundColor: COLORS.info + '20' }]}><Text style={[s.bulletText, { color: COLORS.info }]}>?</Text></View>
                <Text style={s.previewText}>{q}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    );

    // ── Anti-patterns with live preview ──
    if (key === 'anti_patterns') return (
      <View key={key} style={s.fieldBlock}>
        <Text style={s.label}>Anti-Patterns <Text style={s.subLabel}>(one per line)</Text></Text>
        <Text style={s.fieldHint}>Common mistakes, wrong assumptions, or dangerous shortcuts.</Text>
        <TextInput
          style={[s.input, { minHeight: 90, textAlignVertical: 'top' }]}
          placeholder={'Using X without Y in production\nAssuming Z is always true\nIgnoring W at scale'}
          placeholderTextColor={COLORS.textMuted}
          value={formData.anti_patterns}
          onChangeText={v => update('anti_patterns', v)}
          multiline editable={!saving}
        />
        {formData.anti_patterns.trim().length > 0 && (
          <View style={s.previewList}>
            {formData.anti_patterns.split('\n').filter(Boolean).map((a, i) => (
              <View key={i} style={s.previewRow}>
                <View style={[s.bullet, { backgroundColor: COLORS.danger + '20' }]}><Text style={[s.bulletText, { color: COLORS.danger }]}>✗</Text></View>
                <Text style={s.previewText}>{a}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    );

    // ── Tags with coloured chips preview ──
    if (key === 'tags') return (
      <View key={key} style={s.fieldBlock}>
        <Text style={s.label}>Tags <Text style={s.subLabel}>(comma separated)</Text></Text>
        <TextInput
          style={s.input}
          placeholder="e.g. transformer, attention, data-drift, CDC, dbt"
          placeholderTextColor={COLORS.textMuted}
          value={formData.tags}
          onChangeText={v => update('tags', v)}
          editable={!saving} autoCapitalize="none"
        />
        {formData.tags.trim().length > 0 && (
          <View style={s.tagRow}>
            {formData.tags.split(',').map(t => t.trim()).filter(Boolean).map((tag, i) => (
              <View key={i} style={[s.tag, { borderColor: getTrackColor(formData.track) + '60' }]}>
                <Text style={[s.tagText, { color: getTrackColor(formData.track) }]}>{tag}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    );

    // ── Related concepts ──
    if (key === 'related_concepts') return (
      <View key={key} style={s.fieldBlock}>
        <Text style={s.label}>Related Concepts <Text style={s.subLabel}>(comma separated)</Text></Text>
        <Text style={s.fieldHint}>Concepts a learner should study alongside this one.</Text>
        <TextInput
          style={s.input}
          placeholder="e.g. RLHF, LoRA, feature stores, lakehouse"
          placeholderTextColor={COLORS.textMuted}
          value={formData.related_concepts}
          onChangeText={v => update('related_concepts', v)}
          editable={!saving} autoCapitalize="none"
        />
      </View>
    );

    // ── Generic text fields ──
    const cfg = FIELD_CONFIG[key];
    if (!cfg) return null;
    return (
      <View key={key} style={s.fieldBlock}>
        <Text style={s.label}>{cfg.label}</Text>
        {cfg.hint && <Text style={s.fieldHint}>{cfg.hint}</Text>}
        <TextInput
          style={[s.input, cfg.multi && { minHeight: cfg.height || 80, textAlignVertical: 'top' }]}
          placeholder={cfg.ph}
          placeholderTextColor={COLORS.textMuted}
          value={formData[key]}
          onChangeText={v => update(key, v)}
          multiline={cfg.multi}
          editable={!saving}
          autoCapitalize={cfg.multi ? 'sentences' : 'words'}
        />
      </View>
    );
  };

  // ════════════════════════════════════════════════════════════════════════
  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>

        {/* ── Header ── */}
        <View style={s.header}>
          <TouchableOpacity style={s.closeBtn} onPress={onCancel}>
            <Text style={s.closeBtnText}>✕</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Edit Question</Text>
            <Text style={[s.headerSub, { color: getTrackColor(formData.track) }]}>
              {TRACKS.find(t => t.key === formData.track)?.icon} {formData.track} · {formData.level}
            </Text>
          </View>
          <View style={s.completionBadge}>
            <Text style={[s.completionNum, { color: pct >= 80 ? COLORS.success : COLORS.warning }]}>{pct}%</Text>
            <Text style={s.completionLabel}>complete</Text>
          </View>
        </View>

        {/* ── Progress bar ── */}
        <View style={s.progressBg}>
          <View style={[s.progressFill, {
            width: `${pct}%`,
            backgroundColor: pct >= 80 ? COLORS.success : pct >= 50 ? COLORS.warning : COLORS.info,
          }]} />
        </View>

        {/* ── Accordion body ── */}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {SECTIONS.map(sec => {
            const isOpen = openSection === sec.key;
            return (
              <View key={sec.key} style={s.accordion}>
                <TouchableOpacity
                  style={[s.accHeader, isOpen && s.accHeaderOpen]}
                  onPress={() => toggle(sec.key)}
                  activeOpacity={0.8}
                >
                  <Text style={s.accIcon}>{sec.icon}</Text>
                  <Text style={s.accLabel}>
                    {sec.label}
                    {sec.required && <Text style={{ color: COLORS.danger }}> *</Text>}
                  </Text>
                  <Text style={[s.accChevron, isOpen && { transform: [{ rotate: '90deg' }] }]}>›</Text>
                </TouchableOpacity>
                {isOpen && (
                  <View style={s.accBody}>
                    {sec.fields.map(f => renderField(f))}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>

        {/* ── Footer ── */}
        <View style={s.footer}>
          <TouchableOpacity style={s.cancelBtn} onPress={onCancel} disabled={saving}>
            <Text style={s.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.saveBtn, saving && { opacity: 0.5 }]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving
              ? <ActivityIndicator size="small" color={COLORS.bg} />
              : <Text style={s.saveBtnText}>Save to Bank ✓</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  // Header
  header:         { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: 12 },
  closeBtn:       { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border },
  closeBtnText:   { fontSize: 14, color: COLORS.textSecondary, fontWeight: '700' },
  headerTitle:    { fontSize: 16, fontWeight: '800', color: COLORS.text },
  headerSub:      { fontSize: 12, marginTop: 1 },
  completionBadge:{ alignItems: 'center' },
  completionNum:  { fontSize: 18, fontWeight: '900' },
  completionLabel:{ fontSize: 9, color: COLORS.textMuted, fontWeight: '700', letterSpacing: 1 },

  // Progress
  progressBg:   { height: 3, backgroundColor: COLORS.border },
  progressFill: { height: 3, borderRadius: 2 },

  // Accordion
  accordion:    { marginBottom: 10, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border },
  accHeader:    { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: COLORS.surface, gap: 10 },
  accHeaderOpen:{ backgroundColor: COLORS.surfaceLight, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  accIcon:      { fontSize: 16 },
  accLabel:     { flex: 1, fontSize: 14, fontWeight: '700', color: COLORS.text },
  accChevron:   { fontSize: 22, color: COLORS.textMuted, lineHeight: 24 },
  accBody:      { backgroundColor: COLORS.bg, padding: 16 },

  // Fields
  fieldBlock: { marginBottom: 20 },
  label:      { fontSize: 13, fontWeight: '700', color: COLORS.accent, marginBottom: 4 },
  subLabel:   { fontSize: 11, fontWeight: '400', color: COLORS.textMuted },
  fieldHint:  { fontSize: 11, color: COLORS.textMuted, marginBottom: 8, lineHeight: 16, fontStyle: 'italic' },
  input: {
    backgroundColor: COLORS.surface, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 11,
    fontSize: 14, color: COLORS.text,
    borderWidth: 1, borderColor: COLORS.border, lineHeight: 21,
  },

  // Selectors
  chipBtn:       { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText:      { fontSize: 12, fontWeight: '700' },
  levelBtn:      { flex: 1, minWidth: '45%', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  levelBtnTitle: { fontSize: 13, fontWeight: '800', marginBottom: 2 },
  levelBtnDesc:  { fontSize: 10, color: COLORS.textMuted },
  typeBtn:       { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  typeBtnText:   { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  typeHint:      { fontSize: 11, color: COLORS.info, marginTop: 8, fontStyle: 'italic' },

  // Preview lists
  previewList: { marginTop: 10, gap: 6 },
  previewRow:  { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  bullet:      { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bulletText:  { fontSize: 10, fontWeight: '800' },
  previewText: { flex: 1, fontSize: 13, color: COLORS.textSecondary, lineHeight: 20 },

  // Tags
  tagRow:  { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, gap: 6 },
  tag:     { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, backgroundColor: COLORS.surface, borderWidth: 1 },
  tagText: { fontSize: 12, fontWeight: '600' },

  // Footer
  footer:        { flexDirection: 'row', gap: 12, padding: 16, borderTopWidth: 1, borderTopColor: COLORS.border, backgroundColor: COLORS.bg },
  cancelBtn:     { flex: 1, paddingVertical: 13, borderRadius: 10, alignItems: 'center', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  saveBtn:       { flex: 2, paddingVertical: 13, borderRadius: 10, alignItems: 'center', backgroundColor: COLORS.teal },
  saveBtnText:   { fontSize: 15, fontWeight: '800', color: COLORS.bg },
});