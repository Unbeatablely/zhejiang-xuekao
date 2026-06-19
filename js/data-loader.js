// js/data-loader.js — Load JSON subject data and build lookup indexes

const SUBJECT_IDS = ['biology', 'chemistry', 'geography', 'history'];
const SUBJECT_META = {
  biology:  { name: '生物', icon: '🧬', color: '#c8dcc8', colorAccent: '#a8c8a0', bgColor: '#e8f2e8' },
  chemistry:{ name: '化学', icon: '⚗️', color: '#c8d0e0', colorAccent: '#a0b0c8', bgColor: '#e8ecf5' },
  geography:{ name: '地理', icon: '🌍', color: '#d8d0c0', colorAccent: '#c8b898', bgColor: '#f2ece0' },
  history:  { name: '历史', icon: '📜', color: '#e8d5c8', colorAccent: '#d4b8a0', bgColor: '#f5ebe2' }
};

// Cache loaded data
const subjectData = {};
// Lookup: knowledgePointId → { subjectId, chapterIndex, kpIndex, kpData }
const kpIndex = {};

export async function loadSubject(subjectId) {
  if (subjectData[subjectId]) return subjectData[subjectId];
  const response = await fetch(`data/${subjectId}.json`);
  if (!response.ok) throw new Error(`Failed to load ${subjectId}: ${response.status}`);
  const data = await response.json();
  subjectData[subjectId] = data;
  // Build index
  data.chapters.forEach((ch, ci) => {
    ch.knowledgePoints.forEach((kp, ki) => {
      kpIndex[kp.id] = { subjectId, chapterIndex: ci, kpIndex: ki, kpData: kp };
    });
  });
  return data;
}

export function getKnowledgePoint(kpId) {
  return kpIndex[kpId] || null;
}

export function getAllKnowledgePoints(subjectId) {
  const data = subjectData[subjectId];
  if (!data) return [];
  return data.chapters.flatMap(ch => ch.knowledgePoints);
}

export function getSubjectMeta(subjectId) {
  return SUBJECT_META[subjectId] || null;
}

export function getAllSubjectIds() {
  return SUBJECT_IDS;
}

export { SUBJECT_META, SUBJECT_IDS };
