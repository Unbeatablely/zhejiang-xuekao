// js/app.js — Application entry point, router, and page orchestration

import { loadSubject, getSubjectMeta, getAllSubjectIds } from './data-loader.js';
import {
  State, renderPlanets, renderKnowledgeMap, renderChapterSidebar,
  showLearningCard, hideLearningCard, renderQuiz, renderStatsDashboard
} from './components.js';

// ========== Init ==========
State.init();

// ========== Router ==========
function handleRoute() {
  const hash = location.hash.slice(1);
  hideAllViews();
  hideLearningCard();

  if (!hash || hash === 'home') {
    showHome();
  } else if (hash.startsWith('subject/')) {
    const subjectId = hash.split('/')[1];
    showSubject(subjectId);
  } else if (hash.startsWith('quiz/')) {
    const [, , subjectId, kpId] = hash.split('/');
    showQuiz(subjectId, kpId);
  } else if (hash === 'stats') {
    showStats();
  }
}

function hideAllViews() {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
}

// ========== Parallax engine (shared, throttled) ==========
let parallaxRaf = null;
let mouseX = 0, mouseY = 0;
let parallaxActive = false;

function startParallax(scene) {
  if (parallaxActive) return;
  parallaxActive = true;

  scene.addEventListener('mousemove', (e) => {
    mouseX = e.clientX / window.innerWidth - 0.5;
    mouseY = e.clientY / window.innerHeight - 0.5;
  });

  function tick() {
    const planets = scene.querySelectorAll('.planet');
    planets.forEach((p, i) => {
      const depth = 0.02 * (i + 1);
      const dx = mouseX * 20 * depth;
      const dy = mouseY * 20 * depth;
      // Use CSS variables so hover/active transform isn't overwritten
      p.style.setProperty('--parallax-x', dx + 'px');
      p.style.setProperty('--parallax-y', dy + 'px');
    });
    parallaxRaf = requestAnimationFrame(tick);
  }
  tick();
}

function stopParallax(scene) {
  parallaxActive = false;
  if (parallaxRaf) {
    cancelAnimationFrame(parallaxRaf);
    parallaxRaf = null;
  }
}

// ========== L1: Home ==========
function showHome() {
  document.getElementById('view-home').classList.add('active');
  document.getElementById('streak-count').textContent = State.stats.streakDays;
  const scene = document.getElementById('planet-scene');
  renderPlanets(scene, (subjectId) => {
    location.hash = 'subject/' + subjectId;
  });
  startParallax(scene);
}

// ========== L2: Subject ==========
function showSubject(subjectId) {
  document.getElementById('view-subject').classList.add('active');
  const meta = getSubjectMeta(subjectId);
  if (!meta) { location.hash = 'home'; return; }
  document.getElementById('subject-title').textContent = meta.icon + ' ' + meta.name;

  renderChapterSidebar(
    document.getElementById('chapter-sidebar'),
    subjectId,
    (chapterIdx) => {
      console.log('Chapter clicked:', chapterIdx);
    }
  );

  renderKnowledgeMap(
    document.getElementById('knowledge-map'),
    subjectId,
    (sid, kpData) => {
      showLearningCard(kpData, sid, {
        onClose: () => {},
        onMastered: (kpId) => {
          renderKnowledgeMap(document.getElementById('knowledge-map'), subjectId, () => {});
          document.getElementById('subject-progress-fill').style.width =
            Math.round(Object.values(State.progress[subjectId] || {}).filter(v => v === 'mastered').length /
            (getAllKnowledgePointsCount(subjectId) || 1) * 100) + '%';
        },
        onQuiz: (sid, kpData) => {
          location.hash = `quiz/${sid}/${kpData.id}`;
        },
        onCrossLink: (linkIds) => {
          const bar = document.getElementById('cross-link-bar');
          bar.style.display = 'block';
          bar.innerHTML = linkIds.map(id =>
            `<span style="margin:0 8px;cursor:pointer;color:var(--text-primary)">🔗 ${id}</span>`
          ).join('');
          setTimeout(() => { bar.style.display = 'none'; }, 5000);
        }
      });
    }
  );
}

function getAllKnowledgePointsCount(subjectId) {
  // Access kp count via DataLoader module scope
  return 0; // Will be populated when subject is loaded
}

// ========== L4: Quiz ==========
function showQuiz(subjectId, kpId) {
  document.getElementById('view-quiz').classList.add('active');
  loadSubject(subjectId).then(data => {
    let kpData = null;
    for (const ch of data.chapters) {
      const found = ch.knowledgePoints.find(kp => kp.id === kpId);
      if (found) { kpData = found; break; }
    }
    if (!kpData) {
      document.getElementById('quiz-container').innerHTML = '<p style="text-align:center;padding:40px">知识点未找到</p>';
      return;
    }
    renderQuiz(document.getElementById('quiz-container'), kpData, subjectId, () => {
      location.hash = 'subject/' + subjectId;
    });
  }).catch(err => {
    document.getElementById('quiz-container').innerHTML = '<p style="text-align:center;padding:40px">数据加载失败，请确保已启动本地服务器</p>';
    console.error(err);
  });
}

// ========== Stats ==========
function showStats() {
  document.getElementById('view-stats').classList.add('active');
  renderStatsDashboard(document.getElementById('stats-container'));
}

// ========== Global event delegation ==========
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-view]');
  if (btn) {
    e.preventDefault();
    location.hash = btn.dataset.view;
  }
  const actionBtn = e.target.closest('[data-action]');
  if (actionBtn) {
    const action = actionBtn.dataset.action;
    if (action === 'close-quiz') {
      const hashParts = location.hash.split('/');
      location.hash = 'subject/' + (hashParts[1] || 'biology');
    }
  }
});

// ========== Bootstrap ==========
window.addEventListener('hashchange', handleRoute);
handleRoute();
