// js/components.js — Reusable UI components

import { SUBJECT_META, getAllSubjectIds, getSubjectMeta, loadSubject, getAllKnowledgePoints } from './data-loader.js';

// ========== State Manager ==========
const STORAGE_KEY_PROGRESS = 'xuekao_progress';
const STORAGE_KEY_STATS = 'xuekao_stats';
const STORAGE_KEY_WRONG = 'xuekao_wrongBook';

export const State = {
  progress: {},   // { subjectId: { kpId: 'mastered'|'learning'|null } }
  stats: {
    totalQuestions: 0, correctCount: 0, streakDays: 0,
    lastStudyDate: '', weakPoints: {}, badges: []
  },
  wrongBook: [],

  init() {
    this.progress = JSON.parse(localStorage.getItem(STORAGE_KEY_PROGRESS) || '{}');
    this.stats = JSON.parse(localStorage.getItem(STORAGE_KEY_STATS) || JSON.stringify({
      totalQuestions: 0, correctCount: 0, streakDays: 0,
      lastStudyDate: '', weakPoints: {}, badges: []
    }));
    this.wrongBook = JSON.parse(localStorage.getItem(STORAGE_KEY_WRONG) || '[]');
    this._updateStreak();
  },

  save() {
    localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(this.progress));
    localStorage.setItem(STORAGE_KEY_STATS, JSON.stringify(this.stats));
    localStorage.setItem(STORAGE_KEY_WRONG, JSON.stringify(this.wrongBook));
  },

  markKpStatus(subjectId, kpId, status) {
    if (!this.progress[subjectId]) this.progress[subjectId] = {};
    this.progress[subjectId][kpId] = status;
    this.save();
  },

  getKpStatus(subjectId, kpId) {
    return (this.progress[subjectId] && this.progress[subjectId][kpId]) || null;
  },

  getSubjectProgress(subjectId) {
    const prog = this.progress[subjectId] || {};
    const mastered = Object.values(prog).filter(v => v === 'mastered').length;
    return { mastered, percentage: 0, totalKp: 0 };
  },

  recordAnswer(kpId, correct) {
    this.stats.totalQuestions++;
    if (correct) this.stats.correctCount++;
    else {
      this.stats.weakPoints[kpId] = (this.stats.weakPoints[kpId] || 0) + 1;
      if (!this.wrongBook.includes(kpId)) {
        this.wrongBook.push(kpId);
      }
    }
    this.stats.lastStudyDate = new Date().toISOString().split('T')[0];
    this._checkBadges();
    this.save();
  },

  _updateStreak() {
    const today = new Date().toISOString().split('T')[0];
    const last = this.stats.lastStudyDate;
    if (last === today) return;
    if (last === '') { this.stats.streakDays = 1; return; }
    const lastDate = new Date(last);
    const todayDate = new Date(today);
    const diff = Math.floor((todayDate - lastDate) / 86400000);
    if (diff === 1) this.stats.streakDays++;
    else if (diff > 1) this.stats.streakDays = 1;
  },

  _checkBadges() {
    const b = this.stats.badges;
    if (!b.includes('first-blood') && this.stats.totalQuestions >= 1) b.push('first-blood');
    if (!b.includes('streak-3') && this.stats.streakDays >= 3) b.push('streak-3');
    if (!b.includes('streak-7') && this.stats.streakDays >= 7) b.push('streak-7');
    if (!b.includes('century') && this.stats.totalQuestions >= 100) b.push('century');
    if (!b.includes('scholar') && this.stats.correctCount >= 200) b.push('scholar');
  }
};

// ========== Planet Component ==========
export function renderPlanets(container, onSubjectClick) {
  const positions = [
    { id: 'biology',   left: '12%', top: '18%', size: 200, zIndex: 3 },
    { id: 'history',   left: '60%', top: '12%', size: 160, zIndex: 1 },
    { id: 'chemistry', left: '22%', top: '55%', size: 170, zIndex: 2 },
    { id: 'geography', left: '65%', top: '55%', size: 210, zIndex: 4 },
  ];

  container.innerHTML = '';
  positions.forEach(pos => {
    const meta = getSubjectMeta(pos.id);
    const prog = State.getSubjectProgress(pos.id);
    const masterCount = Object.values(State.progress[pos.id] || {}).filter(v => v === 'mastered').length;

    const el = document.createElement('div');
    el.className = 'planet' + (masterCount === 0 ? ' planet-unexplored' : '');
    el.style.cssText = `
      left:${pos.left}; top:${pos.top}; width:${pos.size}px; height:${pos.size}px;
      background: radial-gradient(circle at 35% 30%, ${meta.bgColor}, ${meta.color} 70%, ${meta.colorAccent});
      box-shadow: 0 0 40px ${meta.color}44, 0 0 80px ${meta.color}22, inset -10px -10px 30px rgba(0,0,0,0.08);
      z-index:${pos.zIndex};
    `;
    el.innerHTML = `
      <span class="planet-icon">${meta.icon}</span>
      <span class="planet-name">${meta.name}</span>
      <span class="planet-progress">${masterCount > 0 ? '已探索 ' + masterCount + ' 个知识点' : '点击探索'}</span>
    `;
    el.addEventListener('click', () => onSubjectClick(pos.id));
    container.appendChild(el);
  });
}

// ========== Knowledge Map Component ==========
export function renderKnowledgeMap(container, subjectId, onNodeClick) {
  const meta = getSubjectMeta(subjectId);
  loadSubject(subjectId).then(data => {
    const allKps = getAllKnowledgePoints(subjectId);
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 800 600');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    // Layout nodes in a grid
    const cols = Math.ceil(Math.sqrt(allKps.length));
    const nodePositions = {};
    allKps.forEach((kp, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      nodePositions[kp.id] = {
        x: 60 + col * (720 / (cols - 1 || 1)),
        y: 50 + row * (520 / Math.max(Math.floor((allKps.length - 1) / cols), 1))
      };
    });

    // Draw links
    allKps.forEach(kp => {
      (kp.crossLinks || []).forEach(targetId => {
        if (nodePositions[targetId]) {
          const from = nodePositions[kp.id];
          const to = nodePositions[targetId];
          const link = document.createElementNS(svgNS, 'line');
          link.setAttribute('x1', from.x); link.setAttribute('y1', from.y);
          link.setAttribute('x2', to.x); link.setAttribute('y2', to.y);
          const sameSubject = targetId.startsWith(subjectId.slice(0, 4));
          link.setAttribute('class', 'map-link ' + (sameSubject ? 'same-chapter' : 'cross-subject'));
          svg.appendChild(link);
        }
      });
    });

    // Draw nodes
    allKps.forEach(kp => {
      const pos = nodePositions[kp.id];
      const status = State.getKpStatus(subjectId, kp.id);
      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute('class', 'map-node ' + (status || 'unlearned'));
      g.setAttribute('transform', `translate(${pos.x},${pos.y})`);

      const circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('r', status === 'mastered' ? 22 : 18);
      circle.setAttribute('fill', meta.color);
      circle.setAttribute('stroke', meta.colorAccent);
      circle.setAttribute('stroke-width', '2');
      if (!status) circle.setAttribute('fill', 'transparent');

      const text = document.createElementNS(svgNS, 'text');
      text.setAttribute('class', 'map-label');
      text.setAttribute('dy', '4');
      text.textContent = kp.title.length > 6 ? kp.title.slice(0, 6) + '…' : kp.title;

      g.appendChild(circle);
      g.appendChild(text);
      g.addEventListener('click', () => onNodeClick(subjectId, kp));
      svg.appendChild(g);
    });

    container.innerHTML = '';
    container.appendChild(svg);
  });
}

// ========== Chapter Sidebar ==========
export function renderChapterSidebar(container, subjectId, onChapterClick) {
  loadSubject(subjectId).then(data => {
    container.innerHTML = data.chapters.map((ch, i) => {
      const total = ch.knowledgePoints.length;
      const mastered = ch.knowledgePoints.filter(kp => State.getKpStatus(subjectId, kp.id) === 'mastered').length;
      return `
        <div class="chapter-item" data-index="${i}">
          ${ch.title}
          <div class="chapter-progress">${mastered}/${total} 已掌握</div>
        </div>`;
    }).join('');
    container.querySelectorAll('.chapter-item').forEach(el => {
      el.addEventListener('click', () => onChapterClick(parseInt(el.dataset.index)));
    });
  });
}

// ========== Learning Card Component ==========
export function showLearningCard(kpData, subjectId, actions) {
  const overlay = document.getElementById('learning-card-overlay');
  const card = document.getElementById('learning-card');
  const meta = getSubjectMeta(subjectId);

  card.innerHTML = `
    <div class="card-header">
      <h3>${kpData.title}</h3>
      <button class="card-close" id="card-close-btn">✕</button>
    </div>
    <div class="card-body">
      <div class="card-content">${kpData.content}</div>
      <div class="key-points">
        ${(kpData.keyPoints || []).map(p => `<span class="key-point">${p}</span>`).join('')}
      </div>
      ${kpData.questions && kpData.questions.length > 0 ? `
        <div class="quick-quiz" id="quick-quiz">
          <h4 style="margin-top:20px">📝 即时检测</h4>
          <p class="question-stem">${kpData.questions[0].stem}</p>
          <div class="quick-options" id="quick-options">
            ${kpData.questions[0].options.map((opt, i) => `
              <button class="option" data-index="${i}">${opt}</button>
            `).join('')}
          </div>
          <div id="quick-feedback" style="margin-top:8px"></div>
        </div>
      ` : ''}
    </div>
    <div class="card-footer">
      <button class="btn primary" id="btn-mastered">✅ 懂了</button>
      <button class="btn" id="btn-more-questions">📝 引申例题</button>
      <button class="btn" id="btn-wrong-book">📌 加错题本</button>
      <button class="btn" id="btn-cross-link">🔗 查看关联</button>
    </div>
  `;

  card.style.borderTopColor = meta.colorAccent;
  overlay.style.display = 'flex';

  // Event handlers
  document.getElementById('card-close-btn').onclick = () => {
    overlay.style.display = 'none';
    if (actions.onClose) actions.onClose();
  };

  document.getElementById('btn-mastered').onclick = () => {
    State.markKpStatus(subjectId, kpData.id, 'mastered');
    overlay.style.display = 'none';
    if (actions.onMastered) actions.onMastered(kpData.id);
  };

  document.getElementById('btn-more-questions').onclick = () => {
    overlay.style.display = 'none';
    if (actions.onQuiz) actions.onQuiz(subjectId, kpData);
  };

  document.getElementById('btn-cross-link').onclick = () => {
    if (actions.onCrossLink) actions.onCrossLink(kpData.crossLinks || []);
    overlay.style.display = 'none';
  };

  // Quick quiz logic
  const optionsContainer = document.getElementById('quick-options');
  if (optionsContainer && kpData.questions[0]) {
    const q = kpData.questions[0];
    optionsContainer.querySelectorAll('.option').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.index);
        const isCorrect = idx === q.answer;
        btn.classList.add(isCorrect ? 'correct' : 'wrong');
        optionsContainer.querySelectorAll('.option').forEach(b => b.disabled = true);
        const fb = document.getElementById('quick-feedback');
        fb.innerHTML = isCorrect
          ? '<span style="color:#6b8b6b">✅ 正确！</span>'
          : `<span style="color:#8b4040">❌ 正确答案是 ${q.options[q.answer]}</span><br><small>${q.analysis || ''}</small>`;
        State.recordAnswer(kpData.id, isCorrect);
      });
    });
  }
}

export function hideLearningCard() {
  document.getElementById('learning-card-overlay').style.display = 'none';
}

// ========== Quiz Engine Component ==========
export function renderQuiz(container, kpData, subjectId, onComplete) {
  const questions = kpData.questions || [];
  let currentIdx = 0;
  let score = 0;
  const results = [];

  function renderQuestion() {
    if (currentIdx >= questions.length) {
      showResults();
      return;
    }
    const q = questions[currentIdx];
    document.getElementById('quiz-progress-text').textContent = `${currentIdx + 1} / ${questions.length}`;
    document.getElementById('quiz-title').textContent = kpData.title;

    let optionsHtml = '';
    if (q.type === 'fill-blank') {
      optionsHtml = `<input type="text" class="fill-input" id="fill-answer" placeholder="输入你的答案...">
        <button class="btn primary" id="submit-fill" style="margin-left:8px">提交</button>`;
    } else {
      optionsHtml = (q.options || []).map((opt, i) =>
        `<button class="option" data-index="${i}">${opt}</button>`
      ).join('');
    }

    container.innerHTML = `
      <div class="question-card" id="question-card">
        <span style="color:var(--text-muted);font-size:0.85rem">${q.type === 'fill-blank' ? '填空题' : q.type === 'multi-select' ? '多选题' : '单选题'}</span>
        <p class="question-stem">${q.stem}</p>
        <div id="options-container">${optionsHtml}</div>
        <div id="feedback-area"></div>
      </div>
    `;

    bindQuestionEvents(q);
  }

  function bindQuestionEvents(q) {
    if (q.type === 'fill-blank') {
      document.getElementById('submit-fill').onclick = () => {
        const input = document.getElementById('fill-answer');
        const userAnswer = input.value.trim();
        const correct = q.answer.some(a => a.toLowerCase() === userAnswer.toLowerCase());
        input.classList.add(correct ? 'correct' : 'wrong');
        input.disabled = true;
        document.getElementById('submit-fill').disabled = true;
        showFeedback(q, correct);
      };
    } else {
      document.querySelectorAll('#options-container .option').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.index);
          let correct;
          if (q.type === 'multi-select') {
            correct = q.answer.includes(idx);
          } else {
            correct = idx === q.answer;
            const correctBtn = document.querySelector(`#options-container .option[data-index="${q.answer}"]`);
            if (correctBtn) correctBtn.classList.add('correct');
          }
          if (!correct) btn.classList.add('wrong');
          else btn.classList.add('correct');
          document.querySelectorAll('#options-container .option').forEach(b => b.disabled = true);
          showFeedback(q, correct);
        });
      });
    }
  }

  function showFeedback(q, correct) {
    if (correct) score++;
    results.push({ question: q.stem, correct });
    State.recordAnswer(kpData.id, correct);

    const fb = document.getElementById('feedback-area');
    fb.innerHTML = `
      <div class="analysis-box">
        <h4>${correct ? '✅ 回答正确！' : '❌ 回答错误'}</h4>
        <p>${q.analysis || ''}</p>
        ${(q.relatedKps || []).length > 0 ? `<small>关联知识点：${q.relatedKps.join('、')}</small>` : ''}
      </div>
      <button class="btn primary" id="btn-next" style="margin-top:12px">
        ${currentIdx < questions.length - 1 ? '下一题 →' : '查看结果'}
      </button>
    `;
    document.getElementById('btn-next').onclick = () => {
      currentIdx++;
      renderQuestion();
      container.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  }

  function showResults() {
    container.innerHTML = `
      <div class="quiz-result">
        <h2>🎉 挑战完成！</h2>
        <div class="score" style="color:${score >= questions.length * 0.6 ? 'var(--success)' : 'var(--error)'}">
          ${score} / ${questions.length}
        </div>
        <p style="color:var(--text-secondary)">正确率 ${Math.round(score / questions.length * 100)}%</p>
        <button class="btn primary" id="btn-retry" style="margin-top:20px">🔄 再试一次</button>
        <button class="btn" id="btn-back-kp" style="margin-top:20px;margin-left:8px">← 返回知识点</button>
      </div>
    `;
    document.getElementById('btn-retry').onclick = () => { currentIdx = 0; score = 0; results.length = 0; renderQuestion(); };
    document.getElementById('btn-back-kp').onclick = () => onComplete();
  }

  renderQuestion();
}

// ========== Stats Dashboard Component ==========
export function renderStatsDashboard(container) {
  const s = State.stats;
  const accuracy = s.totalQuestions > 0 ? Math.round(s.correctCount / s.totalQuestions * 100) : 0;

  const badges = [
    { id: 'first-blood', name: '初次答题', icon: '🩸', desc: '完成第一道题' },
    { id: 'streak-3', name: '三日之约', icon: '🔥', desc: '连续学习 3 天' },
    { id: 'streak-7', name: '七日之约', icon: '🌟', desc: '连续学习 7 天' },
    { id: 'century', name: '百题斩', icon: '💯', desc: '累计答题 100 道' },
    { id: 'scholar', name: '学者', icon: '🎓', desc: '累计答对 200 道' },
  ];

  container.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-label">总答题数</div>
        <div class="stat-value">${s.totalQuestions}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">总正确率</div>
        <div class="stat-value">${accuracy}%</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">连续学习</div>
        <div class="stat-value">${s.streakDays} 天</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">错题本</div>
        <div class="stat-value">${State.wrongBook.length} 题</div>
      </div>
    </div>

    <h3 style="margin:24px 0 12px">🏅 成就徽章</h3>
    <div class="badge-wall">
      ${badges.map(b => `
        <div class="badge ${s.badges.includes(b.id) ? 'earned' : 'locked'}">
          ${b.icon} ${b.name}
        </div>`).join('')}
    </div>

    <h3 style="margin:24px 0 12px">⚠️ 薄弱知识点</h3>
    <ul class="weak-points">
      ${Object.entries(s.weakPoints).sort((a,b) => b[1]-a[1]).slice(0,10).map(([kpId, count]) => `
        <li><span>${kpId}</span><span style="color:var(--text-muted)">错误 ${count} 次</span></li>
      `).join('')}
      ${Object.keys(s.weakPoints).length === 0 ? '<li style="color:var(--text-muted)">暂无薄弱点，继续加油！</li>' : ''}
    </ul>

    <h3 style="margin:24px 0 12px">📊 四科学习进度</h3>
    <svg class="radar-chart" viewBox="0 0 300 300">
      ${getAllSubjectIds().map((sid, i) => {
        const angle = (i * 90 - 90) * Math.PI / 180;
        const mastered = Object.values(State.progress[sid] || {}).filter(v => v === 'mastered').length;
        const r = Math.min(mastered * 8, 120);
        const x = 150 + r * Math.cos(angle);
        const y = 150 + r * Math.sin(angle);
        const lx = 150 + 140 * Math.cos(angle);
        const ly = 150 + 140 * Math.sin(angle);
        const meta = getSubjectMeta(sid);
        return `
          <line x1="150" y1="150" x2="${lx}" y2="${ly}" stroke="var(--border)" stroke-width="1"/>
          <circle cx="${x}" cy="${y}" r="6" fill="${meta.colorAccent}"/>
          <text x="${lx + 10 * Math.cos(angle)}" y="${ly + 10 * Math.sin(angle)}" text-anchor="middle" font-size="12" fill="var(--text-secondary)">${meta.name}</text>
        `;
      }).join('')}
      <polygon points="${getAllSubjectIds().map((sid, i) => {
        const angle = (i * 90 - 90) * Math.PI / 180;
        const mastered = Object.values(State.progress[sid] || {}).filter(v => v === 'mastered').length;
        const r = Math.min(mastered * 8, 120);
        return `${150 + r * Math.cos(angle)},${150 + r * Math.sin(angle)}`;
      }).join(' ')}" fill="rgba(200,220,200,0.3)" stroke="var(--bio-accent)" stroke-width="2"/>
    </svg>
  `;
}
